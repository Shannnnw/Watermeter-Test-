<template>
  <div class="chart-card figure-card figure-builder">
    <div class="d-flex align-items-start justify-content-between gap-2 mb-1">
      <div class="chart-title">[00 自訂圖表]</div>
      <div class="d-flex gap-1">
        <button
          type="button"
          class="btn btn-sm btn-outline-secondary"
          :disabled="!canDownload"
          @click="downloadImage"
          style="border-radius: 5px;"
        >
        <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
          <path fill="currentColor" d="M7.25 1.5h1.5v7.19l2.47-2.47 1.06 1.06L8 11.56 3.72 7.28l1.06-1.06 2.47 2.47V1.5zM2.5 12.5H4V14h8v-1.5h1.5v3h-11v-3z" />
        </svg>
        匯出圖片</button>
        <button
          type="button"
          class="btn btn-sm btn-outline-secondary"
          :disabled="!canDownload"
          @click="download"
          style="border-radius: 5px;"
        >
        <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
          <path fill="currentColor" d="M7.25 1.5h1.5v7.19l2.47-2.47 1.06 1.06L8 11.56 3.72 7.28l1.06-1.06 2.47 2.47V1.5zM2.5 12.5H4V14h8v-1.5h1.5v3h-11v-3z" />
        </svg>
        匯出CSV</button>
      </div>
    </div>

    <div class="builder-axes">
      <label class="builder-axis">
        <span>縱軸</span>
        <select class="form-select form-select-sm" v-model="metric" @change="run">
          <option v-for="field in meta.metrics" :key="field.key" :value="field.key">
            {{ field.label }}<template v-if="field.unit"> ({{ field.unit }})</template>
          </option>
        </select>
      </label>
      <label class="builder-axis">
        <span>橫軸</span>
        <select class="form-select form-select-sm" v-model="x" @change="run">
          <option v-for="field in meta.axes" :key="field.key" :value="field.key">
            {{ field.label }}
          </option>
        </select>
      </label>
      <label class="builder-axis">
        <span>分組</span>
        <select class="form-select form-select-sm" v-model="groupBy" @change="run">
          <option value="">不分組</option>
          <option v-for="field in groupables" :key="field.key" :value="field.key">
            {{ field.label }}
          </option>
        </select>
      </label>
    </div>

    <div class="builder-filters">
      <div
        v-for="(filter, index) in filters"
        :key="filter.uid"
        class="builder-filter-row"
        :class="{ 'is-editing': editingIndex === index }"
      >
        <span class="builder-filter-field">{{ fieldLabel(filter.field) }}</span>
        <span class="builder-filter-summary">{{ summarize(filter) }}</span>
        <button type="button" class="btn btn-sm btn-link p-0" @click="edit(index)">修改</button>
        <button type="button" class="btn btn-sm btn-link p-0 text-danger" @click="remove(index)">移除</button>
      </div>

      <div class="builder-filter-add">
        <select class="form-select form-select-sm" v-model="pendingField" @change="startAdd">
          <option value="">＋ 新增篩選種類</option>
          <optgroup v-if="addable('drug').length" label="藥品">
            <option v-for="field in addable('drug')" :key="field.key" :value="field.key">
              {{ field.label }}
            </option>
          </optgroup>
          <optgroup label="逐人">
            <option v-for="field in addable('patient')" :key="field.key" :value="field.key">
              {{ field.label }}
            </option>
          </optgroup>
          <optgroup label="逐日">
            <option v-for="field in addable('fact')" :key="field.key" :value="field.key">
              {{ field.label }}
            </option>
          </optgroup>
        </select>
      </div>

      <div v-if="editor" class="builder-editor">
        <div class="builder-editor-title">
          {{ editor.label }}
          <span v-if="editor.unit" class="text-muted">（{{ editor.unit }}）</span>
        </div>

        <div v-if="editor.kind === 'numeric'" class="builder-editor-body">
          <label>
            <span>下界</span>
            <input type="number" class="form-control form-control-sm" v-model="draft.min" step="any">
          </label>
          <label>
            <span>上界</span>
            <input type="number" class="form-control form-control-sm" v-model="draft.max" step="any">
          </label>
          <div class="text-xs text-muted align-self-end pb-1">
            <template v-if="editor.bounds && editor.bounds.min !== null">
              資料範圍 {{ editor.bounds.min }} – {{ editor.bounds.max }}
            </template>
            <template v-else>這一欄目前沒有任何值</template>
          </div>
        </div>

        <div v-else-if="editor.kind === 'categorical'" class="builder-editor-body flex-column align-items-start">
          <label v-for="option in editor.options" :key="String(option.value)" class="builder-option">
            <input type="checkbox" :value="String(option.value)" v-model="draft.values">
            <span>{{ option.label }}</span>
            <span class="text-xs text-muted">{{ option.patients }} 人</span>
          </label>
        </div>

        <div v-else-if="editor.kind === 'multi'" class="builder-editor-body flex-column align-items-start">
          <div class="builder-scope">
            <label v-for="scope in editor.scopes" :key="scope.value" class="builder-option">
              <input type="radio" :value="scope.value" v-model="draft.scope">
              <span>{{ scope.label }}</span>
            </label>
          </div>
          <input
            type="search"
            class="form-control form-control-sm builder-drug-search"
            placeholder="輸入搜尋"
            v-model="drugSearch"
          >
          <div class="builder-drug-list">
            <template v-for="group in drugGroups" :key="group.label">
              <div v-if="group.label" class="builder-drug-group">{{ group.label }}</div>
              <label v-for="option in group.options" :key="String(option.value)" class="builder-option">
                <input type="checkbox" :value="String(option.value)" v-model="draft.values">
                <span>{{ option.label }}</span>
                <span class="text-xs text-muted">{{ option.patients }} 人</span>
              </label>
            </template>
            <div v-if="!drugGroups.length" class="text-xs text-muted">沒有┏(.-. ┏ )┓</div>
          </div>
          <div v-if="draft.values.length" class="text-xs text-muted mt-1">
            已選{{ draft.values.length }}項
          </div>
        </div>

        <div v-else class="builder-editor-body flex-column align-items-start">
          <label class="builder-option">
            <input type="radio" :value="true" v-model="draft.value"><span>是</span>
          </label>
          <label class="builder-option">
            <input type="radio" :value="false" v-model="draft.value"><span>否</span>
          </label>
          <label v-if="editor.nullable" class="builder-option">
            <input type="radio" :value="null" v-model="draft.value">
            <span>{{ editor.nullLabel || '無法判定' }}</span>
          </label>
        </div>

        <div v-if="editorError" class="text-xs text-danger mb-1">{{ editorError }}</div>
        <div class="builder-editor-actions">
          <button type="button" class="btn btn-sm btn-primary" @click="commit">套用</button>
          <button type="button" class="btn btn-sm btn-outline-secondary" @click="cancel">取消</button>
        </div>
      </div>
    </div>

    <div v-if="error" class="alert alert-danger py-2 px-3 text-xs mb-2">{{ error }}</div>

    <div class="chart-outer">
      <canvas ref="canvas"></canvas>
      <div v-if="loading" class="builder-loading text-xs text-muted">計算中…</div>
    </div>

    <div v-if="result.steps.length" class="figure-filters">
      <table class="figure-filter-table">
        <thead>
          <tr>
            <th>篩選項目</th>
            <th class="text-end">Remain</th>
            <th class="text-end">Excluded</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(step, index) in result.steps" :key="index">
            <td>{{ step.label }}</td>
            <td class="text-end">{{ count(step.remain) }}</td>
            <td class="text-end">{{ count(step.excluded) }}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-if="result.studyIds.length" class="builder-ids">
      <button type="button" class="builder-ids-toggle" @click="showIds = !showIds">
        納入的研究代號{{ showsHisid ? '／病歷號' : '' }}（{{ result.studyIds.length }}）{{ showIds ? '▲' : '▼' }}
      </button>
      <div v-if="showIds" class="builder-ids-list">
        <span v-for="one in result.studyIds" :key="one.studyId">{{ caseLabel(one) }}</span>
      </div>
    </div>
    <div v-else-if="result.studyIdsSuppressed" class="text-xs text-muted mt-2">
      人數低於 {{ result.minCell }}，代號清單不顯示。
    </div>
  </div>
