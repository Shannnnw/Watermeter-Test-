<template>
  <div class="archived p-3">
    <h4 class="mb-2">過去病人</h4>

    <ul class="nav nav-pills nav-sm mb-3">
      <li class="nav-item">
        <button
          type="button"
          class="nav-link"
          :class="{ active: tab === 'deidentified' }"
          @click="switchWindow('deidentified')"
        >出院&gt;7d（去識別）</button>
      </li>
      <li class="nav-item">
        <button
          type="button"
          class="nav-link"
          :class="{ active: tab === 'recent' }"
          @click="switchWindow('recent')"
        >七天內出院</button>
      </li>
    </ul>

    <archived-statistics v-if="tab === 'deidentified'" />

    <div class="input-group input-group-sm mb-3 archived-search">
      <span class="input-group-text">搜尋</span>
      <input
        type="text"
        class="form-control"
        :placeholder="searchPlaceholder"
        v-model="search"
        @keyup.enter="reload"
      >
      <button type="button" class="btn btn-outline-secondary" @click="reload">查詢</button>
      <button type="button" class="btn btn-outline-secondary" v-if="search" @click="clearSearch">
        清除
      </button>
    </div>

    <div v-if="error" class="alert alert-danger">{{ error }}</div>
    <div v-if="loading" class="text-muted">載入中…</div>

    <template v-if="!loading && !error">
      <div class="text-xs text-muted mb-2">
        共 {{ total }} 位
        <span v-if="total">，第 {{ offset + 1 }}–{{ offset + patients.length }} 位</span>
      </div>

      <div v-if="!patients.length" class="text-muted">沒有符合的封存病人。</div>

      <div v-else-if="tab === 'recent'" class="archived-table">
        <table class="table table-sm table-hover align-middle">
          <thead>
            <tr>
              <th>床號</th>
              <th>姓名</th>
              <th>病歷號</th>
              <th>研究代號</th>
              <th>最後水表</th>
              <th>封存時間</th>
              <th class="text-end">筆數</th>
              <th>最後更新</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="patient in patients" :key="patient.pkey">
              <td>{{ patient.bedno || '—' }}</td>
              <td>{{ patient.name || '(未命名)' }}</td>
              <td>{{ patient.hisid || '—' }}</td>
              <td class="text-xs text-muted">{{ patient.studyId }}</td>
              <td>{{ patient.lastRecordDate || '—' }}</td>
              <td class="text-xs text-muted">{{ patient.deleteDate || '—' }}</td>
              <td class="text-end">{{ patient.number }}</td>
              <td class="text-xs text-muted">{{ patient.updateBy }}</td>
              <td class="text-end text-nowrap">
                <patient-actions
                  :patient="patient"
                  :can-write="canWrite"
                  :restoring="restoring"
                  :removing="removing"
                  @restore="restore"
                  @remove="remove"
                />
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-else class="archived-table">
        <table class="table table-sm table-hover align-middle">
          <thead>
            <tr>
              <th>研究代號</th>
              <th>病歷號</th>
              <th>病房</th>
              <th>性別</th>
              <th>GA</th>
              <th>最後水表</th>
              <th class="text-end">筆數</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="patient in patients" :key="patient.pkey">
              <td class="study-id">{{ patient.studyId }}</td>
              <td>
                <span v-if="!isAdmin" class="text-xs text-muted text-nowrap">
                  [北榮病歷號：（限管理員帳號）]
                </span>
                <span v-else-if="patient.hisid" class="hisid">{{ patient.hisid }}</span>
                <span v-else class="text-muted">—</span>
              </td>
              <td>{{ patient.bedno || '—' }}</td>
              <td>{{ genderText(patient.gender) }}</td>
              <td>{{ gaText(patient) }}</td>
              <td class="text-xs text-muted">{{ patient.lastRecordYear || '—' }}</td>
              <td class="text-end">{{ patient.number }}</td>
              <td class="text-end text-nowrap">
                <patient-actions
                  :patient="patient"
                  :can-write="canWrite"
                  :read-only="!isAdmin"
                  :restoring="restoring"
                  :removing="removing"
                  @restore="restore"
                  @remove="remove"
                />
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="d-flex align-items-center gap-2" v-if="total > limit">
        <button type="button" class="btn btn-sm btn-outline-secondary"
          :disabled="offset === 0" @click="page(-1)">上一頁</button>
        <button type="button" class="btn btn-sm btn-outline-secondary"
          :disabled="offset + limit >= total" @click="page(1)">下一頁</button>
      </div>

      <div class="text-xs text-muted mt-3">
        <template v-if="tab === 'recent'">
          出院七天內的病人以實名顯示，可以唯獨瀏覽/取回在院清單/自資料庫刪除。
        </template>
        <template v-else>
          病人出院超過七天後，在本頁需要以研究代號搜尋和唯讀瀏覽； <br />
          管理員帳號(vghtpenb@gmail.com)可見病歷號、執行取回在院清單/自資料庫刪除功能。
        </template>
      </div>
    </template>
  </div>
