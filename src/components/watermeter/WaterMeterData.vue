<template>
  <div style="overflow-x:auto">

    <div class="container p-2 mt-2 flex-non-grow">
      <div id="controller">

        <div
          id="dateinput"
          class="input-group input-group-sm  tooltip-container"
        >
          <span
            class="input-group-text"
            id="inputGroup-sizing-sm"
          >日期</span>
          <input
            type="date"
            max="9999-12-31"
            :class="{'input-warn':waterMeterData.date!=getToday()}"
            class="form-control"
            v-model="waterMeterData.date"
          >
          <span
            class="tooltiptext-notshow warn no-arrow"
            :class="{'showtooltip':waterMeterData.date!=getToday()}"
          >這不是今天的日期，請確認是否先Ditto</span>
        </div>

        <div
          id="bwinput"
          class="input-group input-group-sm tooltip-container"
        >
          <span
            class="input-group-text"
            id="inputGroup-sizing-sm"
          >計算體重(g)</span>
          <input
            :class="{'input-error':!waterMeterData.bw||waterMeterData.bw==0,'input-warn':waterMeterData.bw>0&&waterMeterData.bw<400,'input-ok':waterMeterData.bw>=400}"
            type="number"
            step="5"
            min="0"
            form="novalidatedform"
            class="form-control"
            v-model="waterMeterData.bw"
          >
          <span
            class="tooltiptext-notshow"
            :class="{'showtooltip':!waterMeterData.bw||waterMeterData.bw==0}"
          >必須先輸入計算體重</span>
        </div>

        <div
          id="bwinput"
          class="input-group input-group-sm tooltip-container"
        >
          <span
            class="input-group-text"
            id="inputGroup-sizing-sm"
          >實際體重(g)</span>
          <input
            :class="{'input-warn':!waterMeterData.bw_measure||waterMeterData.bw_measure<400,'input-ok':waterMeterData.bw_measure>=400}"
            placeholder=""
            type="number"
            step="5"
            min="0"
            form="novalidatedform"
            class="form-control"
            v-model="waterMeterData.bw_measure"
          >
          <span class="tooltiptext">用來繪製growth chart</span>
        </div>

        <div
          id="noteinput"
          class="input-group input-group-sm"
        >
          <span
            class="input-group-text"
            id="inputGroup-sizing-sm"
          >附註</span>
          <input
            type="text"
            class="form-control"
            v-model="waterMeterData.note"
            aria-label="Small"
            aria-describedby="inputGroup-sizing-sm"
          >
        </div>

        <button
          type="button"
          tabindex="-1"
          class="btn btn-sm"
          :class="[waterMeterData.date==getToday()?'btn-primary':'btn-light']"
          v-on:click="save"
        >儲存</button>
        <button
          type="button"
          tabindex="-1"
          class="btn btn-sm btn-success"
          v-on:click="copyData"
        >Ditto</button>
        <button
          type="button"
          tabindex="-1"
          class="btn btn-sm btn-danger"
          v-on:click="discardChange"
        >捨棄</button>
        <button
          type="button"
          tabindex="-1"
          class="btn btn-sm btn-info"
          v-on:click="returnPatient"
        >返回</button>

      </div>
      <div class="last-update">
        <small>last update: {{lastUpdate}} by {{updateBy}}</small>
      </div>
    </div>
    <watermeter-table
      class="p-1 flex-grow flex"
      ref="wmtable"
      :wm="waterMeterData.wm"
      :pn="waterMeterData.pn"
      :temp="temp"
      :patient="currentPatient"
      :record="waterMeterData"
      :patient-key="$route.params.pkey"
      :record-key="$route.params.dkey"
    > </watermeter-table>
  </div>
</template>

