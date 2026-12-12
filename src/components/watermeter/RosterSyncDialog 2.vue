<template>
  <div class="roster-modal" v-show="show" @click="close">
    <div class="roster-panel" @click.stop>
      <div class="roster-header">
        <span>
          <span class="fw-bold">更新病人清單</span>
          <span class="not-live" v-if="!isLive">＊本功能尚未接通</span>
        </span>
        <button type="button" class="btn-close" aria-label="關閉" @click="close"></button>
      </div>
      <div class="not-live-note" v-if="!isLive">
        目前的名單來源是{{ sourceLabel }}，不代表病房現況。
      </div>

      <div class="roster-body">
        <div v-if="loading" class="text-muted p-3">查詢…</div>

        <div v-else-if="error" class="alert alert-danger mb-0">
          <div class="fw-bold">{{ error }}</div>
          <ul v-if="errorDetail && errorDetail.length" class="mb-0 mt-2">
            <li v-for="(item, index) in errorDetail" :key="index">{{ item }}</li>
          </ul>
        </div>

        <div v-else-if="result">
          <div class="alert alert-success">
            已套用：新增 {{ result.summary.added }} 位、取回 {{ result.summary.restored }} 位、換床
            {{ result.summary.updated }} 位、封存 {{ result.summary.archived }} 位。
          </div>
          <div v-if="result.summary.failed" class="alert alert-warning">
            有 {{ result.summary.failed }} 筆未能套用：
            <ul class="mb-0 mt-2">
              <li v-for="(item, index) in result.applied.failed" :key="index">
                {{ item.action }} {{ item.hisid || item.pkey }} — {{ item.error }}
              </li>
            </ul>
          </div>
          <div class="text-muted text-xs">封存動作可逆，出院超過七日需使用管理員帳號(vghtpenb@gmail.com)取回。</div>
        </div>

        <div v-else-if="diff">
          <div class="roster-summary text-xs text-muted mb-2">
            來源 {{ diff.source }}, 名單 {{ diff.summary.rosterCount }} 筆（可比對
            {{ diff.summary.rosterMatchable }}）, 目前在院 {{ diff.summary.activeCount }} 位
          </div>

          <div v-if="diff.blockers.length" class="alert alert-danger">
            <div class="fw-bold mb-1">名單未通過安全檢查，無法套用</div>
            <ul class="mb-0">
              <li v-for="(item, index) in diff.blockers" :key="index">{{ item }}</li>
            </ul>
          </div>

          <div v-if="diff.warnings.length" class="alert alert-warning">
            <ul class="mb-0">
              <li v-for="(item, index) in diff.warnings" :key="index">{{ item }}</li>
            </ul>
          </div>

          <div v-if="!hasChanges && !diff.blockers.length" class="alert alert-secondary mb-0">
            搜尋名單與目前在院病人一致，不需變更。
          </div>

          <section v-if="diff.toAdd.length" class="roster-section">
            <div class="roster-section-title">
              <label>
                <input type="checkbox" :checked="allChecked('add')" @change="toggleAll('add', $event)">
                新增入院（{{ diff.toAdd.length }}）
              </label>
            </div>
            <label v-for="item in diff.toAdd" :key="item.hisid" class="roster-row">
              <input type="checkbox" :value="item.hisid" v-model="selectedAdd">
              <span class="bed">{{ item.bedno || '—' }}</span>
              <span class="name">{{ item.name || '(未提供姓名)' }}</span>
              <span class="hisid text-muted">{{ item.hisid }}</span>
            </label>
            <div class="text-xs text-muted mt-1">
              GA不在傳入範圍，新增後需由醫師補填GA才能計算。
            </div>
          </section>

          <section v-if="diff.toRestore.length" class="roster-section roster-section-restore">
            <div class="roster-section-title">
              封存區有同病歷號（{{ diff.toRestore.length }}）— 請逐筆選擇
            </div>
            <div class="text-xs text-muted mb-2">
              直接開新的一筆會讓同病歷號散成多筆研究代號，該病歷號的舊水表資料會留在封存區。
            </div>
            <div v-for="item in diff.toRestore" :key="item.hisid" class="restore-row">
              <div class="restore-head">
                <span class="bed">{{ item.entry.bedno || '—' }}</span>
                <span class="name">{{ item.entry.name || '(未提供姓名)' }}</span>
                <span class="hisid text-muted">{{ item.hisid }}</span>
              </div>
              <label
                v-for="candidate in item.candidates"
                :key="candidate.pkey"
                class="restore-option"
              >
                <input type="radio" :name="'restore-' + item.hisid" :value="candidate.pkey"
                  v-model="restoreChoice[item.hisid]">
                取回 {{ candidate.deleteDate || '(無封存時間)' }} 封存的水表
                <span class="text-muted">（{{ candidate.name || '未命名' }}@{{ candidate.bedno || '—' }}，{{ candidate.number }} 筆資料）</span>
              </label>
              <label class="restore-option">
                <input type="radio" :name="'restore-' + item.hisid" value="__new__"
                  v-model="restoreChoice[item.hisid]">
                開新的，同病歷號舊資訊留封存區
              </label>
              <label class="restore-option">
                <input type="radio" :name="'restore-' + item.hisid" value=""
                  v-model="restoreChoice[item.hisid]">
                本次不處理
              </label>
            </div>
          </section>

          <section v-if="diff.toUpdate.length" class="roster-section">
            <div class="roster-section-title">
              <label>
                <input type="checkbox" :checked="allChecked('update')" @change="toggleAll('update', $event)">
                換床（{{ diff.toUpdate.length }}）
              </label>
            </div>
            <label v-for="item in diff.toUpdate" :key="item.pkey" class="roster-row">
              <input type="checkbox" :value="item.pkey" v-model="selectedUpdate">
              <span class="bed">{{ item.from.bedno || '—' }} → {{ item.to.bedno }}</span>
              <span class="name">{{ item.name }}</span>
              <span class="hisid text-muted">{{ item.hisid }}</span>
            </label>
          </section>

          <section v-if="diff.toArchive.length" class="roster-section roster-section-danger">
            <div class="roster-section-title">
              <label>
                <input type="checkbox" :checked="allChecked('archive')" @change="toggleAll('archive', $event)">
                移至過去病人（{{ diff.toArchive.length }}）
              </label>
            </div>
            <label v-for="item in diff.toArchive" :key="item.pkey" class="roster-row">
              <input type="checkbox" :value="item.pkey" v-model="selectedArchive">
              <span class="bed">{{ item.bedno || '—' }}</span>
              <span class="name">{{ item.name }}</span>
              <span class="hisid text-muted">{{ item.hisid }}．{{ item.number }} 筆資料</span>
            </label>
          </section>

          <section v-if="diff.unmatchable.length" class="roster-section roster-section-muted">
            <div class="roster-section-title">無法比對（{{ diff.unmatchable.length }}）</div>
            <div v-for="item in diff.unmatchable" :key="item.pkey" class="roster-row">
              <span class="bed">{{ item.bedno || '—' }}</span>
              <span class="name">{{ item.name }}</span>
              <span class="hisid text-muted">{{ item.reason }}</span>
            </div>
          </section>
        </div>
      </div>

      <div class="roster-footer">
        <button type="button" class="roster-btn" @click="load" :disabled="loading || applying">
          重新比對
        </button>
        <button
          type="button"
          class="roster-btn roster-btn-primary"
          v-if="diff && !result && !diff.blockers.length"
          :disabled="applying || !selectedCount"
          @click="apply(false)"
        >
          {{ applying ? '套用中…' : '套用選取的 ' + selectedCount + ' 項' }}
        </button>
        <button type="button" class="roster-btn" @click="close">關閉</button>
      </div>
    </div>
  </div>
