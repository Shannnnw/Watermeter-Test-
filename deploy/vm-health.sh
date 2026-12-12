#!/bin/bash
# watermeter VM 健檢 —— 全部唯讀，不需要 sudo。
#
# 在 VM 上直接跑（repo 在 /opt/watermeter，路徑前面沒有 ~）：
#   /opt/watermeter/deploy/vm-health.sh
#
# 或從開發機遠端跑，不必先把檔案放上去：
#   ssh shannn@100.74.153.22 'bash -s' < deploy/vm-health.sh
#
# 這支沒進版控，git pull 不會更新它，改完要自己 scp。
ok(){ printf '  \033[32m✓\033[0m %s\n' "$1"; }
warn(){ printf '  \033[33m!\033[0m %s\n' "$1"; }
bad(){ printf '  \033[31m✗\033[0m %s\n' "$1"; }
hdr(){ printf '\n\033[1m%s\033[0m\n' "$1"; }

hdr "1. 主機"
printf '  %s / kernel %s / up%s\n' "$(hostname)" "$(uname -r)" "$(uptime -p | sed 's/^up//')"
newest=$(ls -1 /boot/vmlinuz-* 2>/dev/null | sed 's|.*vmlinuz-||' | sort -V | tail -1)
if [ -f /var/run/reboot-required ]; then
  bad "需要重開機才會套用（已裝 $newest，執行中 $(uname -r)）"
  [ -f /var/run/reboot-required.pkgs ] && sed 's/^/      /' /var/run/reboot-required.pkgs | sort -u
else
  ok "不需重開機"
fi

hdr "2. 服務"
for u in watermeter nginx mysql; do
  st=$(systemctl show "$u" -p ActiveState --value 2>/dev/null)
  sub=$(systemctl show "$u" -p SubState --value 2>/dev/null)
  nr=$(systemctl show "$u" -p NRestarts --value 2>/dev/null)
  ts=$(systemctl show "$u" -p ActiveEnterTimestamp --value 2>/dev/null)
  line="$u: $st/$sub  restarts=$nr  since ${ts#* }"
  if [ "$st" != active ]; then bad "$line"
  elif [ "${nr:-0}" != 0 ]; then warn "$line  ← 有重啟過，查 journal"
  else ok "$line"; fi
done

res=$(systemctl show watermeter-figures.service -p Result --value 2>/dev/null)
last=$(systemctl list-timers --all --no-pager 2>/dev/null | awk '/watermeter-figures/{print $5,$6,$7}')
[ "$res" = success ] && ok "watermeter-figures 產圖批次: 上次 $last，成功" \
                     || bad "watermeter-figures 產圖批次: Result=$res ← 查 journalctl -u watermeter-figures"

hdr "3. 對外可用性"
c3000=$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 http://127.0.0.1:3000/)
c443=$(curl -sk -o /dev/null -w '%{http_code}' --max-time 5 https://127.0.0.1/ -H 'Host: NICUTPNCalculator.vghtpe.gov.tw')
[ "$c3000" = 200 ] && ok "node  :3000 → $c3000" || bad "node  :3000 → $c3000"
[ "$c443" = 200 ] && ok "nginx :443  → $c443" || bad "nginx :443  → $c443"
dbc=$(curl -s -o /dev/null -w '%{http_code}' --max-time 8 -X POST \
  http://127.0.0.1:3000/api/auth/sign-in -H 'Content-Type: application/json' \
  -d '{"email":"__healthprobe__nonexistent","password":"x"}')
[ "$dbc" = 401 ] && ok "DB 查詢路徑正常（sign-in 探針 → 401）" \
                 || bad "DB 查詢路徑異常（sign-in 探針 → $dbc，預期 401）"
served=$(curl -s --max-time 5 http://127.0.0.1:3000/ | grep -o 'app\.[a-f0-9]*\.js' | head -1)
ondisk=$(grep -o 'app\.[a-f0-9]*\.js' /opt/watermeter/dist/index.html 2>/dev/null | head -1)
if [ -n "$served" ] && [ "$served" = "$ondisk" ]; then ok "跑的就是 /opt/watermeter 這份（$served）"
else bad "服務中 [$served] ≠ 磁碟上 [$ondisk] ← 有別的東西佔著 3000 埠"; fi

hdr "4. 程式碼版本"
cd /opt/watermeter 2>/dev/null && {
  printf '  %s\n' "$(git log -1 --format='%h %ad %s' --date=short 2>/dev/null)"
  d=$(git status --porcelain 2>/dev/null | grep -v '^?? ' | wc -l)
  [ "$d" -eq 0 ] && ok "working tree 乾淨" || warn "有 $d 個未提交的改動"
}

hdr "5. 容量 / 記憶體"
for m in / /boot; do
  u=$(df --output=pcent "$m" 2>/dev/null | tail -1 | tr -dc 0-9)
  s="$m ${u}% 已用（剩 $(df -h --output=avail "$m" | tail -1 | tr -d ' ')）"
  [ "${u:-0}" -ge 85 ] && bad "$s" || ok "$s"
done
printf '  記憶體 available %s / %s，swap 用 %s\n' \
  "$(free -h | awk '/^Mem:/{print $7}')" "$(free -h | awk '/^Mem:/{print $2}')" \
  "$(free -h | awk '/^Swap:/{print $3}')"

hdr "6. 憑證"
crt=/etc/ssl/watermeter/NICUTPNCalculator.crt
end=$(openssl x509 -in "$crt" -noout -enddate 2>/dev/null | cut -d= -f2)
if [ -n "$end" ]; then
  days=$(( ($(date -d "$end" +%s) - $(date +%s)) / 86400 ))
  s="$(date -d "$end" +%F) 到期，還有 $days 天"
  [ "$days" -lt 30 ] && bad "$s" || { [ "$days" -lt 60 ] && warn "$s" || ok "$s"; }
fi

hdr "7. 系統更新"
st=/var/lib/apt/periodic/update-success-stamp
[ -f "$st" ] && ok "套件索引最後更新 $(date -d "@$(stat -c %Y $st)" '+%F %H:%M')（自動每日）"
n=$(apt list --upgradable 2>/dev/null | grep -c 'upgradable from')
sec=$(apt list --upgradable 2>/dev/null | grep -c '\-security')
[ "$sec" -gt 0 ] && warn "待升級 $n 個，其中 $sec 個是 security ← 自動更新可能出問題" \
                 || ok "待升級 $n 個，全部非 security（自動更新正常）"
tail -3 /var/log/unattended-upgrades/unattended-upgrades.log 2>/dev/null |
  grep -E 'All upgrades installed|No packages found' | tail -1 | sed 's/^/      /'

hdr "8. 最近兩天的 5xx / 後端拒絕"
d1=$(date +%Y/%m/%d); d2=$(date -d yesterday +%Y/%m/%d)
r=$(grep 'connect() failed' /var/log/nginx/error.log 2>/dev/null | grep -cE "^($d1|$d2)")
if [ "${r:-0}" -eq 0 ]; then ok "沒有 upstream 連不上的紀錄"
else
  warn "有 $r 次 connect() failed（後端當時是掛的，使用者看到 502）"
  grep 'connect() failed' /var/log/nginx/error.log | grep -E "^($d1|$d2)" | tail -2 |
    sed 's/,.*//; s/^/      /'
fi
echo
