<template>
  <div class="m-card results-card">
    <div class="results-head">
      <div class="card-title">[結果]</div>
      <div class="results-count">
        n=<strong>{{ cohort.patients }}</strong> 人，<strong>{{ cohort.records }}</strong> 筆
      </div>
      <label class="sort-pick">
        <select class="form-select form-select-sm" :value="result.sort" @change="$emit('sort', $event.target.value)">
          <option v-for="sort in result.sorts" :key="sort.key" :value="sort.key">{{ sort.label }}</option>
        </select>
      </label>
      <button
        type="button"
        class="btn btn-export"
        :disabled="exporting || !cohort.records"
        :title="'匯出全部 ' + cohort.records + ' 筆，依目前排序'"
        @click="$emit('export')"
      >
        <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
          <path fill="currentColor" d="M7.25 1.5h1.5v7.19l2.47-2.47 1.06 1.06L8 11.56 3.72 7.28l1.06-1.06 2.47 2.47V1.5zM2.5 12.5H4V14h8v-1.5h1.5v3h-11v-3z" />
        </svg>
        {{ exporting ? '匯出中…' : '匯出 CSV' }}
      </button>
    </div>

    <div v-if="error" class="alert alert-danger py-1 px-2 text-xs mb-2">{{ error }}</div>

    <div class="results-scroll" :class="{ 'is-loading': loading }">
      <table v-if="groups.length" class="table table-sm align-middle results-table">
        <thead>
          <tr>
            <th
              v-for="column in columns"
              :key="column.key"
              :class="{ num: column.numeric, hit: column.hit }"
            >
              {{ column.title }} <span v-if="column.unit" class="unit">{{ column.unit }}</span>
            </th>
            <th v-if="hasDrugs" class="fill" :class="{ hit: drugHit }">bolus／continuous 品項</th>
            <th></th>
          </tr>
        </thead>
        <tbody v-for="group in groups" :key="group.pkey + ':' + group.rows[0].index">
          <tr class="pt-head">
            <td :colspan="columns.length + (hasDrugs ? 2 : 1)">
              <div class="pt-line">
                <span class="study-id">{{ group.studyId }}</span>
                <span v-if="group.showsHisid" class="pt-his">
                  病歷號 <span class="hisid">{{ group.hisid || '未填' }}</span>
                </span>
                <span v-else class="mask">[北榮病歷號：（限管理員帳號）]</span>
                <span class="pt-meta">
                  <template v-for="(item, index) in group.meta" :key="item.key">
                    <template v-if="index">、</template>{{ item.prefix }}<mark
                      v-if="item.hit" class="hit-mark"
                    >{{ item.text }}</mark><template v-else>{{ item.text }}</template>
                  </template>
                </span>
                <span class="pt-count" :class="{ cut: group.cut }">{{ group.countText }}</span>
                <router-link class="row-open ms-auto" :to="viewLink(group.pkey)" target="_blank" rel="noopener">
                  查看 ›
                </router-link>
              </div>
            </td>
          </tr>
          <tr v-for="row in group.rows" :key="row.dkey">
            <td
              v-for="column in columns"
              :key="column.key"
              :class="{ num: column.numeric, hit: column.hit }"
            >{{ cell(column, row) }}</td>
            <td v-if="hasDrugs" class="drugs" :class="{ hit: drugHit }" :title="drugTitle(row)">
              <template v-if="row.drugs.length">
                <template v-for="(drug, index) in row.drugs" :key="drug.key + '|' + drug.label">
                  <template v-if="index">、</template><mark
                    v-if="hitDrugs.has(drug.key)" class="hit-mark"
                  >{{ drug.label }}</mark><span v-else :class="{ faint: !drug.key }">{{ drug.label }}</span>
                </template>
              </template>
              <span v-else class="faint">—</span>
            </td>
            <td class="text-end">
              <router-link class="row-open" :to="viewLink(row.pkey, row.dkey)" target="_blank" rel="noopener">
                查看 ›
              </router-link>
            </td>
          </tr>
        </tbody>
      </table>
      <div v-else-if="!loading" class="empty text-muted">無</div>
    </div>

    <div class="results-foot">
      <label class="per-page">
        每頁
        <select class="form-select form-select-sm" :value="result.limit" @change="$emit('limit', Number($event.target.value))">
          <option v-for="size in pageSizes" :key="size" :value="size">{{ size }}</option>
        </select>
        筆
      </label>
      <span class="range">{{ rangeText }}</span>
      <div class="pager">
        <template v-if="pages > 1">
          <button type="button" :disabled="page <= 1" aria-label="上一頁" @click="go(page - 1)">‹</button>
          <template v-for="(item, index) in pageItems" :key="index">
            <span v-if="item === 'gap'" class="gap">…</span>
            <button v-else type="button" :class="{ on: item === page }" @click="go(item)">{{ item }}</button>
          </template>
          <button type="button" :disabled="page >= pages" aria-label="下一頁" @click="go(page + 1)">›</button>
        </template>
      </div>
      <span class="legend"><span class="swatch"></span>＝篩選</span>
    </div>
  </div>