</template>

<script>
import { previewRoster, applyRoster } from "@/services/rosterService";
import { refreshPatients } from "@/services/watermeterService";

export default {
  name: "rosterSyncDialog",
  props: {
    show: { type: Boolean, default: false },
    source: { type: Object, default: null }
  },
  data() {
    return {
      loading: false,
      applying: false,
      error: "",
      errorDetail: null,
      diff: null,
      result: null,
      selectedAdd: [],
      selectedUpdate: [],
      selectedArchive: [],
      restoreChoice: {}
    };
  },
  computed: {
    isLive() {
      return Boolean(this.source && this.source.source === "fhir" && this.source.configured);
    },
    sourceLabel() {
      if (!this.source) {
        return "未知";
      }
      return this.source.source === "file" ? "檔案（匯出檔或測試檔）" : this.source.description;
    },
    hasChanges() {
      if (!this.diff) {
        return false;
      }
      return (
        this.diff.toAdd.length + this.diff.toUpdate.length + this.diff.toArchive.length > 0
      );
    },
    restoreDecided() {
      return Object.keys(this.restoreChoice).filter(key => this.restoreChoice[key]).length;
    },
    selectedCount() {
      return (
        this.selectedAdd.length +
        this.selectedUpdate.length +
        this.selectedArchive.length +
        this.restoreDecided
      );
    }
  },
  watch: {
    show(value) {
      if (value) {
        this.load();
      }
    }
  },
  methods: {
    reset() {
      this.error = "";
      this.errorDetail = null;
      this.result = null;
      this.selectedAdd = [];
      this.selectedUpdate = [];
      this.selectedArchive = [];
      this.restoreChoice = {};
    },
    load() {
      let vm = this;
      vm.reset();
      vm.diff = null;
      vm.loading = true;
      previewRoster()
        .then(function(diff) {
          vm.diff = diff;
          vm.selectedAdd = diff.toAdd.map(item => item.hisid);
          vm.selectedUpdate = diff.toUpdate.map(item => item.pkey);
          vm.selectedArchive = diff.toArchive.map(item => item.pkey);
          let choice = {};
          diff.toRestore.forEach(item => {
            choice[item.hisid] = "";
          });
          vm.restoreChoice = choice;
        })
        .catch(function(error) {
          vm.error = error.message || "無法取得在院名單";
        })
        .finally(function() {
          vm.loading = false;
        });
    },
    allChecked(kind) {
      if (kind === "add") {
        return this.diff.toAdd.length > 0 && this.selectedAdd.length === this.diff.toAdd.length;
      }
      if (kind === "update") {
        return (
          this.diff.toUpdate.length > 0 && this.selectedUpdate.length === this.diff.toUpdate.length
        );
      }
      return (
        this.diff.toArchive.length > 0 && this.selectedArchive.length === this.diff.toArchive.length
      );
    },
    toggleAll(kind, event) {
      let checked = event.target.checked;
      if (kind === "add") {
        this.selectedAdd = checked ? this.diff.toAdd.map(item => item.hisid) : [];
      } else if (kind === "update") {
        this.selectedUpdate = checked ? this.diff.toUpdate.map(item => item.pkey) : [];
      } else {
        this.selectedArchive = checked ? this.diff.toArchive.map(item => item.pkey) : [];
      }
    },
    apply(confirmBulkArchive) {
      let vm = this;
      vm.applying = true;
      vm.error = "";
      vm.errorDetail = null;

      let restore = [];
      let extraAdd = [];
      Object.keys(vm.restoreChoice).forEach(function(hisid) {
        let choice = vm.restoreChoice[hisid];
        if (!choice) {
          return;
        }
        if (choice === "__new__") {
          extraAdd.push(hisid);
        } else {
          restore.push(choice);
        }
      });

      applyRoster(
        {
          fingerprint: vm.diff.fingerprint,
          add: vm.selectedAdd.concat(extraAdd),
          restore: restore,
          update: vm.selectedUpdate,
          archive: vm.selectedArchive
        },
        confirmBulkArchive
      )
        .then(function(result) {
          vm.result = result;
          refreshPatients();
          vm.$emit("applied", result);
        })
        .catch(function(error) {
          if (error.status === 409 && /安全門檻/.test(error.message) && !confirmBulkArchive) {
            if (window.confirm(error.message + "\n\n封存病人比例高，確定封存？")) {
              vm.apply(true);
              return;
            }
            vm.applying = false;
            return;
          }
          vm.error = error.message || "套用失敗";
          vm.errorDetail = Array.isArray(error.detail) ? error.detail : null;
        })
        .finally(function() {
          if (!vm.applying || vm.result || vm.error) {
            vm.applying = false;
          }
        });
    },
    close() {
      this.$emit("close");
    }
  }
};
</script>