<script>
import util from "@/util";
import WaterMeterTable from "./WaterMeterTable";
import { getCurrentUserId, isReadOnlyUser } from "@/services/authService";
import {
  addWaterMeterData,
  isVersionConflict,
  refreshPatients,
  updateWaterMeterData
} from "@/services/watermeterService";
import { confirmDialog } from "@/services/confirmDialog";
import { fillBolusRoutes } from "@shared/drugs";
export default {
  name: "watermeterData",
  components: {
    "watermeter-table": WaterMeterTable,
  },
  data: function () {
    return {
      temp: {},
      waterMeterData: {
        date: "",
        bw: 0,
        bw_measure: 0,
        note: "",
        active: true,
        wm: {},
        pn: {},
      },
      waterMeterImage: {
        date: "",
        bw: 0,
        bw_measure: 0,
        note: "",
        active: true,
        wm: {},
        pn: {},
      },
      lastUpdate: "",
      updateBy: "",
      baseVersion: null,
    };
  },
  methods: {
    loadWaterMeterData() {
      let vm = this;
      let waterMeterData = vm.$store.getters.currentWaterMeterData;
      if (!waterMeterData) {
        return;
      }
      vm.waterMeterImage.date = vm.waterMeterData.date = waterMeterData.date;
      vm.waterMeterImage.bw = vm.waterMeterData.bw = waterMeterData.bw;
      vm.waterMeterImage.bw_measure = vm.waterMeterData.bw_measure =
        waterMeterData.bw_measure;
      vm.waterMeterImage.note = vm.waterMeterData.note = waterMeterData.note;

      Object.keys(waterMeterData.wm).map(function (objectKey, index) {
        vm.waterMeterImage.wm[objectKey] = waterMeterData.wm[objectKey];
      });
      vm.waterMeterData.wm = waterMeterData.wm;

      Object.keys(waterMeterData.pn).map(function (objectKey, index) {
        vm.waterMeterImage.pn[objectKey] = waterMeterData.pn[objectKey];
      });
      vm.waterMeterData.pn = waterMeterData.pn;

      vm.waterMeterImage.active = vm.waterMeterData.active =
        waterMeterData.active;
      vm.lastUpdate = waterMeterData.lastUpdate;
      vm.updateBy = waterMeterData.updateBy;
      vm.baseVersion = waterMeterData.version;
    },
    reloadFromServer() {
      let vm = this;
      return refreshPatients().then(function () {
        vm.loadWaterMeterData();
        vm.$nextTick(function () {
          vm.$refs.wmtable.renderContVol();
          vm.$refs.wmtable.renderBolusVol();
          vm.$refs.wmtable.renderFeed();
        });
      });
    },
    save() {
      let vm = this;
      let currentUser = getCurrentUserId();
      if (isReadOnlyUser()) {
        alert("您的帳號無儲存/修改權限!");
        return;
      }
      let waterMeterData = vm.waterMeterData;
      waterMeterData.wm.continuousVolume = vm.temp.continuousVolume;
      waterMeterData.wm.bolusVolume = vm.temp.bolusVolume;
      waterMeterData.wm.feedVolume = vm.temp.feedVolume;

      let saved = {
        date: waterMeterData.date,
        bw: waterMeterData.bw,
        bw_measure: waterMeterData.bw_measure,
        note: waterMeterData.note,
        active: waterMeterData.active,
        wm: waterMeterData.wm,
        pn: waterMeterData.pn,
        lastUpdate: util.getNow(),
        updateBy: currentUser,
      };

      let pkey = this.$route.params.pkey;
      let dkey = this.$route.params.dkey;
      let persist = function (baseVersion) {
        return updateWaterMeterData(pkey, dkey, saved, baseVersion);
      };

      persist(vm.baseVersion)
        .catch(function (error) {
          if (!isVersionConflict(error)) {
            throw error;
          }
          return confirmDialog("此筆已被他人修改，是否覆蓋？").then(function (overwrite) {
            if (overwrite) {
              return persist(null);
            }
            return vm.reloadFromServer().then(function () {
              return null;
            });
          });
        })
        .then(function (result) {
          if (!result) {
            return;
          }
          vm.baseVersion = result.version;
          vm.waterMeterImage.date = saved.date;
          vm.waterMeterImage.bw = saved.bw;
          vm.waterMeterImage.bw_measure = saved.bw_measure;
          vm.waterMeterImage.note = saved.note;
          vm.waterMeterImage.active = saved.active;
          Object.keys(saved.wm).forEach(function (key) {
            vm.waterMeterImage.wm[key] = saved.wm[key];
          });
          Object.keys(saved.pn).forEach(function (key) {
            vm.waterMeterImage.pn[key] = saved.pn[key];
          });
          vm.lastUpdate = saved.lastUpdate;
          vm.updateBy = saved.updateBy;
        })
        .catch(function (error) {
          alert("儲存失敗：" + (error.message || "，請重試或聯繫維護者"));
        });
    },
    discardChange() {
      let vm = this;
      vm.waterMeterData.date = vm.waterMeterImage.date;
      vm.waterMeterData.bw = vm.waterMeterImage.bw;
      vm.waterMeterData.bw_measure = vm.waterMeterImage.bw_measure;
      vm.waterMeterData.note = vm.waterMeterImage.note;
      Object.keys(vm.waterMeterImage.wm).map(function (objectKey, index) {
        vm.waterMeterData.wm[objectKey] = vm.waterMeterImage.wm[objectKey];
      });
      Object.keys(vm.waterMeterImage.pn).map(function (objectKey, index) {
        vm.waterMeterData.pn[objectKey] = vm.waterMeterImage.pn[objectKey];
      });
      vm.$refs.wmtable.renderContVol();
      vm.$refs.wmtable.renderBolusVol();
      vm.$refs.wmtable.renderFeed();
      vm.waterMeterData.active = vm.waterMeterImage.active;
    },
    copyData() {
      let vm = this;
      let currentUser = getCurrentUserId();
      if (isReadOnlyUser()) {
        alert("您的帳號無儲存/修改權限!");
        return;
      }

      let newInstance = JSON.parse(JSON.stringify(vm.waterMeterData));
      newInstance.updateBy = currentUser;
      newInstance.date = util.getToday();
      newInstance.lastUpdate = util.getNow();
      newInstance.wm.bolusVolume = vm.bolusWithRoutes(newInstance.wm.bolusVolume);
      addWaterMeterData(vm.$route.params.pkey, newInstance).then(newID => {
        vm.$router.replace(
          "/watermeter/pkey/" + vm.$route.params.pkey + "/dkey/" + newID.key
        );
      });
    },
    bolusWithRoutes(bolusVolume) {
      let rows;
      try {
        rows = JSON.parse(bolusVolume || "[]");
      } catch (error) {
        return bolusVolume;
      }
      if (!Array.isArray(rows) || !rows.length) {
        return bolusVolume;
      }
      return JSON.stringify(fillBolusRoutes(rows));
    },
    returnPatient() {
      window.location.href = "#/watermeter/pkey/" + this.$route.params.pkey;
    },
    getToday() {
      return util.getToday();
    },
  },
  computed: {
    currentPatient() {
      return this.$store.getters.currentPatient || {};
    },
  },
  watch: {
    $route() {
      this.loadWaterMeterData();
    },
    "waterMeterData.bw"() {
      this.waterMeterData.pn.bw = this.waterMeterData.bw;
      this.waterMeterData.wm.bw = this.waterMeterData.bw;
    },
  },
  mounted() {
    var vm = this;
    vm.loadWaterMeterData();
  },
};
</script>