</template>

<script>
import { displayValue, formatWeeks, optionLabel } from "@shared/searchExport";

const BASE_COLUMNS = ["day_of_life", "cga_week", "bw_g", "kcal_total", "pro_total", "gir", "osm"];
const SHORT_TITLES = { cga_week: "cGA", bw_g: "計算體重" };
const GA_FIELDS = ["ga_group", "ga_week_birth", "preterm"];
const BW_FIELDS = ["bw_group", "bw_source"];
const HEADER_FIELDS = new Set(GA_FIELDS.concat(["gender", "bw_group"]));

export default {
  name: "searchResults",
  props: {
    fields: { type: Array, default: () => [] },
    result: { type: Object, required: true },
    appliedFilters: { type: Array, default: () => [] },
    loading: { type: Boolean, default: false },
    error: { type: String, default: "" },
    exporting: { type: Boolean, default: false }
  },
  emits: ["sort", "limit", "page", "export"],
  data() {
    return {
      pageSizes: [10, 25, 50, 100]
    };
  },
  computed: {
    fieldMap() {
      return new Map(this.fields.map(field => [field.key, field]));
    },
    applied() {
      return new Set(this.appliedFilters.map(filter => filter.field));
    },
    cohort() {
      return this.result.cohort || { records: 0, patients: 0 };
    },
    columns() {
      const keys = BASE_COLUMNS.slice();
      for (const field of this.fields) {
        if (field.source === "fact" && this.applied.has(field.key) && !keys.includes(field.key)) {
          keys.push(field.key);
        }
      }
      return keys.map(key => {
        const field = this.fieldMap.get(key) || null;
        return {
          key: key,
          field: field,
          title: SHORT_TITLES[key] || (field ? field.label : key),
          unit: key === "cga_week" || !field ? "" : field.unit,
          numeric: !field || field.kind === "numeric",
          hit: this.applied.has(key)
        };
      });
    },
    drugField() {
      return this.fields.find(field => field.kind === "multi") || null;
    },
    hasDrugs() {
      return Boolean(this.drugField);
    },
    drugHit() {
      return Boolean(this.drugField) && this.applied.has(this.drugField.key);
    },
    hitDrugs() {
      const filter = this.drugField && this.appliedFilters.find(one => one.field === this.drugField.key);
      return new Set(filter ? filter.values : []);
    },
    groups() {
      const groups = [];
      for (const row of this.result.rows || []) {
        let group = groups[groups.length - 1];
        if (!group || group.pkey !== row.pkey) {
          group = { pkey: row.pkey, studyId: row.studyId, showsHisid: "hisid" in row, hisid: row.hisid, rows: [] };
          groups.push(group);
        }
        group.rows.push(row);
      }
      for (const group of groups) {
        const first = group.rows[0];
        const last = group.rows[group.rows.length - 1];
        const before = first.index > 1;
        const after = last.index < last.matched;
        group.cut = before || after;
        group.countText = group.cut
          ? "共 " + last.matched + " 筆，本頁 " + group.rows.length + " 筆，" +
            [before ? "接上頁" : "", after ? "續下頁" : ""].filter(Boolean).join("、")
          : last.matched + " 筆";
        group.meta = this.patientMeta(first);
      }
      return groups;
    },
    pages() {
      return Math.max(1, Math.ceil(this.cohort.records / this.result.limit));
    },
    page() {
      return Math.floor(this.result.offset / this.result.limit) + 1;
    },
    pageItems() {
      const total = this.pages;
      const current = this.page;
      if (total <= 7) {
        return Array.from({ length: total }, (value, index) => index + 1);
      }
      let start = Math.max(2, current - 1);
      let end = Math.min(total - 1, current + 1);
      if (current <= 4) {
        start = 2;
        end = 5;
      }
      if (current >= total - 3) {
        start = total - 4;
        end = total - 1;
      }
      const items = [1];
      if (start > 2) {
        items.push("gap");
      }
      for (let n = start; n <= end; n += 1) {
        items.push(n);
      }
      if (end < total - 1) {
        items.push("gap");
      }
      items.push(total);
      return items;
    },
    rangeText() {
      const rows = (this.result.rows || []).length;
      if (!this.cohort.records || !rows) {
        return "共 " + this.cohort.records + " 筆";
      }
      return "" + (this.result.offset + 1) + "–" + (this.result.offset + rows) + " / " +
        this.cohort.records + " 筆";
    }
  },
  methods: {
    cell(column, row) {
      const text = displayValue(column.field, row.values[column.key]);
      return text === "" ? "—" : text;
    },
    patientMeta(row) {
      const values = row.values || {};
      const items = [];
      if (row.yearFrom !== null && row.yearFrom !== undefined) {
        items.push({
          key: "year", prefix: "", hit: false,
          text: (row.yearFrom === row.yearTo ? row.yearFrom : row.yearFrom + "–" + row.yearTo) + " 年"
        });
      }
      items.push({
        key: "ga", prefix: "出生GA ", text: formatWeeks(values.ga_week_birth) || "—",
        hit: GA_FIELDS.some(key => this.applied.has(key))
      });
      items.push({
        key: "gender",
        prefix: values.gender ? "" : "性別 ",
        text: optionLabel(this.fieldMap.get("gender"), values.gender) || "unknown",
        hit: this.applied.has("gender")
      });
      items.push({
        key: "bw", prefix: "出生體重 ",
        text: optionLabel(this.fieldMap.get("bw_group"), values.bw_group) || "unknown",
        hit: BW_FIELDS.some(key => this.applied.has(key))
      });
      for (const field of this.fields) {
        if (field.source !== "patient" || HEADER_FIELDS.has(field.key) || !this.applied.has(field.key)) {
          continue;
        }
        const text = displayValue(field, values[field.key]);
        items.push({
          key: field.key,
          prefix: field.label + " ",
          text: (text || "—") + (text && field.kind === "numeric" && field.unit ? " " + field.unit : ""),
          hit: true
        });
      }
      return items;
    },
    drugTitle(row) {
      return row.drugs.map(drug => drug.label).join("、");
    },
    viewLink(pkey, dkey) {
      return {
        name: "ArchivedPatientView",
        params: { pkey: pkey },
        query: dkey ? { dkey: dkey } : {}
      };
    },
    go(page) {
      this.$emit("page", (page - 1) * this.result.limit);
    }
  }
};
</script>

