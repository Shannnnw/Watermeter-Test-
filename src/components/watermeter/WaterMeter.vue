<template>
  <div class="outer" :class="{ 'is-resizing': resizing }">
    <form id="novalidatedform" novalidate />
    <div
      class="patient-list-container"
      :class="{ 'is-collapsed': collapsed, 'is-peeking': peeking }"
      :style="containerStyle"
      @mouseenter="onHoverEnter"
      @mouseleave="onHoverLeave"
    >
      <div class="rail-label" v-if="collapsed && !peeking" aria-hidden="true">病人清單</div>
      <div class="list-panel" v-show="panelVisible" :style="panelStyle">
        <div class="input-group add-patient p-2">
          <input type="text" class="form-control" placeholder="" v-show="false" v-model="searchPatient">
          <div class="input-group">
            <button id="btn-add-patient" type="button" v-on:click='addPatient'>新增病人</button>
          </div>
        </div>
        <div class="patient-list-sort px-2 pb-1">
          <label for="patient-sort">排序</label>
          <select id="patient-sort" v-model="sortMode">
            <option value="lastUpdate">最後更新時間</option>
            <option value="bedno">床位編號</option>
          </select>
        </div>
        <div class="patient-list-actions px-2 pb-2">
          <button
            type="button"
            class="list-action-btn"
            v-if="rosterEnabled && canWrite"
            v-on:click="showRosterDialog = true"
          >更新病人清單</button>
          <router-link class="list-action-btn" :to="listNavLink.to">{{ listNavLink.label }}</router-link>
        </div>
        <div class="patient-list p-3">
          <div class="mb-2" v-for="i in patientList" :key="i.pkey">
            <router-link class="card patient-card" :class="[parseSelected(i)?'patient-card-selected':'',condition(i)]" v-bind:to="'/watermeter/pkey/'+i.pkey">
              <div class="title-line">
                <div class="name">
                  {{i.bedno}} {{i.name}}
                </div>
                <button type="button" class="btn-close" aria-label="封存病人"
                  v-on:click="storePatient(i)"></button>
              </div>
              <div>
                <div class="cga-data">
                  <div class="text-sm"> {{getCGA(i)}}
                    <span
                      class="bw-tag"
                      v-if="birthWeightClass(i)"
                    >{{birthWeightClass(i)}}</span>
                  </div>
                  <div class="text-xs text-muted"> {{i.number}}筆資料</div>
                </div>
                <div class="update-time text-xs text-muted">{{i.updateBy}}@{{parseUpdate(i.lastUpdate)}}</div>
              </div>
            </router-link>
          </div>
        </div>
      </div>
    </div>
    <div class="patient">
      <div id="information" class="p-3" v-if="!pkeyExist && !isArchivedRoute && !isFormulaRoute">

        <h4 class="ps-1">WaterMeter簡易操作說明</h4>
        <ol>
          <li>從左邊選取病人或新增病人</li>
          <li>輸入病人基本資料(方便查找用)後按儲存</li>
          <li>選定病人後，從上方水表清單新增/選取水表</li>
          <li>先輸入體重、日期等基本資料</li>
          <li>編輯水表內容後按儲存</li>
        </ol>
        <h4 class="ps-1 mt-3">功能及特色</h4>
        <ol>
          <li>採同步編輯模式，在不同裝置可看到同步的資料，但多人同時儲存同一筆水表可能會有覆蓋問題</li>
          <li>【水表】用來整理病人所有input，方便交班及計算PN應該開立的水量</li>
          <li class="fw-bold text-primary">若將水表內連續滴注之項目命名為"PN"，則總量會自動跟右邊的TPN sheet連結</li>
          <li>【PN】功能為依據水量、體重換算處方開立量。"prescribe"欄位為在醫囑系統內需開立的劑量</li>
          <li>本表的建議值是為早產兒及嬰兒設計</li>
        </ol>
        <h4 class="ps-1 mt-3">更新日誌</h4>

        <ul>
          <li>2026-12-12 修正: 左側病人卡片改顯示最近一次儲存的人員與時間；Bolus infusion 頻次為 QnH PRN 時 ml/day 帶 0；Figure01, Figure02 Enteral改為紅色。</li>
          <li>2026-12-10 修正: 調整 Bolus infusion 部分藥物預設路徑與頻次劑量處理方法。</li>
          <li>2026-12-07 實作: 延長憑證至2027-1-28。</li>
          <li>2026-12-06 實作: Bolus infusion 選擇 Route(IV/PO)、加入Numeta G13E配方。</li>
          <li>2026-12-06 修正: Continuous infusion表格對齊、PICU APP跳轉水表時加入登入頁面與閒置30分鐘後登出的時間上限。</li>
          <li>2026-09-18 修正: 補回Zinc. Sulfate計算欄位。</li>
          <li>2026-09-11 實作: 新增[Search]頁面。</li>
          <li>2026-09-11 修正: 鈣磷沉積公式警示門檻更新；登入入口外觀更新。</li>
          <li>2026-09-10 實作: 新增Figure00過去病人自訂統計圖表與匯出功能。</li>
          <li>2026-09-10 修正: 母乳計算值為Energy: 67kcal/100ml, Protein 1.2g/100ml計算；調整WaterMeter-水表總計介面；列出過去病人統計篩選項目與排除人數；隱藏Figure03, Figure04。</li>
          <li>2026-09-07 實作: 新增帳號權限描述與帳號管理卡。</li>
          <li>2026-09-04 實作: 新增PICU APP跳轉路徑與對應PICU帳號。</li>
          <li>2026-08-26 實作: 新增Feeding奶種與母乳強化劑成份表、更新Feeding欄位輸入功能、出生體重輸入欄位。</li>
          <li>2026-08-25 實作: 新增每日腸道與非腸道營養合計欄位、Bolus Infusion常見品項帶入功能。</li>
          <li>2026-08-19 實作: 更改介面顏色，新增[過去病人]頁面、出院大於七日病人去識別統計相關功能。</li>
          <li>2026-07-10 實作: 水表部署至院網內虛擬主機，建立主機內MySQL資料庫。初始資料以過去病人匯出檔匯入，另建立RESTful API介接病人名單管道與[更新病人清單]功能。</li>
          <li class="text-danger">2021-11-15 實作: TPN加入Heparin項目</li>
          <li>2021-01-14 實作: Glycophos計算，及配合資訊室介面改版。</li>
          <li>2019-12-04 修正: Trace Ele.改為peditrace, 建議劑量1->0.5ml/kg</li>
          <li>2019-12-04 修正: Mg的單位顯示錯誤(mEq/ml -> mEq/L)</li>
          <li>2018-11-02 實作: Osm > 900會顯示特別顏色</li>
          <li>2018-11-02 修正: 微量元素單位錯誤的bug</li>
          <li>2018-10-18 修正: 週數在GAday為0時不會正確顯示的錯誤</li>
          <li>2018-09-11 實作: 依據餵食量調整姓名卡顏色</li>
          <li>2018-09-11 實作: 餵食奶品之預設資料格式</li>
          <li>2018-09-11 修正: 姓名卡及資料卡之格式調整</li>
          <li class="text-danger">2018-09-07 實作: 水量表</li>
          <li>2018-09-05 實作: 性別資料欄位</li>
          <li>2018-09-05 修正: 生長曲線表切換病人後資料沒有正常清空的問題</li>
          <li>2018-09-05 修正: 床位排序錯誤的問題</li>
          <li class="text-danger">2018-08-25 實作: 生長曲線表</li>
          <li class="text-danger">2018-06-22 重大修正: 與TPN小組重新確認鈣磷沉積公式並且套用</li>
          <li>2018-06-22 修正: 日期排序錯誤的問題</li>
          <li>2018-06-21 實作: 刪除某patient card後，資料會封存，而不會消失(但現階段只有管理員可以調閱以刪除之資料)</li>
          <li>2018-06-15 實作: Tracker會顯示Feeding之ml/kg/day</li>
          <li>2018-06-15 實作: 複製水表時會自動帶入今天日期</li>
          <li>2018-06-15 修正: Tracker磷鎂顯示錯誤的問題</li>
          <li>2018-06-12 實作: 有使用Ca會在開立對照表顯示Central for Ca</li>
          <li>2018-06-11 實作: 開立對照表(仿藥囑系統TPN格式)</li>
          <li>2018-06-06 實作: Tracer功能</li>
          <li>2018-06-05 實作: 資料刪除前確認功能</li>
          <li>2018-06-05 上線開放使用</li>
        </ul>
        <h4 class="ps-1 mt-3">Special thanks:</h4>
        <ul>
          <li>2021-01 感謝龍大勇醫師、宋亭璇醫師、李珮甄藥師協助PN配置流程改善。</li>
          <li>2018-06 感謝黃齡葳大大協助測試</li>
        </ul>
      </div>

      <div v-if="pkeyExist || isArchivedRoute || isFormulaRoute" class="h100">
        <router-view :showchart="showchart" @toggle="()=>{showchart=!showchart}"></router-view>
      </div>
    </div>

    <div
      class="list-divider"
      :class="{ 'is-locked': collapsed }"
      :style="dividerStyle"
      role="separator"
      aria-orientation="vertical"
      :aria-label="collapsed ? '病人清單分隔線（已收起）' : '調整病人清單寬度'"
      :tabindex="collapsed ? -1 : 0"
      @mousedown="startResize"
      @touchstart="startResize"
      @dblclick="resetWidth"
      @keydown="onDividerKey"
      @mouseenter="onHoverEnter"
      @mouseleave="onHoverLeave"
    >
      <button
        type="button"
        class="list-toggle"
        :aria-expanded="collapsed ? 'false' : 'true'"
        :aria-label="toggleLabel"
        :title="toggleLabel"
        @mousedown.stop
        @touchstart.stop
        @click.stop="toggleCollapse"
      >{{ collapsed ? '»' : '«' }}</button>
    </div>

    <roster-sync-dialog
      :show="showRosterDialog"
      :source="rosterSource"
      @close="showRosterDialog = false"
    ></roster-sync-dialog>
  </div>