</template>

<script>
import Chart from "chart.js/auto";
import { fetchAnalyticsFields, runAggregate } from "@/services/analyticsService";

const DISCLAIMER = "提醒：此為程式篩選結果，統計資料細節需人工核對。";

const DISCLAIMER_FONT =
  '"TASA", "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", Helvetica, Arial, sans-serif';

const SERIES_COLORS = [
  "#2b6ca3", "#b5622f", "#474747", "#5a8f5a", "#8a5f9e", "#a3852b"
];

let uid = 0;

function emptyResult() {
  return {
    x: { kind: "numeric", label: "", categories: null },
    cohort: { patients: 0, records: 0 },
    steps: [],
    series: [],
    studyIds: [],
    studyIdsSuppressed: false,
    minCell: 0,
    suppressedPoints: 0
  };
}

export default {
  name: "figureBuilder",
  data() {
    return {
      meta: { fields: [], metrics: [], axes: [], minCell: 0 },
      metric: "kcal_total",
      x: "day_of_life",
      groupBy: "",
      filters: [],
      result: emptyResult(),
      loading: false,
      error: "",
      editingIndex: null,
      pendingField: "",
      draft: { min: "", max: "", values: [], value: true, scope: "day" },
      drugSearch: "",
      editorError: "",
      showIds: false,
      chart: null
    };
  },
  computed: {
    groupables() {
      return this.meta.fields.filter(
        field => field.canBeAxis && field.kind !== "numeric"
      );
    },
    editor() {
      if (this.editingIndex === null) {
        return null;
      }
      const key = this.editingIndex === -1
        ? this.pendingField
        : this.filters[this.editingIndex].field;
      return this.meta.fields.find(field => field.key === key) || null;
    },
    caption() {
      const cohort = this.result.cohort;
      if (!cohort.records) {
        return "無符合條件的紀錄。";
      }
      const metric = this.meta.metrics.find(one => one.key === this.metric);
      const parts = [
        (metric ? metric.label : this.metric) + "對" + this.axisLabel,
        cohort.patients + " 人、" + cohort.records + "筆紀錄",
        this.isCategorical
          ? "長條是平均，hover看四分位距"
          : "點是平均，shaded area是四分位距"
      ];
      if (this.result.suppressedPoints) {
        parts.push(this.result.suppressedPoints + "個點人數不足未顯示");
      }
      return parts.join("。") + "。";
    },

    axisLabel() {
      const field = this.meta.axes.find(one => one.key === this.x);
      return field ? field.label : this.x;
    },
    isCategorical() {
      return this.result.x && this.result.x.kind === "categorical";
    },
    showsHisid() {
      return this.result.studyIds.some(one => one && "hisid" in one);
    },
    drugGroups() {
      const field = this.editor;
      if (!field || field.kind !== "multi") {
        return [];
      }
      const needle = this.drugSearch.trim().toLowerCase();
      const picked = new Set(this.draft.values || []);
      const groups = new Map();
      for (const option of field.options) {
        const value = String(option.value);
        const hit = !needle || option.label.toLowerCase().includes(needle) ||
          value.includes(needle) || picked.has(value);
        if (!hit) {
          continue;
        }
        const label = option.group || "";
        if (!groups.has(label)) {
          groups.set(label, []);
        }
        groups.get(label).push(option);
      }
      return Array.from(groups.entries()).map(([label, options]) => ({
        label: label,
        options: options
      }));
    },
    canDownload() {
      return !this.loading && this.result.series.length > 0;
    }
  },
  mounted() {
    this.load();
  },
  beforeUnmount() {
    if (this.chart) {
      this.chart.destroy();
      this.chart = null;
    }
  },
  methods: {
    async load() {
      try {
        this.meta = await fetchAnalyticsFields();
        await this.run();
      } catch (error) {
        this.error = error.message || "讀不到分析欄位";
      }
    },

    fieldLabel(key) {
      const field = this.meta.fields.find(one => one.key === key);
      return field ? field.label : key;
    },

    addable(source) {
      const used = new Set(this.filters.map(filter => filter.field));
      return this.meta.fields.filter(
        field => field.source === source && !used.has(field.key)
      );
    },

    summarize(filter) {
      const field = this.meta.fields.find(one => one.key === filter.field);
      if (!field) {
        return "";
      }
      if (field.kind === "numeric") {
        const unit = field.unit ? " " + field.unit : "";
        if (filter.min !== null && filter.max !== null) {
          return filter.min + "–" + filter.max + unit;
        }
        return (filter.min !== null ? "≥ " + filter.min : "≤ " + filter.max) + unit;
      }
      if (field.kind === "categorical" || field.kind === "multi") {
        const names = filter.values
          .map(value => {
            const option = field.options.find(one => String(one.value) === value);
            return option ? option.label : value;
          })
          .join("、");
        if (field.kind !== "multi") {
          return names;
        }
        const scope = (field.scopes || []).find(one => one.value === filter.scope);
        return names + "（" + (scope ? scope.label : filter.scope) + "）";
      }
      if (filter.value === null) {
        return field.nullLabel || "無法判定";
      }
      return filter.value ? "是" : "否";
    },

    startAdd() {
      if (!this.pendingField) {
        return;
      }
      this.editingIndex = -1;
      this.editorError = "";
      this.drugSearch = "";
      const field = this.editor;
      this.draft = {
        min: "", max: "", values: [], value: true,
        scope: (field && field.defaultScope) || "day"
      };
    },

    edit(index) {
      const filter = this.filters[index];
      this.editingIndex = index;
      this.pendingField = "";
      this.editorError = "";
      this.drugSearch = "";
      this.draft = {
        min: filter.min === null || filter.min === undefined ? "" : String(filter.min),
        max: filter.max === null || filter.max === undefined ? "" : String(filter.max),
        values: Array.isArray(filter.values) ? filter.values.slice() : [],
        value: filter.value === undefined ? true : filter.value,
        scope: filter.scope || (this.editor && this.editor.defaultScope) || "day"
      };
    },

    cancel() {
      this.editingIndex = null;
      this.pendingField = "";
      this.editorError = "";
    },

    commit() {
      const field = this.editor;
      if (!field) {
        this.cancel();
        return;
      }

      const built = { uid: uid++, field: field.key };

      if (field.kind === "numeric") {
        const min = this.draft.min === "" ? null : Number(this.draft.min);
        const max = this.draft.max === "" ? null : Number(this.draft.max);
        if (min === null && max === null) {
          this.editorError = "至少要給上界或下界";
          return;
        }
        if (min !== null && max !== null && min > max) {
          this.editorError = "下界大於上界";
          return;
        }
        built.min = min;
        built.max = max;
      } else if (field.kind === "categorical") {
        if (!this.draft.values.length) {
          this.editorError = "至少要選一個";
          return;
        }
        built.values = this.draft.values.slice();
      } else if (field.kind === "multi") {
        if (!this.draft.values.length) {
          this.editorError = "至少要選一個品項";
          return;
        }
        built.values = this.draft.values.slice();
        built.scope = this.draft.scope;
      } else {
        built.value = this.draft.value;
      }

      if (this.editingIndex === -1) {
        this.filters.push(built);
      } else {
        built.uid = this.filters[this.editingIndex].uid;
        this.filters.splice(this.editingIndex, 1, built);
      }

      this.cancel();
      this.run();
    },

    remove(index) {
      this.filters.splice(index, 1);
      if (this.editingIndex === index) {
        this.cancel();
      }
      this.run();
    },

    async run() {
      if (!this.metric || !this.x) {
        return;
      }
      this.loading = true;
      this.error = "";
      try {
        this.result = await runAggregate({
          metric: this.metric,
          x: this.x,
          groupBy: this.groupBy || undefined,
          filters: this.filters.map(filter => {
            const out = { field: filter.field };
            if (filter.values) {
              out.values = filter.values;
              if (filter.scope) {
                out.scope = filter.scope;
              }
            } else if (filter.value !== undefined) {
              out.value = filter.value;
            } else {
              out.min = filter.min;
              out.max = filter.max;
            }
            return out;
          })
        });
        this.draw();
      } catch (error) {
        this.error = error.message || "查詢失敗";
        this.result = emptyResult();
        this.draw();
      } finally {
        this.loading = false;
      }
    },

    draw() {
      const canvas = this.$refs.canvas;
      if (!canvas) {
        return;
      }
      if (this.chart) {
        this.chart.destroy();
        this.chart = null;
      }

      if (this.isCategorical) {
        this.chart = new Chart(canvas, this.barConfig());
        return;
      }

      const datasets = [];
      this.result.series.forEach((series, index) => {
        const color = SERIES_COLORS[index % SERIES_COLORS.length];
        const shown = series.points.filter(point => !point.suppressed);
        const label = series.group ? series.group.label : (this.metricLabel() || "全部");

        datasets.push({
          label: label + " q25",
          data: shown.map(point => ({ x: point.x, y: point.q25 })),
          borderWidth: 0, pointRadius: 0, fill: false, tension: 0.25
        });
        datasets.push({
          label: label + " q75",
          data: shown.map(point => ({ x: point.x, y: point.q75 })),
          borderWidth: 0, pointRadius: 0, tension: 0.25,
          backgroundColor: color + "22",
          fill: "-1"
        });
        datasets.push({
          label: label,
          data: shown.map(point => ({ x: point.x, y: point.mean, n: point.n, patients: point.patients })),
          borderColor: color, backgroundColor: color,
          borderWidth: 2, pointRadius: 2, pointHoverRadius: 4.5, tension: 0.25, fill: false
        });
      });

      this.chart = new Chart(canvas, {
        type: "line",
        data: { datasets },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          parsing: false,
          animation: false,
          interaction: { mode: "nearest", intersect: false },
          scales: {
            x: { type: "linear", title: { display: true, text: this.axisLabel } },
            y: { title: { display: true, text: this.metricLabel() } }
          },
          plugins: {
            legend: {
              labels: { filter: item => !/ q(25|75)$/.test(item.text) }
            },
            tooltip: {
              callbacks: {
                label: context => {
                  const raw = context.raw || {};
                  if (raw.n === undefined) {
                    return null;
                  }
                  return context.dataset.label + "：" + raw.y +
                    "（" + raw.patients + " 人 / " + raw.n + " 筆）";
                }
              }
            }
          }
        }
      });
    },

    barConfig() {
      const categories = (this.result.x && this.result.x.categories) || [];
      const labels = categories.map(one => one.label);
      const at = new Map(categories.map((one, index) => [String(one.value), index]));

      const datasets = this.result.series.map((series, index) => {
        const color = SERIES_COLORS[index % SERIES_COLORS.length];
        const data = new Array(categories.length).fill(null);
        const meta = new Array(categories.length).fill(null);
        for (const point of series.points) {
          const slot = at.get(String(point.x));
          if (slot === undefined || point.suppressed) {
            continue;
          }
          data[slot] = point.mean;
          meta[slot] = point;
        }
        return {
          label: series.group ? series.group.label : this.metricLabel(),
          data,
          meta,
          backgroundColor: color,
          borderColor: color,
          borderWidth: 0
        };
      });

      return {
        type: "bar",
        data: { labels, datasets },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: false,
          interaction: { mode: "index", intersect: false },
          scales: {
            x: { title: { display: true, text: this.axisLabel } },
            y: { beginAtZero: true, title: { display: true, text: this.metricLabel() } }
          },
          plugins: {
            legend: { display: datasets.length > 1 },
            tooltip: {
              callbacks: {
                label: context => {
                  const point = context.dataset.meta[context.dataIndex];
                  if (!point) {
                    return null;
                  }
                  return context.dataset.label + "：" + point.mean +
                    "（" + point.patients + " 人 / " + point.n + " 筆，" +
                    "IQR " + point.q25 + "–" + point.q75 + "）";
                }
              }
            }
          }
        }
      };
    },
    metricLabel() {
      const field = this.meta.metrics.find(one => one.key === this.metric);
      return field ? field.label + (field.unit ? "（" + field.unit + "）" : "") : this.metric;
    },

    count(value) {
      return value === undefined || value === null ? "—" : value;
    },

    caseLabel(one) {
      if (!one || !("hisid" in one)) {
        return one ? one.studyId : "";
      }
      return "[" + one.studyId + " | " + (one.hisid || "未填") + "]";
    },

    downloadImage() {
      if (!this.chart) {
        return;
      }
      const source = this.chart.canvas;

      const ratio = source.clientWidth ? source.width / source.clientWidth : 1;
      const fontSize = Math.round(13 * ratio);
      const padding = Math.round(8 * ratio);
      const band = fontSize + padding * 2;

      const flat = document.createElement("canvas");
      flat.width = source.width;
      flat.height = source.height + band;
      const context = flat.getContext("2d");
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, flat.width, flat.height);

      context.fillStyle = "#474747";
      context.font = fontSize + "px " + DISCLAIMER_FONT;
      context.textAlign = "left";
      context.textBaseline = "middle";
      context.fillText(DISCLAIMER, padding, band / 2);

      context.drawImage(source, 0, band);

      const link = document.createElement("a");
      link.href = flat.toDataURL("image/png");
      link.download = "figure-" + this.metric + "-" + this.x + ".png";
      link.click();
    },

    download() {
      const rows = [];
      rows.push([DISCLAIMER]);
      rows.push(["# 指標", this.metricLabel()]);
      rows.push(["# 橫軸", this.axisLabel]);
      rows.push(["# 產生時間", new Date().toISOString()]);
      rows.push([]);

      rows.push(["# 篩選項目", "Remain", "Excluded"]);
      for (const step of this.result.steps) {
        rows.push([step.label, step.remain, step.excluded === undefined ? "" : step.excluded]);
      }
      rows.push([]);

      rows.push(["group", "x", "patients", "records", "mean", "q25", "median", "q75"]);
      for (const series of this.result.series) {
        const label = series.group ? series.group.label : "";
        for (const point of series.points) {
          if (point.suppressed) {
            rows.push([label, point.x, "", "", "suppressed", "", "", ""]);
          } else {
            rows.push([label, point.x, point.patients, point.n,
              point.mean, point.q25, point.median, point.q75]);
          }
        }
      }
      rows.push([]);

      rows.push(this.showsHisid ? ["# 納入的研究代號", "病歷號"] : ["# 納入的研究代號"]);
      for (const one of this.result.studyIds) {
        rows.push(this.showsHisid ? [one.studyId, one.hisid || ""] : [one.studyId]);
      }

      const csv = rows.map(row => row.map(cell => {
        const text = cell === null || cell === undefined ? "" : String(cell);
        return /[",\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
      }).join(",")).join("\n");

      const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "figure-" + this.metric + "-" + this.x + ".csv";
      link.click();
      URL.revokeObjectURL(url);
    }
  }
};
</script>