<style scoped lang="scss">
.container {
  max-width: none;
}
#active-btn {
  width: 90px;
}
.flex {
  display: flex;
  flex-direction: column;
}
.flex-non-grow {
  flex: 0 0;
}
.flex-grow {
  flex: 1 0;
}
.last-update {
  padding-left: 30px;
}
#controller {
  display: flex;
  padding-left: 20px;
  padding-right: 20px;
  max-height: 28px;
  & #dateinput {
    max-width: 200px;
  }
  & #bwinput {
    max-width: 160px;
  }
  & #noteinput {
    max-width: 200px;
    margin-right: 32px;
  }
  & > div {
    margin-left: 10px;
    margin-right: 10px;
  }
}
input[type="date"]::-webkit-clear-button,
input[type="date"]::-webkit-inner-spin-button,
input[type="date"]::-webkit-outer-spin-button {
  display: none;
}
input[type="date"],
input[type="number"] {
  padding-right: 0px;
}
input.form-control {
  border-top-right-radius: 3px !important;
  border-bottom-right-radius: 3px !important;
}
.input-ok {
  background-color: var(--m-sage-pale);
}
.input-ok:focus {
  border-color: var(--m-sage);
  box-shadow: inset 0 1px 1px rgba(0, 0, 0, 0.075),
    0 0 8px rgba(46, 90, 24, 0.6);
  outline: 0 none;
}