</template>

<script>
import util from "@/util.js";
import { getCurrentUserId, isReadOnlyUser } from "@/services/authService";
import { getRosterSource } from "@/services/rosterService";
import RosterSyncDialog from "@/components/watermeter/RosterSyncDialog";
import { compareBed } from "@shared/bedOrder";

const SORT_KEY = "watermeter.patientSort";
const WIDTH_KEY = "watermeter.patientListWidth";
const COLLAPSED_KEY = "watermeter.patientListCollapsed";

const DEFAULT_WIDTH = 220;
const MIN_WIDTH = 160;
const COLLAPSE_SNAP = 40;
const RAIL_WIDTH = 24;
const KEY_STEP = 16;
const PEEK_OPEN_DELAY = 150;
const PEEK_CLOSE_DELAY = 250;

function maxWidth() {
  return Math.max(MIN_WIDTH, Math.min(480, Math.round(window.innerWidth * 0.4)));
}

function clampWidth(value) {
  let width = Number(value);
  if (!isFinite(width)) {
    return DEFAULT_WIDTH;
  }
  return Math.min(maxWidth(), Math.max(MIN_WIDTH, Math.round(width)));
}

function readWidth() {
  try {
    let stored = window.localStorage.getItem(WIDTH_KEY);
    return stored === null ? DEFAULT_WIDTH : clampWidth(stored);
  } catch (error) {
    return DEFAULT_WIDTH;
  }
}

