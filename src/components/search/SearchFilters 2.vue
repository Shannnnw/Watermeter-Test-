<template>
  <div class="m-card search-filters">
    <div class="card-head">
      <div class="card-title">[篩選]</div>
      <div v-if="collapsed" class="sum-chips">
        <span v-for="chip in summaryChips" :key="chip.key" class="sum-chip">
          <span class="k">{{ chip.label }}</span>{{ chip.text }}
        </span>
        <span v-if="!summaryChips.length" class="text-mid text-muted">展開以設定篩選</span>
      </div>
      <button
        type="button"
        class="collapse-toggle"
        :aria-expanded="collapsed ? 'false' : 'true'"
        @click="collapsed = !collapsed"
      >
        {{ collapsed ? '展開' : '收合' }}
        <svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true">
          <path
            :d="collapsed ? 'M2 4l4 4 4-4' : 'M2 8l4-4 4 4'"
            fill="none" stroke="currentColor" stroke-width="1.8"
            stroke-linecap="round" stroke-linejoin="round"
          />
        </svg>
      </button>
    </div>

    <template v-if="!collapsed">
      <div class="b-panel">
        <div class="b-col">
          <div class="b-col-title">逐人</div>

          <div
            v-for="field in patientChoiceFields.filter(field => field.key !== 'preterm')"
            :key="field.key"
            class="ff"
            :class="{ on: isSet(field) }"
          >
            <div class="ff-label">{{ field.label }}</div>
            <div v-if="field.kind === 'categorical'" class="cbox">
              <label
                v-for="option in field.options"
                :key="String(option.value)"
                class="cbox-opt"
                :class="{ on: hasValue(field, option.value) }"
              >
                <input
                  type="checkbox"
                  :checked="hasValue(field, option.value)"
                  @change="toggleValue(field, option.value)"
                >
                <span class="t">{{ option.label }}</span>
                <span v-if="option.patients !== undefined" class="cnt">{{ option.patients }} 人</span>
              </label>
            </div>
          </div>
          <div class="nf-list">
            <div
              v-for="field in patientNumericFields"
              :key="field.key"
              class="nf"
              :class="{ on: isSet(field) }"
            >
              <div class="nf-label">
                {{ field.label }}<span v-if="field.unit" class="unit">{{ field.unit }}</span>
              </div>
              <input
                v-model="draft[field.key].min" type="number" step="any" class="form-control"
                :class="{ filled: draft[field.key].min !== '' }" placeholder="下界"
                :title="boundsText(field)" @keyup.enter="apply"
              >
              <span class="dash">–</span>
              <input
                v-model="draft[field.key].max" type="number" step="any" class="form-control"
                :class="{ filled: draft[field.key].max !== '' }" placeholder="上界"
                :title="boundsText(field)" @keyup.enter="apply"
              >
            </div>
          </div>
        </div>

        <div class="b-col">
          <div class="b-col-title">逐日</div>
          <div class="nf-grid">
            <div
              v-for="field in factNumericFields"
              :key="field.key"
              class="nf"
              :class="{ on: isSet(field) }"
            >
              <div class="nf-label">
                {{ field.label }}<span v-if="field.unit" class="unit">{{ field.unit }}</span>
              </div>
              <input
                v-model="draft[field.key].min" type="number" step="any" class="form-control"
                :class="{ filled: draft[field.key].min !== '' }" placeholder="下界"
                :title="boundsText(field)" @keyup.enter="apply"
              >
              <span class="dash">–</span>
              <input
                v-model="draft[field.key].max" type="number" step="any" class="form-control"
                :class="{ filled: draft[field.key].max !== '' }" placeholder="上界"
                :title="boundsText(field)" @keyup.enter="apply"
              >
            </div>
          </div>
          <div
            v-for="field in factCategoricalFields"
            :key="field.key"
            class="ff"
            :class="{ on: isSet(field) }"
          >
            <div class="ff-label">{{ field.label }}</div>
            <div class="cbox">
              <label
                v-for="option in field.options"
                :key="String(option.value)"
                class="cbox-opt"
                :class="{ on: hasValue(field, option.value) }"
              >
                <input
                  type="checkbox"
                  :checked="hasValue(field, option.value)"
                  @change="toggleValue(field, option.value)"
                >
                <span class="t">{{ option.label }}</span>
                <span v-if="option.patients !== undefined" class="cnt">{{ option.patients }} 人</span>
              </label>
            </div>
          </div>
          <div class="bool-row">
            <div
              v-for="field in factBooleanFields"
              :key="field.key"
              class="ff"
              :class="{ on: isSet(field) }"
            >
              <div class="ff-label">{{ field.label }}</div>
              <div class="radio-group">
                <label
                  v-for="choice in booleanChoices(field)"
                  :key="choice.value"
                  class="radio-opt"
                  :class="{ on: draft[field.key].value === choice.value }"
                >
                  <input
                    v-model="draft[field.key].value"
                    type="radio"
                    :name="'bool-' + field.key"
                    :value="choice.value"
                  >
                  <span class="t">{{ choice.label }}</span>
                  <br>
                </label>
              </div>
            </div>
          </div>
        </div>

        <div class="b-col">
          <template v-if="drugField">
            <div class="b-col-title">藥品(Continuous/Bolus)</div>
            <div class="ff drug-scope">
              <div class="ff-label">篩選範圍</div>
              <div class="radio-group">
                <label
                  v-for="scope in drugField.scopes"
                  :key="scope.value"
                  class="radio-opt"
                  :class="{ on: draft[drugField.key].scope === scope.value }"
                >
                  <input
                    v-model="draft[drugField.key].scope"
                    type="radio"
                    name="drug-scope"
                    :value="scope.value"
                  >
                  <span class="t">{{ scope.label }}</span>
                </label>
              </div>
            </div>
            <div v-if="draft[drugField.key].values.length" class="picked">
              已選
              <span v-for="value in draft[drugField.key].values" :key="value" class="fchip">
                {{ labelOf(drugField, value) }}
                <button type="button" class="x" aria-label="移除" @click="toggleValue(drugField, value)">×</button>
              </span>
            </div>
            <input v-model="drugSearch" type="search" class="form-control drug-search" placeholder="輸入搜尋">
            <div class="drug-list">
              <label
                v-for="option in drugOptions"
                :key="String(option.value)"
                class="drug-opt"
                :class="{ on: hasValue(drugField, option.value) }"
              >
                <input v-model="draft[drugField.key].values" type="checkbox" :value="String(option.value)">
                {{ option.label }}
                <span class="cnt">{{ option.patients }} 人</span>
              </label>
              <div v-if="!drugOptions.length" class="text-xs text-muted">沒有┏(.-. ┏ )┓</div>
            </div>
          </template>

          <div class="b-live">
            <table class="live-table" :class="{ 'is-loading': stepsLoading }">
              <thead>
                <tr>
                  <th>篩選項目</th>
                  <th>Remain</th>
                  <th>Excluded</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(step, index) in steps" :key="index">
                  <td>{{ step.label }}</td>
                  <td>{{ count(step.remain) }}</td>
                  <td>{{ count(step.excluded) }}</td>
                </tr>
              </tbody>
            </table>
            <div v-if="stepsError" class="text-xs text-danger mt-1">{{ stepsError }}</div>
          </div>
        </div>
      </div>

      <div class="b-actions">
        <span class="text-mid text-muted">{{ filters.length }}項篩選，請按查詢</span>
        <button type="button" class="btn btn-sm btn-primary" :disabled="errors.length > 0" @click="apply">查詢</button>
        <button type="button" class="btn btn-sm btn-outline-secondary" @click="clear">清除</button>
        <span v-if="errors.length" class="text-xs text-danger">{{ errors[0] }}</span>
      </div>
    </template>
  </div>