<style scoped>
.roster-modal {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background-color: rgba(0, 0, 0, 0.35);
  z-index: 9999999;
}
.roster-panel {
  position: relative;
  margin: auto;
  top: 8%;
  width: 92%;
  max-width: 760px;
  max-height: 84vh;
  display: flex;
  flex-direction: column;
  background-color: var(--m-surface);
  border-radius: 8px;
  overflow: hidden;
}
.not-live {
  margin-left: 8px;
  font-size: 0.75rem;
  color: var(--alert-red-ink);
}
.not-live-note {
  padding: 6px 16px;
  font-size: 0.75rem;
  line-height: 1.5;
  color: var(--m-ink-soft);
  background-color: var(--m-surface-alt);
  border-bottom: 1px solid var(--m-border);
}
.roster-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-bottom: 1px solid var(--m-border);
}
.roster-body {
  padding: 16px;
  overflow-y: auto;
  font-size: 0.9rem;
}
.roster-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px 16px;
  border-top: 1px solid var(--m-border);
}
.roster-btn {
  border: 1px solid var(--m-border);
  background-color: var(--m-surface);
  border-radius: 4px;
  padding: 4px 14px;
  font-size: 0.9rem;
}
.roster-btn:disabled {
  opacity: 0.5;
}
.roster-btn-primary {
  background-color: var(--m-blue-deep);
  border-color: var(--m-blue-deep);
  color: var(--m-surface);
}
.roster-section {
  margin-bottom: 16px;
  padding: 8px 12px;
  border: 1px solid var(--m-border);
  border-radius: 6px;
}
.roster-section-danger {
  border-color: var(--m-rose);
  background-color: var(--m-rose-pale);
}
.roster-section-restore {
  border-color: var(--m-sand);
  background-color: var(--m-sand-pale);
}
.restore-row {
  padding: 6px 0;
  border-top: 1px dashed var(--m-border);
}
.restore-row:first-of-type {
  border-top: 0;
}
.restore-head {
  display: flex;
  gap: 8px;
  font-weight: 600;
  margin-bottom: 2px;
}
.restore-option {
  display: block;
  padding-left: 12px;
  font-size: 0.85rem;
}
.restore-option input {
  margin-right: 4px;
}
.roster-section-muted {
  border-style: dashed;
  color: var(--m-ink-soft);
}
.roster-section-title {
  font-weight: 600;
  margin-bottom: 6px;
}
.roster-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 2px 0;
}
.roster-row .bed {
  min-width: 92px;
}
.roster-row .name {
  min-width: 120px;
}
.text-xs {
  font-size: 0.75rem;
}
</style>