function readCollapsed() {
  try {
    return window.localStorage.getItem(COLLAPSED_KEY) === "1";
  } catch (error) {
    return false;
  }
}

function canHover() {
  try {
    return window.matchMedia("(hover: hover)").matches;
  } catch (error) {
    return false;
  }
}

function readSortMode() {
  try {
    return window.localStorage.getItem(SORT_KEY) === "lastUpdate" ? "lastUpdate" : "bedno";
  } catch (error) {
    return "bedno";
  }
}
import {
  addPatient,
  archivePatient,
  deletePatient,
  getPatientSnapshot,
  subscribePatients
} from "@/services/watermeterService";
export default {
  name: "waterMeter",
  components: {
    RosterSyncDialog
  },
  data() {
    return {
      searchPatient: "",
      showchart: true,
      showRosterDialog: false,
      rosterSource: null,
      sortMode: readSortMode(),
      listWidth: readWidth(),
      collapsed: readCollapsed(),
      peeking: false,
      resizing: false
    };
  },
  computed: {
    patientList: function() {
      let list = this.$store.state.patientList.slice();
      if (this.sortMode === "bedno") {
        return list.sort(function(a, b) {
          return compareBed(a.bedno, b.bedno) ||
            new Date(b.lastUpdate) - new Date(a.lastUpdate);
        });
      }
      return list.sort(function(a, b) {
        return new Date(b.lastUpdate) - new Date(a.lastUpdate);
      });
    },
    pkeyExist: function() {
      return this.$store.getters.pkeyExist;
    },
    isArchivedRoute: function() {
      return this.$route.path.indexOf("/watermeter/archived") === 0;
    },
    isFormulaRoute: function() {
      return this.$route.path.indexOf("/watermeter/formulas") === 0;
    },
    listNavLink: function() {
      return this.isArchivedRoute || this.isFormulaRoute
        ? { to: "/watermeter", label: "水表主頁" }
        : { to: "/watermeter/archived", label: "過去病人" };
    },
    canWrite: function() {
      return !isReadOnlyUser();
    },
    rosterEnabled: function() {
      return Boolean(this.rosterSource && this.rosterSource.enabled && this.rosterSource.configured);
    },
    containerStyle: function() {
      return { width: (this.collapsed ? RAIL_WIDTH : this.listWidth) + "px" };
    },
    panelStyle: function() {
      return this.peeking ? { width: this.listWidth + "px" } : {};
    },
    panelVisible: function() {
      return !this.collapsed || this.peeking;
    },
    dividerStyle: function() {
      let left = this.collapsed && !this.peeking ? RAIL_WIDTH : this.listWidth;
      return { left: left + "px" };
    },
    toggleLabel: function() {
      return this.collapsed ? "展開病人清單" : "收起病人清單";
    }
  },
  watch: {
    sortMode: function(value) {
      try {
        window.localStorage.setItem(SORT_KEY, value);
      } catch (error) {
        // localStorage may be unavailable; the saved layout is only a convenience
      }
    },
    listWidth: function(value) {
      try {
        window.localStorage.setItem(WIDTH_KEY, String(value));
      } catch (error) {
        // localStorage may be unavailable; the saved layout is only a convenience
      }
    },
    collapsed: function(value) {
      try {
        window.localStorage.setItem(COLLAPSED_KEY, value ? "1" : "0");
      } catch (error) {
        // localStorage may be unavailable; the saved layout is only a convenience
      }
    },
    $route: function(to) {
      this.cancelPeekTimers();
      if (!this.peeking) {
        return;
      }
      this.peeking = false;
      if (to && to.params && to.params.pkey) {
        this.collapsed = false;
      }
    }
  },
  methods: {
    addPatient: function() {
      let vm = this;
      let currentUser = getCurrentUserId();
      if(isReadOnlyUser()){
        alert("您的帳號無儲存/修改權限!")
        return
      }
      addPatient({
        hisid: "",
        name: "新病人",
        bedno: "",
        gender: "",
        active: true,
        birthdate: util.getToday(),
        birthWeight: "",
        birthWeightUnknown: false,
        ga_week: "",
        ga_day: 0,
        lastUpdate: util.getNow(),
        updateBy: currentUser,
        watermeter: []
      }).then(function(created) {
        vm.$router.push("/watermeter/pkey/" + created.key);
      });
    },
    deletePatient: function(pkey) {
      if(isReadOnlyUser()){
        alert("您的帳號無儲存/修改權限!")
        return
      }
      let r = confirm("自資料庫刪除此病人資料，無法復原，確定要刪除?");
      if (r == true) {
        deletePatient(pkey);
      }
    },
    storePatient: function(patient) {
      if(isReadOnlyUser()){
        alert("您的帳號無儲存/修改權限!")
        return
      }
      let pkey = patient.pkey;
      if (!patient.hisid && patient.name == "新病人") {
        let r = confirm("未輸入姓名及病歷號資訊，本筆水表紀錄會直接從資料庫刪除");
        if (r == true) {
          getPatientSnapshot(pkey).then(function() {
            deletePatient(pkey);
          });
        }
        return;
      }
      let r = confirm(
        "提醒：確認後封存本筆資訊，取回、瀏覽、完整刪除可至[過去病人]區域查看。"
      );
      if (r == true) {
        getPatientSnapshot(pkey).then(function(snapshot) {
          let obj = snapshot.val();
          obj.deleteDate = util.getNow();
          archivePatient(pkey, obj);
        });
      }
    },
    setRoute(route) {
      let vm = this;
      vm.$store.commit("setRoute", route);
    },
    parseUpdate(inputDateTime) {
      let split = inputDateTime.split(" ");
      let date = split[0].split("-").map(x => Number(x));
      date.splice(0, 1);
      date = date.join("/");
      let time = split[1].split(":");
      time.splice(2, 1);
      time = time.join(":");
      return date + " " + time;
    },
    parseSelected(input) {
      return input.pkey == this.$route.params.pkey;
    },
    birthWeightClass(patientData) {
      if (patientData.birthWeightUnknown) {
        return "";
      }
      let label = util.getBirthWeightClass(patientData.birthWeight);
      return label === "normal BW" ? "" : label;
    },
    getCGA(patientData) {
      let cga = util.getCGA(
        util.getNow(),
        patientData.birthdate,
        patientData.ga_week,
        patientData.ga_day
      );
      if (!cga) return "";
      return patientData.ga_week + "+" + patientData.ga_day + " > " + cga;
    },
    condition(patientData) {
      let wm = patientData.watermeterData;
      wm = wm && wm[0] && wm[0].wm;
      if (wm && wm.bw) {
        let feed_daily = wm.feed_total / (wm.bw / 1000 + 0.0001);
        let propotion = feed_daily / 100;
        if (propotion < 0.2) {
          return "condition-warn-1";
        } else if (propotion < 0.4) {
          return "condition-warn-2";
        } else if (propotion < 0.6) {
          return "condition-warn-3";
        } else if (propotion < 0.8) {
          return "condition-warn-4";
        } else {
          return "condition-warn-5";
        }
      }
      return "condition-none";
    },
    toggleCollapse() {
      this.cancelPeekTimers();
      this.peeking = false;
      this.collapsed = !this.collapsed;
    },
    onHoverEnter() {
      if (this.resizing || !this.collapsed || !canHover()) {
        return;
      }
      this.cancelPeekTimers();
      this.peekOpenTimer = window.setTimeout(() => {
        this.peekOpenTimer = 0;
        this.peeking = true;
      }, PEEK_OPEN_DELAY);
    },
    onHoverLeave() {
      if (!this.collapsed || !canHover()) {
        return;
      }
      this.cancelPeekTimers();
      this.peekCloseTimer = window.setTimeout(() => {
        this.peekCloseTimer = 0;
        this.peeking = false;
      }, PEEK_CLOSE_DELAY);
    },
    cancelPeekTimers() {
      if (this.peekOpenTimer) {
        window.clearTimeout(this.peekOpenTimer);
        this.peekOpenTimer = 0;
      }
      if (this.peekCloseTimer) {
        window.clearTimeout(this.peekCloseTimer);
        this.peekCloseTimer = 0;
      }
    },
    startResize(event) {
      if (this.collapsed) {
        return;
      }
      if (event.type === "mousedown" && event.button !== 0) {
        return;
      }
      let point = event.touches ? event.touches[0] : event;
      if (!point) {
        return;
      }
      event.preventDefault();
      this.resizing = true;
      this.resizeStartX = point.clientX;
      this.resizeStartWidth = this.listWidth;
      this.pendingX = point.clientX;
      document.body.classList.add("wm-resizing");
      window.addEventListener("mousemove", this.onResizeMove);
      window.addEventListener("mouseup", this.stopResize);
      window.addEventListener("touchmove", this.onResizeMove, { passive: false });
      window.addEventListener("touchend", this.stopResize);
      window.addEventListener("touchcancel", this.stopResize);
    },
    onResizeMove(event) {
      let point = event.touches ? event.touches[0] : event;
      if (!point) {
        return;
      }
      event.preventDefault();
      this.pendingX = point.clientX;
      if (this.resizeFrame) {
        return;
      }
      this.resizeFrame = window.requestAnimationFrame(() => {
        this.resizeFrame = 0;
        this.applyDragWidth();
      });
    },
    applyDragWidth() {
      let raw = this.resizeStartWidth + (this.pendingX - this.resizeStartX);
      if (raw < MIN_WIDTH - COLLAPSE_SNAP) {
        this.collapsed = true;
        return;
      }
      this.collapsed = false;
      this.listWidth = clampWidth(raw);
    },
    stopResize() {
      if (!this.resizing) {
        return;
      }
      this.resizing = false;
      if (this.resizeFrame) {
        window.cancelAnimationFrame(this.resizeFrame);
        this.resizeFrame = 0;
        this.applyDragWidth();
      }
      document.body.classList.remove("wm-resizing");
      window.removeEventListener("mousemove", this.onResizeMove);
      window.removeEventListener("mouseup", this.stopResize);
      window.removeEventListener("touchmove", this.onResizeMove);
      window.removeEventListener("touchend", this.stopResize);
      window.removeEventListener("touchcancel", this.stopResize);
    },
    resetWidth() {
      if (this.collapsed) {
        return;
      }
      this.listWidth = clampWidth(DEFAULT_WIDTH);
    },
    onDividerKey(event) {
      if (this.collapsed) {
        return;
      }
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") {
        return;
      }
      event.preventDefault();
      let step = event.key === "ArrowRight" ? KEY_STEP : -KEY_STEP;
      this.listWidth = clampWidth(this.listWidth + step);
    },
    onWindowResize() {
      let next = clampWidth(this.listWidth);
      if (next !== this.listWidth) {
        this.listWidth = next;
      }
    }
  },
  beforeRouteUpdate(to, from, next) {
    let vm = this;
    vm.setRoute(to);
    if (to.path.indexOf("/watermeter/archived") === 0) {
      next();
    } else if (to.params.pkey && vm.patientList.find(x => x.pkey == to.params.pkey)) {
      next();
    } else if (!to.params.pkey) {
      next();
    } else {
      next("/watermeter");
    }
  },
  mounted() {
    let vm = this;
    vm.setRoute(vm.$route);
    window.addEventListener("resize", vm.onWindowResize);
    vm.unsubscribePatients = subscribePatients(function(snapshot) {
      vm.$store.commit("setSnapshot", snapshot);
    });
    getRosterSource()
      .then(function(source) {
        vm.rosterSource = source;
      })
      .catch(function() {
        vm.rosterSource = null;
      });
  },
  beforeUnmount() {
    if (this.unsubscribePatients) {
      this.unsubscribePatients();
    }
    this.stopResize();
    this.cancelPeekTimers();
    window.removeEventListener("resize", this.onWindowResize);
  }
};
</script>

