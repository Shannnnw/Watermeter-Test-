<template>
  <div class="archived-view p-3">
    <div class="d-flex align-items-center justify-content-between mb-2">
      <h5 class="mb-0">
        <span :class="{ 'study-id': patient.deidentified }">{{ title }}</span>
        <span class="text-muted text-sm"> 唯讀瀏覽</span>
      </h5>
      <router-link to="/watermeter/archived" class="text-xs">← 回過去病人清單</router-link>
    </div>

    <div v-if="error" class="alert alert-danger">{{ error }}</div>
    <div v-else-if="loading" class="text-muted">載入中…</div>

    <template v-else>
      <div class="meta text-xs text-muted mb-3" v-if="!patient.deidentified">
        病歷號 {{ patient.hisid || '—' }}．床號 {{ patient.bedno || '—' }}．{{ genderText }}．
        生日 {{ patient.birthdate || '—' }}．GA {{ gaText }}．封存於 {{ patient.deleteDate || '—' }}
        <span class="ms-2">研究代號 {{ patient.studyId }}</span>
      </div>
      <div class="meta text-xs text-muted mb-3" v-else>
        病房 {{ patient.bedno || '—' }}．{{ genderText }}．GA {{ gaText }}．封存於
        {{ patient.deleteYear || '—' }} 年
        <span class="deid-tag ms-2">遮罩姓名、病歷號、生日、精確日期，伺服器會生成每位病人&每筆水表的唯一代號</span>
      </div>

      <div v-if="!records.length" class="text-muted">這位病人沒有水表紀錄。</div>

      <template v-else>
        <div class="input-group input-group-sm mb-3 date-picker">
          <span class="input-group-text">日期</span>
          <select class="form-select" v-model="selectedDkey">
            <option v-for="record in records" :key="record.dkey" :value="record.dkey">
              {{ recordLabel(record) }}（BW {{ record.bw || '—' }} g）
            </option>
          </select>
          <button type="button" class="btn btn-outline-secondary"
            :disabled="selectedIndex <= 0" @click="step(-1)">往新</button>
          <button type="button" class="btn btn-outline-secondary"
            :disabled="selectedIndex >= records.length - 1" @click="step(1)">往舊</button>
        </div>

        <div class="text-xs text-muted mb-3">
          第 {{ selectedIndex + 1 }} / {{ records.length }} 筆．
          <template v-if="patient.deidentified">
            {{ current.cga ? 'cGA ' + current.cga + '．' : '' }}{{ current.year }} 年
          </template>
          <template v-else>
            最後更新 {{ current.lastUpdate || '—' }}（{{ current.updateBy || '—' }}）
          </template>
        </div>

        <h6 class="section-title">水表</h6>
        <table class="table table-sm table-bordered summary-table">
          <thead>
            <tr>
              <th>總量 <span class="unit">(ml)</span></th>
              <th>每日 <span class="unit">(ml/kg/D)</span></th>
              <th>GIR <span class="unit">(mg/kg/min)</span></th>
              <th>Na <span class="unit">(mEq/kg/D)</span></th>
              <th>體重 <span class="unit">(g)</span></th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>{{ show(wm.wm_summary_volume) }}</td>
              <td>{{ show(wm.wm_summary_daily) }}</td>
              <td>{{ show(wm.wm_summary_gir) }}</td>
              <td>{{ show(wm.wm_summary_na) }}</td>
              <td>{{ show(current.bw) }}</td>
            </tr>
          </tbody>
        </table>

        <div v-if="continuous.length" class="mb-3">
          <div class="sub-title">Continuous Infusion</div>
          <table class="table table-sm table-bordered">
            <thead>
              <tr>
                <th>項目</th>
                <th>ml/hr</th>
                <th>ml/day</th>
                <th>Dex <span class="unit">(%)</span></th>
                <th>Na <span class="unit">(mEq/L)</span></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(row, index) in continuous" :key="index">
                <td>{{ row.item }}</td>
                <td>{{ show(row.perHour) }}</td>
                <td>{{ show(row.perDay) }}</td>
                <td>{{ show(row.dex) }}</td>
                <td>{{ show(row.na) }}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div v-if="bolus.length" class="mb-3">
          <div class="sub-title">Bolus Infusion</div>
          <table class="table table-sm table-bordered">
            <thead>
              <tr>
                <th>項目</th>
                <th>Route</th>
                <th>總量 <span class="unit">(ml/day)</span></th>
                <th>Na <span class="unit">(mEq/L)</span></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(row, index) in bolus" :key="index">
                <td>{{ row.item }}</td>
                <td>{{ bolusRoute(row) }}</td>
                <td>{{ show(row.perDay) }}</td>
                <td>{{ show(row.na) }}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div v-if="hasFeeding || hasLipid" class="row mb-3">
          <div class="col-md-6" v-if="hasFeeding">
            <div class="sub-title">Feeding</div>
            <table class="table table-sm table-bordered">
              <tbody>
                <tr><th>奶品</th><td>{{ show(wm.feed_type) }}</td></tr>
                <tr><th>單次 <span class="unit">(ml)</span></th><td>{{ show(wm.feed_amount) }}</td></tr>
                <tr><th>頻次</th><td>{{ show(wm.feed_freq) }}</td></tr>
                <tr><th>總量 <span class="unit">(ml)</span></th><td>{{ show(wm.feed_total) }}</td></tr>
              </tbody>
            </table>
          </div>
          <div class="col-md-6" v-if="hasLipid">
            <div class="sub-title">Lipid</div>
            <table class="table table-sm table-bordered">
              <tbody>
                <tr><th>g/kg/day</th><td>{{ show(wm.lipid_perKg) }}</td></tr>
                <tr><th>ml/hr</th><td>{{ show(wm.lipid_perHour) }}</td></tr>
                <tr><th>ml/day</th><td>{{ show(wm.lipid_perDay) }}</td></tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- ===== PN ===== -->
        <h6 class="section-title">PN</h6>
        <table class="table table-sm table-bordered summary-table">
          <thead>
            <tr>
              <th>配方</th>
              <th>總體積 <span class="unit">(ml)</span></th>
              <th>Priming <span class="unit">(ml)</span></th>
              <th>Rate <span class="unit">(ml/hr)</span></th>
              <th>GIR <span class="unit">(mg/kg/min)</span></th>
              <th>Osm <span class="unit">(mOsm/L)</span></th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>P-{{ show(pn.p_type) }}</td>
              <td>{{ show(pn.pn_prescribe) }}</td>
              <td>{{ show(pn.pn_priming) }}</td>
              <td>{{ show(pn.pn_summary_rate) }}</td>
              <td>{{ show(pn.pn_summary_gir) }}</td>
              <td :class="{ 'text-danger fw-bold': Number(pn.pn_summary_osm) >= 900 }">
                {{ show(pn.pn_summary_osm) }}
              </td>
            </tr>
          </tbody>
        </table>

        <div v-if="Number(pn.pn_summary_osm) >= 900" class="text-xs text-danger mb-2">
          滲透壓 ≥ 900 mOsm/L，當時需由 central line 給予。
        </div>

        <table v-if="pnItems.length" class="table table-sm table-bordered">
          <thead>
            <tr>
              <th>品項</th>
              <th>濃度</th>
              <th>每公斤</th>
              <th>開立量</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in pnItems" :key="item.key">
              <td>{{ item.label }}</td>
              <td>{{ item.conc }}</td>
              <td>{{ item.perKg }}</td>
              <td class="fw-bold">{{ item.amount }}</td>
            </tr>
          </tbody>
        </table>
        <div v-else class="text-muted text-xs">這筆紀錄沒有開立任何 PN 品項。</div>

        <div v-if="current.note" class="mt-3">
          <div class="sub-title">備註</div>
          <div class="note">{{ current.note }}</div>
        </div>
      </template>
    </template>
  </div>