</template>

<script>
import { optionLabel, summarizeFilter } from "@shared/searchExport";

export default {
  name: "searchFilters",
  props: {
    fields: { type: Array, default: () => [] },
    steps: { type: Array, default: () => [] },
    stepsLoading: { type: Boolean, default: false },
    stepsError: { type: String, default: "" },
    appliedFilters: { type: Array, default: () => [] }
  },
  emits: ["change", "apply", "clear"],
  data() {
    return {
      draft: {},
      drugSearch: "",
      collapsed: false
    };
  },
  computed: {
    patientChoiceFields() {
      return this.fields.filter(field => field.source === "patient" &&
        (field.kind === "categorical" || field.kind === "boolean"));
    },
    patientNumericFields() {
      return this.fields.filter(field => field.source === "patient" && field.kind === "numeric");
    },
    factNumericFields() {
      return this.fields.filter(field => field.source === "fact" && field.kind === "numeric");
    },
    factCategoricalFields() {
      return this.fields.filter(field => field.source === "fact" && field.kind === "categorical");
    },
    factBooleanFields() {
      return this.fields.filter(field => field.source === "fact" && field.kind === "boolean");
    },
    drugField() {
      return this.fields.find(field => field.kind === "multi") || null;
    },
    drugOptions() {
      const field = this.drugField;
      if (!field || !this.draft[field.key]) {
        return [];
      }
      const needle = this.drugSearch.trim().toLowerCase();
      const picked = new Set(this.draft[field.key].values);
      return field.options.filter(option => {
        const value = String(option.value);
        return !needle || picked.has(value) || value.includes(needle) ||
          option.label.toLowerCase().includes(needle);
      });
    },
    filters() {
      const out = [];
      for (const field of this.fields) {
        const draft = this.draft[field.key];
        if (!draft) {
          continue;
        }
        if (field.kind === "numeric") {
          const min = draft.min === "" || draft.min === null ? null : Number(draft.min);
          const max = draft.max === "" || draft.max === null ? null : Number(draft.max);
          if (min !== null || max !== null) {
            out.push({ field: field.key, min: min, max: max });
          }
        } else if (field.kind === "boolean") {
          if (draft.value !== "any") {
            out.push({ field: field.key, value: draft.value === "null" ? null : draft.value === "true" });
          }
        } else if (draft.values.length) {
          const one = { field: field.key, values: draft.values.slice() };
          if (field.kind === "multi") {
            one.scope = draft.scope;
          }
          out.push(one);
        }
      }
      return out;
    },
    errors() {
      const out = [];
      for (const field of this.fields) {
        const draft = this.draft[field.key];
        if (field.kind === "numeric" && draft && draft.min !== "" && draft.max !== "" &&
            Number(draft.min) > Number(draft.max)) {
          out.push(field.label + "：下界大於上界");
        }
      }
      return out;
    },
    summaryChips() {
      return this.appliedFilters.map(filter => {
        const field = this.fields.find(one => one.key === filter.field);
        return {
          key: filter.field,
          label: field && field.kind === "multi" ? "藥品" : (field ? field.label : filter.field),
          text: summarizeFilter(field, filter)
        };
      });
    }
  },
  watch: {
    fields: {
      immediate: true,
      handler() {
        this.initDraft();
      }
    },
    draft: {
      deep: true,
      handler() {
        if (!this.errors.length) {
          this.$emit("change", this.filters);
        }
      }
    }
  },
  methods: {
    initDraft() {
      const draft = {};
      for (const field of this.fields) {
        if (field.kind === "numeric") {
          draft[field.key] = { min: "", max: "" };
        } else if (field.kind === "boolean") {
          draft[field.key] = { value: "any" };
        } else if (field.kind === "multi") {
          draft[field.key] = { values: [], scope: field.defaultScope || "day" };
        } else {
          draft[field.key] = { values: [] };
        }
      }
      this.draft = draft;
    },
    isSet(field) {
      const draft = this.draft[field.key];
      if (!draft) {
        return false;
      }
      if (field.kind === "numeric") {
        return draft.min !== "" || draft.max !== "";
      }
      if (field.kind === "boolean") {
        return draft.value !== "any";
      }
      return draft.values.length > 0;
    },
    hasValue(field, value) {
      const draft = this.draft[field.key];
      return Boolean(draft) && draft.values.includes(String(value));
    },
    toggleValue(field, value) {
      const values = this.draft[field.key].values;
      const text = String(value);
      const at = values.indexOf(text);
      if (at === -1) {
        values.push(text);
      } else {
        values.splice(at, 1);
      }
    },
    booleanChoices(field) {
      const choices = [
        { value: "any", label: "不限" },
        { value: "true", label: "是" },
        { value: "false", label: "否" }
      ];
      if (field.nullable) {
        choices.push({ value: "null", label: field.nullLabel || "無法判定" });
      }
      return choices;
    },
    boundsText(field) {
      const bounds = field.bounds;
      return bounds && bounds.min !== null ? "資料範圍 " + bounds.min + " – " + bounds.max : "";
    },
    labelOf(field, value) {
      return optionLabel(field, value);
    },
    count(value) {
      return value === undefined || value === null ? "—" : Number(value).toLocaleString("en-US");
    },
    apply() {
      if (this.errors.length) {
        return;
      }
      this.$emit("apply", this.filters);
    },
    clear() {
      this.drugSearch = "";
      this.initDraft();
      this.$emit("clear");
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
.card-head {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 28px;
}
.card-title {
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--m-mauve-ink);
  white-space: nowrap;
}
.collapse-toggle {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  flex: 0 0 auto;
  font-size: 0.8rem;
  font-weight: 600;
  line-height: 1.4;
  color: var(--m-mauve-ink);
  background: #fff;
  border: 1px solid var(--m-mauve-deep);
  border-radius: 5px;
  padding: 3px 14px;
  cursor: pointer;
}
.collapse-toggle:hover {
  background: var(--m-mauve-soft);
}
.sum-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  min-width: 0;
}
.sum-chip {
  font-size: 0.75rem;
  line-height: 1.55;
  padding: 0 10px;
  border-radius: 999px;
  background: #fff;
  border: 1px solid var(--m-mauve-soft);
  white-space: nowrap;
}
.sum-chip .k {
  color: var(--m-mauve-ink);
  font-weight: 600;
  margin-right: 5px;
}

.b-panel {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.45fr) minmax(0, 0.95fr);
  margin-top: 8px;
}
.b-col {
  padding: 0 16px;
  border-left: 1px solid var(--m-border-soft);
  min-width: 0;
}
.b-col:first-child {
  border-left: 0;
  padding-left: 0;
}
.b-col:last-child {
  padding-right: 0;
}
.b-col-title {
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--m-mauve-ink);
  padding-bottom: 4px;
  margin-bottom: 8px;
  border-bottom: 1px solid var(--m-border-soft);
}
.ff {
  margin-bottom: 9px;
}
.ff-label {
  font-size: 0.76rem;
  margin-bottom: 3px;
}
.ff.on .ff-label,
.nf.on .nf-label {
  color: var(--m-ink);
  font-weight: 600;
}
.cbox {
  display: grid;
  grid-template-columns: 1fr 1fr;
  column-gap: 12px;
  row-gap: 1px;
}
.cbox-opt {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  font-size: 0.74rem;
  line-height: 1.6;
  white-space: nowrap;
  cursor: pointer;
}
.cbox-opt.on {
  color: var(--m-ink);
  font-weight: 600;
}
.cbox-opt .t {
  overflow: hidden;
  text-overflow: ellipsis;
}
.cbox-opt .cnt {
  margin-left: auto;
  padding-right: 4px;
  color: var(--m-ink);
  font-size: 0.74rem;
  font-weight: 300;
}
.radio-group {
  display: flex;
  flex-wrap: wrap;
  gap: 1px 12px;
}
.radio-opt {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  font-size: 0.74rem;
  line-height: 1.6;
  white-space: nowrap;
  cursor: pointer;
}
.radio-opt.on {
  color: var(--m-ink);
  font-weight: 600;
}
.radio-opt .t {
  overflow: hidden;
  text-overflow: ellipsis;
}
.bool-row {
  display: flex;
  gap: 18px;
  flex-wrap: wrap;
  margin-top: 10px;
}
.nf-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  column-gap: 18px;
  row-gap: 4px;
  margin-bottom: 10px;
}
.nf-list .nf {
  margin-bottom: 4px;
}
.nf {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
}
.nf-label {
  flex: 1;
  min-width: 0;
  font-size: 0.75rem;
  line-height: 1.15;
}
.unit {
  display: block;
  font-size: 0.62rem;
  font-weight: 400;
  color: var(--m-ink-soft);
}
.nf input.form-control {
  width: 56px;
  height: 24px;
  min-height: 0;
  padding: 1px 6px;
  font-size: 0.74rem;
  border-radius: 3px;
  -moz-appearance: textfield;
}
.nf input.form-control::-webkit-outer-spin-button,
.nf input.form-control::-webkit-inner-spin-button {
  -webkit-appearance: none;
  margin: 0;
}
.nf input.filled {
  border-color: var(--m-blue-deep);
  color: var(--m-ink);
  font-weight: 600;
}
.dash {
  color: var(--m-ink-faint);
  font-size: 0.74rem;
}
.drug-scope {
  margin-bottom: 6px;
}
.picked {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  font-size: 0.72rem;
  color: var(--m-ink-soft);
  margin-bottom: 6px;
}
.fchip {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 0.72rem;
  line-height: 1.45;
  background: var(--m-blue-pale);
  border: 1px solid var(--m-blue-soft);
  border-radius: 2px;
  padding: 0 3px 0 7px;
  color: var(--m-ink);
  white-space: nowrap;
}
.fchip .x {
  width: 15px;
  height: 15px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--m-blue-ink);
  font-size: 0.8rem;
  line-height: 1;
  cursor: pointer;
}
.drug-search {
  font-size: 0.75rem;
  height: 26px;
  min-height: 0;
  padding: 2px 8px;
  margin-bottom: 4px;
  border-radius: 3px;
}
.drug-list {
  height: 125px;
  overflow-y: scroll;
  border: 1px solid var(--m-border-soft);
  border-radius: 3px;
  background: #fff;
  padding: 2px 4px 2px 8px;
}
.drug-opt {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.74rem;
  height: 22px;
  white-space: nowrap;
}
.drug-opt.on {
  color: var(--m-ink);
  font-weight: 600;
}
.drug-opt .cnt {
  margin-left: auto;
  color: var(--m-ink-faint);
  font-size: 0.68rem;
  font-weight: 400;
  padding-right: 4px;
}

.b-live {
  margin-top: 14px;
}
.live-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.72rem;
  transition: opacity 0.15s;
}
.live-table.is-loading {
  opacity: 0.5;
}
.live-table th {
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--m-mauve-ink);
  padding: 0 0 4px;
  border-bottom: 1px solid var(--m-border-soft);
}
.live-table td {
  padding: 3px 0;
  line-height: 1.35;
  vertical-align: top;
  color: var(--m-ink-soft);
  border-bottom: 1px dashed var(--m-border-soft);
}
.live-table th:not(:first-child),
.live-table td:not(:first-child) {
  width: 4.6em;
  padding-left: 8px;
  text-align: right;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.live-table tbody tr:last-child td {
  font-weight: 600;
  color: var(--m-ink);
  border-bottom: 0;
}

.b-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 4px;
  padding-top: 8px;
  border-top: 1px solid var(--m-border-soft);
}
.b-actions .btn {
  font-size: 0.8rem;
  padding: 2px 16px;
}
.text-xs {
  font-size: 0.75rem;
}
.text-mid {
  font-size: 0.9rem;
}
</style>
