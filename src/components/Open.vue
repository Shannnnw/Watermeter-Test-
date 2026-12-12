<template>
  <div class="handoff p-4">
    <div v-if="state === 'loading'" class="text-muted">
      正在開啟病歷號 {{ hisid }} …
    </div>

    <div v-else-if="state === 'confirm'">
      <h5>當前沒有該病人資訊</h5>
      <p class="text-muted mb-3">
        病歷號 <strong>{{ hisid }}</strong> 不在目前的在院清單裡。
      </p>

      <div v-if="archived.length" class="archived-box mb-3">
        <div class="mb-2">封存區有出院不久的同號病歷，取回會一併保留原本的水表紀錄：</div>
        <div v-for="item in archived" :key="item.pkey" class="archived-row">
          <span>{{ item.name || '（無姓名）' }} {{ item.bedno }}</span>
          <span class="text-muted text-xs">封存 {{ item.deleteDate || '—' }}，{{ item.number }} 筆紀錄</span>
          <button type="button" v-on:click="restore(item.pkey)" :disabled="busy">取回這一筆</button>
        </div>
      </div>

      <div class="actions">
        <button type="button" v-on:click="create" :disabled="busy">是，建立檔案</button>
        <button type="button" class="secondary" v-on:click="cancel" :disabled="busy">否，回病人清單</button>
      </div>
    </div>

    <div v-else class="text-danger">
      <p>{{ message }}</p>
      <router-link to="/login2">回登入頁</router-link>
    </div>
  </div>
</template>

<script>
import util from "@/util.js";
import { handoff, hasHandoffLogin, getCurrentUserId, isReadOnlyUser } from "@/services/authService";
import { addPatient, unarchivePatient } from "@/services/watermeterService";

export default {
  name: "OpenHandoff",
  data: function() {
    return {
      state: "loading",
      hisid: "",
      archived: [],
      message: "",
      busy: false
    };
  },
  mounted: function() {
    let vm = this;
    vm.hisid = String(vm.$route.query.hisid || "").trim();
    if (!vm.hisid) {
      vm.fail("網址沒有帶病歷號，格式應為 /open?hisid=病歷號。");
      return;
    }
    if (!hasHandoffLogin()) {
      vm.$router.replace({ path: "/login2", query: { redirect: vm.$route.fullPath } });
      return;
    }

    handoff(vm.hisid).then(
      function(result) {
        if (result.found) {
          vm.$router.replace("/watermeter/pkey/" + result.pkey);
          return;
        }
        vm.archived = result.archived || [];
        vm.state = "confirm";
      },
      function(error) {
        vm.fail(error && error.message ? error.message : "無法連線到水表系統。");
      }
    );
  },
  methods: {
    fail: function(message) {
      this.message = message;
      this.state = "error";
    },
    create: function() {
      let vm = this;
      if (isReadOnlyUser()) {
        vm.fail("此帳號為唯讀，無法建立病人。");
        return;
      }
      vm.busy = true;
      addPatient({
        hisid: vm.hisid,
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
        updateBy: getCurrentUserId(),
        watermeter: []
      }).then(
        function(created) {
          vm.$router.replace("/watermeter/pkey/" + created.key);
        },
        function(error) {
          vm.busy = false;
          vm.fail(error && error.message ? error.message : "建立病人失敗。");
        }
      );
    },
    restore: function(pkey) {
      let vm = this;
      vm.busy = true;
      unarchivePatient(pkey).then(
        function() {
          vm.$router.replace("/watermeter/pkey/" + pkey);
        },
        function(error) {
          vm.busy = false;
          vm.fail(error && error.message ? error.message : "取回失敗。");
        }
      );
    },
    cancel: function() {
      this.$router.replace("/watermeter");
    }
  }
};
</script>

<style scoped>
.handoff {
  max-width: 640px;
  margin: 0 auto;
}
.archived-box {
  border: 1px solid #dee2e6;
  border-radius: 4px;
  padding: 0.75rem;
}
.archived-row {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.25rem 0;
}
.archived-row .text-muted {
  margin-left: auto;
}
.actions {
  display: flex;
  gap: 0.5rem;
}
.actions .secondary {
  background: transparent;
}
</style>