</template>

<script>
import { getPatientSnapshot } from "@/services/watermeterService";
import orders from "@shared/order";
import { bolusRoute } from "@shared/nutrition";

function parseRows(value) {
  if (Array.isArray(value)) {
    return value;
  }
  if (typeof value !== "string" || !value.trim()) {
    return [];
  }
  try {
    let parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    return [];
  }
}

function hasValue(value) {
  return value !== undefined && value !== null && String(value).trim() !== "";
}

export default {
  name: "archivedPatientView",
  data() {
    return {
      patient: {},
      records: [],
      selectedDkey: "",
      loading: false,
      error: ""
    };
  },
  computed: {
    title() {
      if (this.patient.deidentified) {
        return this.patient.studyId || '（去識別化）';
      }
      return this.patient.name || '(未命名)';
    },
    genderText() {
      if (this.patient.gender === "male") return "男";
      if (this.patient.gender === "female") return "女";
      return "—";
    },
    gaText() {
      if (!hasValue(this.patient.ga_week)) return "—";
      return this.patient.ga_week + "+" + (this.patient.ga_day || 0);
    },
    selectedIndex() {
      return this.records.findIndex(record => record.dkey === this.selectedDkey);
    },
    current() {
      return this.records[this.selectedIndex] || {};
    },
    wm() {
      return this.current.wm || {};
    },
    pn() {
      return this.current.pn || {};
    },
    continuous() {
      return parseRows(this.wm.continuousVolume).filter(row => hasValue(row.item));
    },
    bolus() {
      return parseRows(this.wm.bolusVolume).filter(row => hasValue(row.item));
    },
    hasFeeding() {
      return ["feed_type", "feed_amount", "feed_freq", "feed_total"].some(key =>
        hasValue(this.wm[key])
      );
    },
    hasLipid() {
      return ["lipid_perKg", "lipid_perHour", "lipid_perDay"].some(key =>
        hasValue(this.wm[key])
      );
    },
    pnItems() {
      let pn = this.pn;
      return orders.PN_ITEMS.filter(item => hasValue(pn[item.amountField])).map(function(item) {
        let perKgField = item.key === "heparin" ? "heparin_perML" : item.key + "_perKg";
        return {
          key: item.key,
          label: item.label,
          conc: item.concField && hasValue(pn[item.concField])
            ? pn[item.concField] + " " + item.concUnit
            : "—",
          perKg: hasValue(pn[perKgField]) ? String(pn[perKgField]) : "—",
          amount: pn[item.amountField] + " " + item.unit
        };
      });
    }
  },
  watch: {
    "$route.params.pkey": function() {
      this.load();
    }
  },
  created() {
    this.load();
  },
  methods: {
    show(value) {
      return hasValue(value) ? value : "—";
    },
    bolusRoute(row) {
      return bolusRoute(row);
    },
    recordLabel(record) {
      if (!record.deidentified) {
        return record.date;
      }
      if (hasValue(record.dayOfLife)) {
        return "日齡第 " + record.dayOfLife + " 天";
      }
      return hasValue(record.dayIndex) ? "第 " + record.dayIndex + " 天" : "—";
    },
    step(direction) {
      let next = this.selectedIndex + direction;
      if (next >= 0 && next < this.records.length) {
        this.selectedDkey = this.records[next].dkey;
      }
    },
    load() {
      let vm = this;
      let pkey = vm.$route.params.pkey;
      vm.loading = true;
      vm.error = "";
      getPatientSnapshot(pkey)
        .then(function(snapshot) {
          let patient = snapshot.val() || {};
          vm.patient = patient;

          let data = patient.watermeterData || {};
          vm.records = Object.keys(data)
            .map(dkey => Object.assign({ dkey: dkey }, data[dkey]))
            .sort(function(a, b) {
              if (a.deidentified || b.deidentified) {
                return (b.dayIndex || 0) - (a.dayIndex || 0);
              }
              if (a.date === b.date) {
                return new Date(b.lastUpdate) - new Date(a.lastUpdate);
              }
              return new Date(b.date) - new Date(a.date);
            });
          let wanted = vm.$route.query.dkey;
          vm.selectedDkey = wanted && vm.records.some(record => record.dkey === wanted)
            ? wanted
            : (vm.records.length ? vm.records[0].dkey : "");
        })
        .catch(function(error) {
          vm.error = error.status === 404 ? "查無此病人" : error.message || "無法載入病人資料";
        })
        .finally(function() {
          vm.loading = false;
        });
    }
  }
};
</script>

<style scoped>
.archived-view {
  height: 100%;
  overflow-y: auto;
}
.date-picker {
  max-width: 480px;
}
.section-title {
  border-bottom: 2px solid var(--m-blue-deep);
  padding-bottom: 2px;
  margin-top: 18px;
}
.sub-title {
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--m-blue-ink);
  background-color: var(--m-blue-pale);
  padding: 2px 6px;
  border-radius: 3px 3px 0 0;
}
.summary-table td {
  font-size: 1.05rem;
}
table th {
  font-weight: 600;
  white-space: nowrap;
}
.unit {
  font-size: 0.7rem;
  font-weight: 400;
  color: var(--m-ink-soft);
}
.note {
  white-space: pre-wrap;
  border: 1px solid var(--m-border);
  border-radius: 0 0 3px 3px;
  padding: 6px;
  font-size: 0.85rem;
}
.text-xs {
  font-size: 0.75rem;
}
.text-sm {
  font-size: 0.85rem;
}
.study-id {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  letter-spacing: 0.02em;
}
.deid-tag {
  background-color: var(--m-surface);
  border: 1px solid var(--m-border);
  border-radius: 3px;
  padding: 0 4px;
}
</style>