.input-warn {
  background-color: rgb(255, 255, 220);
}
.input-warn:focus {
  border-color: rgb(200, 200, 160);
  box-shadow: inset 0 1px 1px rgba(0, 0, 0, 0.075),
    0 0 8px rgba(255, 255, 0, 0.6);
  outline: 0 none;
}
.input-error {
  background-color: rgb(255, 230, 230);
  color: rgb(200, 0, 0);
}
.input-error:focus {
  border-color: pink;
  box-shadow: inset 0 1px 1px rgba(0, 0, 0, 0.075), 0 0 8px rgba(255, 0, 0, 0.6);
  outline: 0 none;
}

/* Tooltip text */
.tooltip-container .tooltiptext,
.tooltip-container .tooltiptext-notshow {
  visibility: hidden;
  background-color: var(--m-sage-deep);
  color: #fff;
  text-align: left;
  padding-left: 3px;
  padding-right: 3px;
  padding-top: 0px;
  padding-bottom: 0px;
  border-radius: 6px !important;
  font-size: 0.8em;
  white-space: nowrap;
  /* Position the tooltip text */
  position: absolute;
  z-index: 1000;
  bottom: 95%;
  left: 50%;
  margin-left: -60px !important;
  /* Fade in tooltip */
  opacity: 0;
  transition: opacity 0.3s;

  pointer-events: none;
  &.warn {
    background-color: rgb(131, 80, 80) !important;
    left: 40%;
    bottom: -45% !important;
    font-size: 0.6em;
  }
}
.snap-button {
  background-color: var(--m-blue-ink) !important;
  pointer-events: all !important;
  color: #fff !important;
  bottom: 100% !important;
}
.no-arrow {
  bottom: -75% !important;
  background-color: var(--m-ink) !important;
  color: #fff !important;
}
.showtooltip {
  background-color: rgb(187, 28, 28) !important;
}
.tooltip-container
  :not(.snap-button):not(.no-arrow).tooltiptext.showtooltip::after,
.tooltip-container
  :not(.snap-button):not(.no-arrow).tooltiptext-notshow.showtooltip::after {
  border-color: rgb(187, 28, 28) transparent transparent transparent !important;
}
/* Tooltip arrow */
.tooltip-container :not(.snap-button):not(.no-arrow).tooltiptext::after,
.tooltip-container
  :not(.snap-button):not(.no-arrow).tooltiptext-notshow::after {
  content: "";
  position: absolute;
  top: 100%;
  left: 50%;
  margin-left: -5px;
  border-width: 5px;
  border-style: solid;
  border-color: var(--m-sage-deep) transparent transparent transparent;
}

/* Show the tooltip text when you mouse over the tooltip container */
.tooltip-container:hover .tooltiptext,
input:focus ~ .tooltiptext,
.showtooltip.tooltiptext,
.showtooltip.tooltiptext-notshow {
  visibility: visible;
  opacity: 1;
}

.disable {
  color: lightgray;
  cursor: not-allowed;
}
</style>