<style scoped>
.builder-scope {
  display: flex;
  gap: 0.75rem;
  flex-wrap: wrap;
  margin-bottom: 0.35rem;
}
.builder-drug-search {
  max-width: 16rem;
  margin-bottom: 0.35rem;
}
.builder-drug-list {
  max-height: 15rem;
  overflow-y: auto;
  align-self: stretch;
  padding-right: 0.35rem;
}
.builder-drug-group {
  position: sticky;
  top: 0;
  background-color: var(--m-panel);
  font-size: 0.75rem;
  color: var(--m-ink-soft);
  padding: 0.2rem 0;
  border-bottom: 1px solid var(--m-border-soft);
  margin-top: 0.35rem;
}
.chart-card {
  display: flex;
  flex-direction: column;
  min-height: 0;
  background-color: var(--m-panel);
  border: 1px solid var(--m-border-soft);
  border-radius: 6px;
  padding: 8px 10px;
  box-sizing: border-box;
}
.chart-title {
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--m-blue-ink);
}
.chart-outer {
  position: relative;
  height: 360px;
}
.figure-caption {
  min-height: 1.2em;
}
.figure-filters {
  margin-top: 6px;
  padding-top: 5px;
  border-top: 1px solid var(--m-border-soft);
  font-size: 0.7rem;
  color: var(--m-ink-faint);
}
.figure-filter-table {
  width: 100%;
  border-collapse: collapse;
}
.figure-filter-table th,
.figure-filter-table td {
  padding: 1px 0;
  line-height: 1.35;
  vertical-align: top;
}
.figure-filter-table thead th {
  font-weight: 600;
  color: var(--m-ink-soft);
  border-bottom: 1px solid var(--m-border-soft);
}
.figure-filter-table th:not(:first-child),
.figure-filter-table td:not(:first-child) {
  width: 4.5em;
  padding-left: 8px;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.figure-filter-table tbody tr:last-child td {
  font-weight: 600;
  color: var(--m-ink-soft);
}
.text-xs {
  font-size: 0.75rem;
}

.figure-builder {
  display: flex;
  flex-direction: column;
}

.builder-axes {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 8px;
}
.builder-axis {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.8rem;
}
.builder-axis span {
  color: var(--bs-secondary-color, #6c757d);
  white-space: nowrap;
}
.builder-axis select {
  width: auto;
  min-width: 140px;
}

.builder-filters {
  border: 1px solid var(--m-border, #dee2e6);
  border-radius: 6px;
  padding: 6px 8px;
  margin-bottom: 8px;
}
.builder-filter-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 3px 0;
  font-size: 0.8rem;
  border-bottom: 1px dashed var(--m-border, #dee2e6);
}
.builder-filter-row.is-editing {
  background: rgba(43, 108, 163, 0.06);
}
.builder-filter-field {
  font-weight: 600;
  min-width: 8em;
}
.builder-filter-summary {
  flex: 1;
  color: var(--bs-secondary-color, #6c757d);
}
.builder-filter-add {
  display: flex;
  align-items: center;
  gap: 8px;
  padding-top: 6px;
}
.builder-filter-add select {
  width: auto;
  min-width: 180px;
}

.builder-editor {
  margin-top: 6px;
  padding: 8px;
  border: 1px solid var(--m-border, #dee2e6);
  border-radius: 6px;
  background: var(--bs-body-bg, #fff);
}
.builder-editor-title {
  font-size: 0.8rem;
  font-weight: 600;
  margin-bottom: 6px;
}
.builder-editor-body {
  display: flex;
  gap: 10px;
  margin-bottom: 8px;
}
.builder-editor-body label {
  display: flex;
  flex-direction: column;
  font-size: 0.75rem;
  gap: 2px;
}
.builder-editor-body input[type="number"] {
  width: 110px;
}
.builder-option {
  flex-direction: row !important;
  align-items: center;
  gap: 6px !important;
}
.builder-editor-actions {
  display: flex;
  gap: 6px;
}

.builder-loading {
  position: absolute;
  top: 6px;
  right: 8px;
}

.builder-ids {
  margin-top: 8px;
}
.builder-ids-toggle {
  background: none;
  border: none;
  padding: 0;
  font-size: 0.75rem;
  color: var(--bs-secondary-color, #6c757d);
}
.builder-ids-list {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 10px;
  margin-top: 4px;
  max-height: 140px;
  overflow-y: auto;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 0.7rem;
  color: var(--bs-secondary-color, #6c757d);
}
</style>