<style scoped lang="scss">
.outer {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: row;
  position: relative;
}
.patient-list-container {
  position: relative;
  flex: 0 0 auto;
  box-shadow: 2px 2px 2px 0 rgba(0, 0, 0, 0.3);
  transition: width 0.18s ease;
}
.outer.is-resizing .patient-list-container {
  transition: none;
}
.rail-label {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  writing-mode: vertical-rl;
  letter-spacing: 2px;
  font-size: 0.75rem;
  color: var(--m-ink-faint);
  user-select: none;
  pointer-events: none;
}
.list-panel {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  background-color: var(--m-bg);
}
.is-peeking .list-panel {
  position: absolute;
  top: 0;
  left: 0;
  height: 100%;
  z-index: 500;
  border-right: 1px solid var(--m-border);
  box-shadow: 4px 0 12px 0 rgba(0, 0, 0, 0.3);
}
.list-divider {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 10px;
  margin-left: -5px;
  z-index: 510;
  cursor: col-resize;
  touch-action: none;
  &::before {
    content: "";
    position: absolute;
    top: 0;
    bottom: 0;
    left: 4px;
    width: 2px;
    background-color: transparent;
    transition: background-color 0.15s;
  }
  &:hover::before {
    background-color: var(--m-blue);
  }
  &:focus-visible {
    outline: none;
    &::before {
      background-color: var(--m-blue-deep);
    }
  }
  &.is-locked {
    cursor: default;
  }
}
.outer.is-resizing .list-divider::before {
  background-color: var(--m-blue-deep);
}
.list-toggle {
  position: absolute;
  top: 6px;
  left: 50%;
  transform: translateX(-50%);
  width: 18px;
  height: 34px;
  padding: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--m-border);
  border-radius: 3px;
  background-color: var(--m-surface);
  color: var(--m-ink-soft);
  font-size: 0.85rem;
  line-height: 1;
  cursor: pointer;
  box-shadow: 0 1px 2px 0 rgba(0, 0, 0, 0.2);
  transition: background-color 0.2s, color 0.2s;
  &:hover {
    background-color: var(--m-blue-soft);
    color: var(--m-blue-ink);
  }
}
@media (pointer: coarse) {
  .list-divider {
    width: 20px;
    margin-left: -10px;
    &::before {
      left: 9px;
    }
  }
  .list-toggle {
    width: 24px;
    height: 40px;
  }
}
.add-patient {
  flex: 0 0 auto;
}
#btn-add-patient {
  width: 100%;
  background-color: var(--m-blue-soft);
  border: 0px;
  padding-top: 5px;
  padding-bottom: 5px;
  cursor: pointer;
  &:hover {
    background-color: var(--m-blue);
  }
  transition: all 0.3s;
}
.patient-list-sort {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 0.75rem;
  color: var(--m-ink-soft);
  select {
    flex: 1 1 auto;
    font-size: 0.75rem;
    padding: 1px 2px;
    border: 1px solid var(--m-border);
    border-radius: 3px;
    background-color: var(--m-surface);
    color: var(--m-ink);
  }
}
.patient-list-actions {
  flex: 0 0 auto;
  display: flex;
  gap: 6px;
}
.list-action-btn {
  flex: 1 1 0;
  text-align: center;
  font-size: 0.75rem;
  padding: 3px 4px;
  border: 0;
  border-radius: 3px;
  background-color: var(--m-surface-alt);
  color: var(--m-ink);
  text-decoration: none;
  cursor: pointer;
  transition: all 0.3s;
  &:hover {
    background-color: var(--m-border);
  }
}
.patient-list {
  overflow-x: hidden;
  overflow-y: scroll;
  flex: 1 1 auto;
}
.patient {
  flex-grow: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.patient-card {
  text-decoration: none !important;
  box-shadow: 1px 1px 1px 0 rgba(0, 0, 0, 0.1);
  padding-left: 3px;
  transition: all 0.2s;
  color: hsla(0, 0%, 0%, 0.9);
  &.condition-none {
    background-color: var(--m-cond-0);
  }
  &.condition-warn-1 {
    background-color: var(--m-cond-1);
  }
  &.condition-warn-2 {
    background-color: var(--m-cond-2);
  }
  &.condition-warn-3 {
    background-color: var(--m-cond-3);
  }
  &.condition-warn-4 {
    background-color: var(--m-cond-4);
  }
  &.condition-warn-5 {
    background-color: var(--m-cond-5);
  }

  .bw-tag {
    font-size: 0.65em;
    line-height: 1.3;
    white-space: nowrap;
    font-weight: 600;
    color: var(--m-blue-ink);
    background-color: var(--m-blue-pale);
    border-radius: 3px;
    padding: 0 4px;
    margin-left: 4px;
  }

  .title-line {
    display: flex;
    justify-content: space-between;
    .name {
      color: var(--m-blue-ink);
      font-weight: 700;
    }
    .btn-close {
      flex: none;
      align-self: flex-start;
      width: 1em;
      height: 1em;
      padding: 0.2em;
      background-size: 0.6em;
      opacity: 0.4;
      &:hover {
        opacity: 0.9;
      }
    }
  }
}
.patient-card-selected {
  box-shadow: 3px 3px 5px 0 rgba(0, 0, 0, 0.5) !important;
}
.patient-card:hover {
  box-shadow: 3px 3px 5px 0 rgba(0, 0, 0, 0.2);
}
.cga-data {
  color: var(--m-blue-deep);
  display: flex;
  flex-direction: row;
  justify-content: space-between;
  align-items: center;
  padding-left: 5px;
  padding-right: 15px;
  height: 16px;
  gap: 0 6px;
  white-space: nowrap;
  & > div:first-child {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  & > div:last-child {
    flex: 0 0 auto;
  }
  font-size: 0.85em;
}
.update-time {
  padding-left: 5px;
}
.h100 {
  height: 100%;
}
.w20 {
  width: 20%;
}
.w80 {
  width: 80%;
}
.inline {
  display: inline-block;
  white-space: nowrap;
}
.text-xs {
  font-size: 0.8em;
}
#information {
  height: 100%;
  overflow-y: scroll !important;
  font-family: Consolas, Menlo, "Liberation Mono", "DejaVu Sans Mono", "Courier New", monospace;
}

::-webkit-scrollbar {
  width: 0.6em;
  height: 0.6em;
}

::-webkit-scrollbar-thumb {
  border-radius: 5px;
  background-color: var(--m-blue);
}

::-webkit-scrollbar-thumb:hover {
  background-color: var(--m-blue-deep);
}

::-webkit-scrollbar-track {
  border-radius: 5px;
  background-color: var(--m-surface-alt);
}
</style>

<!-- body 不在 scoped 的作用範圍內，拖曳中鎖住整頁的文字選取與游標得另開一塊。 -->
<style lang="scss">
body.wm-resizing {
  cursor: col-resize !important;
  user-select: none;
  -webkit-user-select: none;
}
</style>