</template>

<script>
import {
  listArchivedPatients,
  unarchivePatient,
  deletePatient
} from "@/services/watermeterService";
import { isAdminUser, isReadOnlyUser } from "@/services/authService";
import ArchivedStatistics from "./ArchivedStatistics";
import PatientActions from "./ArchivedPatientActions";

export default {
  name: "archivedPatients",
  components: {
    "patient-actions": PatientActions,
    "archived-statistics": ArchivedStatistics
  },
  data() {
    return {
      patients: [],
      total: 0,
      limit: 50,
      offset: 0,
      search: "",
      tab: "deidentified",
      loading: false,
      error: "",
      restoring: "",
      removing: ""
    };
  },
  computed: {
    isAdmin() {
      return isAdminUser();
    },
    canWrite() {
      return !isReadOnlyUser();
    },
    searchPlaceholder() {
      return this.tab === "recent" ? "病歷號 / 姓名 / 床號" : "研究代號（P-XXXXXXXX）";
    }
  },
  watch: {
    "$route.query.window": function(value) {
      let next = value === "recent" ? "recent" : "deidentified";
      if (next !== this.tab) {
        this.tab = next;
        this.search = "";
        this.offset = 0;
        this.load();
      }
    }
  },
  created() {
    this.tab =
      this.$route.query.window === "recent" ? "recent" : "deidentified";
    this.load();
  },
  methods: {
    genderText(gender) {
      if (gender === "male") return "男";
      if (gender === "female") return "女";
      return "—";
    },
    gaText(patient) {
      if (!patient.ga_week) return "—";
      return patient.ga_week + "+" + (patient.ga_day || 0);
    },
    switchWindow(next) {
      if (this.tab === next) {
        return;
      }
      this.tab = next;
      this.search = "";
      this.offset = 0;
      this.$router.replace({ query: next === "deidentified" ? {} : { window: next } });
      this.load();
    },
    load() {
      let vm = this;
      vm.loading = true;
      vm.error = "";
      listArchivedPatients({
        window: vm.tab,
        search: vm.search,
        limit: vm.limit,
        offset: vm.offset
      })
        .then(function(page) {
          vm.patients = page.patients;
          vm.total = page.total;
          vm.limit = page.limit;
          vm.offset = page.offset;
        })
        .catch(function(error) {
          vm.error = error.message || "無法載入封存病人清單";
        })
        .finally(function() {
          vm.loading = false;
        });
    },
    reload() {
      this.offset = 0;
      this.load();
    },
    clearSearch() {
      this.search = "";
      this.reload();
    },
    page(direction) {
      this.offset = Math.max(0, this.offset + direction * this.limit);
      this.load();
    },
    label(patient) {
      if (patient.deidentified) {
        return patient.studyId;
      }
      return (patient.name || "未命名") + "（病歷號 " + (patient.hisid || "未填") + "）";
    },
    remove(patient) {
      let vm = this;
      let who = vm.label(patient);

      if (!window.confirm(
        "自資料庫中移除「" + who + "」？\n\n"
      )) {
        return;
      }
      if (patient.number > 0 && !window.confirm(
        "刪除動作會將" + who + "的" + patient.number + " 筆紀錄從資料庫移除。\n\n" +
        "確定刪除「" + who + "」？"
      )) {
        return;
      }

      vm.removing = patient.pkey;
      vm.error = "";
      deletePatient(patient.pkey)
        .then(function() {
          vm.load();
        })
        .catch(function(error) {
          vm.error = error.message || "刪除失敗";
        })
        .finally(function() {
          vm.removing = "";
        });
    },
    restore(patient) {
      let vm = this;
      let prompt = patient.deidentified
        ? "將「" + patient.studyId + "」取回在院清單？"
        : "將「" + (patient.name || "未命名病人") + "」取回在院清單?";
      if (!window.confirm(prompt)) {
        return;
      }
      vm.restoring = patient.pkey;
      vm.error = "";
      unarchivePatient(patient.pkey)
        .then(function() {
          vm.load();
        })
        .catch(function(error) {
          vm.error = error.message || "取回失敗，請確認本病歷號是否有現存在院檔案";
        })
        .finally(function() {
          vm.restoring = "";
        });
    }
  }
};
</script>

<style scoped>
.archived {
  height: 100%;
  overflow-y: auto;
}
.archived-search {
  max-width: 480px;
}

.archived-table {
  overflow-x: auto;
}
.archived-table th:last-child,
.archived-table td:last-child {
  position: sticky;
  right: 0;
  background-color: var(--bs-table-bg, #fff);
  border-left: 1px solid var(--m-border);
}
.nav-sm .nav-link {
  padding: 2px 12px;
  font-size: 0.85rem;
}
.study-id,
.hisid {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  letter-spacing: 0.02em;
}
.text-xs {
  font-size: 0.75rem;
}
</style>