<style scoped>
.m-card {
  background: var(--m-surface);
  border: 1px solid var(--m-border-soft);
  border-radius: 4px;
  padding: 10px 14px;
}
.results-card {
  padding-bottom: 6px;
}
.results-head {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 6px;
  flex-wrap: wrap;
}
.card-title {
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--m-mauve-ink);
  white-space: nowrap;
}
.results-count {
  font-size: 0.85rem;
}
.results-count strong {
  font-weight: 600;
  color: var(--m-mauve-ink);
  font-variant-numeric: tabular-nums;
}
.sort-pick {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.75rem;
  color: var(--m-ink-soft);
  margin-left: auto;
}
.sort-pick select {
  width: auto;
  font-size: 0.75rem;
}
.btn-export {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: auto;
  font-size: 0.78rem;
  font-weight: 600;
  padding: 4px 12px;
  border: 1px solid var(--m-mauve-deep);
  border-radius: 5px;
  color: var(--m-mauve-ink);
  background: #fff;
}
.btn-export:hover {
  background: var(--m-mauve-pale);
  color: var(--m-mauve-ink);
}
.results-scroll {
  transition: opacity 0.15s;
}
.results-scroll.is-loading {
  opacity: 0.5;
}
.empty {
  padding: 24px 4px;
  font-size: 0.85rem;
}
.results-table {
  font-size: 0.8rem;
  margin: 0;
  --bs-table-bg: transparent;
}
.results-table > :not(caption) > * > * {
  padding-left: 10px;
  padding-right: 10px;
}
.results-table thead th {
  position: sticky;
  top: 0;
  z-index: 2;
  background: var(--m-surface);
  font-weight: 600;
  white-space: nowrap;
  color: var(--m-ink-soft);
  font-size: 0.74rem;
  border-bottom: 1px solid var(--m-border);
  padding-top: 5px;
  padding-bottom: 4px;
}
.results-table td {
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
  color: var(--m-ink);
}
.results-table .num {
  text-align: right;
}
.results-table th.hit {
  background: var(--m-mauve-pale);
  color: var(--m-ink);
}
.results-table td.hit {
  background: rgba(194, 184, 204, 0.24);
}
.results-table th.fill,
.results-table td.drugs {
  width: 100%;
}
.results-table td.drugs {
  max-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}
.results-table tbody tr:not(.pt-head) td:first-child {
  padding-left: 22px;
}
.pt-head td {
  background: var(--m-panel);
  border-top: 1px solid var(--m-border);
  border-bottom: 1px solid var(--m-border-soft);
  padding: 5px 10px;
}
.pt-line {
  display: flex;
  align-items: baseline;
  gap: 12px;
  white-space: nowrap;
}
.study-id {
  font-weight: 600;
  font-size: 0.88rem;
  letter-spacing: 0.03em;
  color: var(--m-ink);
}
.pt-his {
  font-size: 0.8rem;
  color: var(--m-ink);
}
.hisid {
  color: var(--m-ink);
  font-size: 0.8rem;
  font-weight: 600;
  letter-spacing: 0.03em;
}
.mask {
  font-size: 0.8rem;
  color: var(--m-ink-soft);
  white-space: nowrap;
}
.pt-meta {
  font-size: 0.8rem;
  color: var(--m-ink);
}
.pt-count {
  font-size: 0.8rem;
  color: var(--m-mauve-ink);
}
.pt-count.cut {
  color: var(--m-mauve-ink);
  font-weight: 600;
}
mark.hit-mark {
  background: var(--m-mauve-soft);
  color: var(--m-ink);
  padding: 0 3px;
  border-radius: 2px;
}
.faint {
  color: var(--m-ink-faint);
}
.row-open {
  font-size: 0.72rem;
  color: var(--m-mauve-ink);
  text-decoration: none;
  white-space: nowrap;
}
.row-open:hover {
  text-decoration: underline;
}
.unit {
  font-size: 0.66rem;
  font-weight: 400;
  color: var(--m-ink-soft);
}

.results-foot {
  display: flex;
  align-items: center;
  gap: 14px;
  padding-top: 8px;
  margin-top: 2px;
  border-top: 1px solid var(--m-border-soft);
  font-size: 0.75rem;
  color: var(--m-ink-soft);
}
.per-page {
  display: flex;
  align-items: center;
  gap: 6px;
}
.per-page select {
  width: auto;
  font-size: 0.75rem;
  height: 26px;
  min-height: 0;
  padding: 1px 28px 1px 9px;
}
.range {
  color: var(--m-ink);
  font-variant-numeric: tabular-nums;
}
.pager {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-left: auto;
}
.pager button {
  min-width: 20px;
  height: 20px;
  padding: 0 3px;
  border: 0px solid var(--m-border);
  background: #fafafa;
  color: var(--m-ink);
  font-size: 0.75rem;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
}
.pager button:disabled {
  color: var(--m-ink-faint);
  background: var(--m-surface);
  cursor: default;
}
.pager button.on {
  background: var(--m-blue-pale);
  border-color: 1px solid var(--m-blue-deep);
  color: var(--m-blue-ink);
  font-weight: 600;
}
.pager .gap {
  color: var(--m-ink-faint);
  padding: 0 2px;
}
.legend {
  margin-left: 18px;
  white-space: nowrap;
}
.swatch {
  display: inline-block;
  width: 11px;
  height: 11px;
  margin-right: 5px;
  vertical-align: -1px;
  background: var(--m-mauve-soft);
  border: 1px solid var(--m-mauve-soft);
}
.text-xs {
  font-size: 0.75rem;
}
</style>
