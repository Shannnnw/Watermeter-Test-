<template>
  <div class="stats mb-4">
    <div v-if="error" class="alert alert-danger">{{ error }}</div>
    <div v-else-if="loading" class="text-muted mb-3">Loading…</div>

    <template v-else>
      <div class="row g-2 mb-2">
        <div class="col-md-4" v-for="card in cards" :key="card.label">
          <div class="stat-card">
            <div class="stat-label">{{ card.label }}</div>
            <div class="stat-value">
              {{ card.value }}<span class="stat-unit">{{ card.unit }}</span>
            </div>
            <div class="stat-note">{{ card.note }}</div>
          </div>
        </div>
      </div>

      <div v-if="stats.generatedAt" class="text-xs text-muted mb-3">
        Last update: {{ updatedAt }}
      </div>

      <div class="row g-2 mb-3">
        <div class="col-12">
          <figure-builder />
        </div>
      </div>

      <div v-if="visibleFigures.length" class="row g-2 mb-3">
        <div
          v-for="figure in visibleFigures"
          :key="figure.id"
          :class="wide(figure) ? 'col-12' : 'col-lg-6'"
        >
          <div class="chart-card figure-card h-100">
            <div class="d-flex align-items-start justify-content-between gap-2 mb-1">
              <div class="chart-title">{{ figure.title }}</div>
              <select
                v-if="figure.variants"
                class="form-select form-select-sm variant-picker"
                :value="variantKey(figure)"
                @change="selectVariant(figure, $event.target.value)"
              >
                <option v-for="option in figure.variants" :key="option.key" :value="option.key">
                  {{ option.label }}
                </option>
              </select>
            </div>
            <div v-if="figure.reference" class="ref-wrap mb-1">
              <span class="ref-tag" tabindex="0">[Ref. Standard]</span>
              <div class="ref-pop">
                <div class="ref-pop-title">
                  <div v-for="line in referenceSource" :key="line">{{ line }}</div>
                </div>
                <div class="ref-pop-scroll">
                  <table class="table table-sm ref-table mb-0">
                    <thead>
                      <tr>
                        <th>項目</th>
                        <th v-for="band in referenceBands(figure)" :key="band" class="text-end">
                          {{ band }}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr v-for="row in referenceRows(figure)" :key="row.label">
                        <th scope="row" class="ref-row-label">{{ row.label }}</th>
                        <td v-for="(value, index) in row.values" :key="index" class="text-end">
                          {{ value }}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div class="chart-outer">
              <canvas :ref="element => setCanvas(figure.id, element)"></canvas>
            </div>
            <div class="text-xs text-muted mt-1 figure-caption">{{ shown(figure).caption }}</div>
            <div v-if="filtersOf(figure).length" class="figure-filters">
              <table class="figure-filter-table">
                <thead>
                  <tr>
                    <th>篩選項目</th>
                    <th class="text-end">Remain</th>
                    <th class="text-end">Excluded</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="step in filtersOf(figure)" :key="step.label">
                    <td>{{ step.label }}</td>
                    <td class="text-end">{{ count(step.remain) }}</td>
                    <td class="text-end">{{ count(step.excluded) }}</td>
                  </tr>
                </tbody>
              </table>
              <div v-if="filterNoteOf(figure)" class="figure-filter-note">
                {{ filterNoteOf(figure) }}
              </div>
            </div>
          </div>
        </div>
        <div v-if="batchFigures.length" class="col-12 text-xs text-muted">
          Figures {{ figureNumbers }} last rebuilt: {{ figuresGeneratedAt }}, n={{ figures.patients }} patients,
          <span v-if="figures.rowsDropped">{{ figures.rowsDropped }} of {{ figures.rowsRead }} records excluded </span>
        </div>
      </div>

      <div v-if="figures.available" class="d-flex align-items-center gap-2 mt-2 flex-wrap">
        <button
          type="button"
          class="btn btn-outline-secondary btn-sm"
          :disabled="rebuilding"
          @click="rebuild"
        >{{ rebuilding ? "rebuilding…" : rebuildLabel }}</button>
        <span
          v-if="rebuildNote"
          class="text-xs"
          :class="rebuildFailed ? 'text-danger' : 'text-muted'"
        >{{ rebuildNote }}</span>
      </div>
    </template>
  </div>
</template>

<script>
import Chart from "chart.js/auto";
import FigureBuilder from "@/components/watermeter/FigureBuilder";
import { fetchLiveFigures } from "@/services/analyticsService";
import {
  getArchivedStatistics,
  getArchivedFigures,
  rebuildArchivedFigures
} from "@/services/watermeterService";

const REBUILD_POLL_MS = 3000;
const REBUILD_TIMEOUT_MS = 4 * 60 * 1000;

const REFERENCE_SOURCE = [
  "114年早產兒核心腸道營養前沿手冊",
  "P.75 表二[為達胎兒體重目標之早產兒蛋白質與熱量需求]"
];

const REFERENCE_ROWS = [
  { group: "protein", route: "par", label: "蛋白質－靜脈營養 (g/kg/day)", digits: 1 },
  { group: "protein", route: "ent", label: "蛋白質－腸道營養 (g/kg/day)", digits: 1 },
  { group: "kcal", route: "par", label: "熱量－靜脈營養 (kcal/kg/day)", digits: 0 },
  { group: "kcal", route: "ent", label: "熱量－腸道營養 (kcal/kg/day)", digits: 0 },
  { group: "ratio", route: "par", label: "蛋白質 / 熱量－靜脈營養 (g/100 kcal)", digits: 1 },
  { group: "ratio", route: "ent", label: "蛋白質 / 熱量－腸道營養 (g/100 kcal)", digits: 1 }
];

const MONTHLY_BAR = "#8fa5b8";

function cssVar(name, fallback) {
  let value = "";
  try {
    value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  } catch (error) {
    value = "";
  }
  return value || fallback;
}
function inkColor() {
  return cssVar("--m-ink", "#474747");
}
function softColor() {
  return cssVar("--m-ink-soft", "#838383");
}
function gridColor() {
  return cssVar("--m-border-soft", "#dfdfdf");
}

function alpha(hex, amount) {
  let match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || "");
  if (!match) {
    return hex;
  }
  return "rgba(" + parseInt(match[1], 16) + "," + parseInt(match[2], 16) + "," +
    parseInt(match[3], 16) + "," + amount + ")";
}

function zip(xs, ys) {
  return xs.map(function (x, i) {
    return { x: x, y: ys[i] };
  });
}

function fixedTicks(values) {
  return function (axis) {
    axis.ticks = values.map(function (value) {
      return { value: value };
    });
  };
}

function axes(chart) {
  let grid = gridColor();
  let soft = softColor();
  return {
    x: {
      type: "linear",
      min: chart.xMin,
      max: chart.xMax,
      afterBuildTicks: chart.xTicks ? fixedTicks(chart.xTicks) : undefined,
      title: { display: true, text: chart.xLabel, color: soft },
      ticks: { color: soft },
      grid: { display: false },
      border: { color: grid }
    },
    y: {
      min: chart.yMin,
      max: chart.yMax,
      afterBuildTicks: chart.yTicks ? fixedTicks(chart.yTicks) : undefined,
      title: { display: true, text: chart.yLabel, color: soft },
      ticks: { color: soft },
      grid: { color: grid },
      border: { display: false }
    }
  };
}

const endLabels = {
  id: "endLabels",
  afterDatasetsDraw(chart, args, options) {
    let ctx = chart.ctx;
    let marks = [];
    chart.data.datasets.forEach(function (dataset, index) {
      if (!dataset.endLabel || !chart.isDatasetVisible(index)) {
        return;
      }
      let points = chart.getDatasetMeta(index).data;
      for (let k = dataset.data.length - 1; k >= 0; k -= 1) {
        let value = dataset.data[k];
        if (value && value.y !== null && value.y !== undefined && points[k]) {
          marks.push({ x: points[k].x, y: points[k].y, text: dataset.label, color: dataset.borderColor });
          break;
        }
      }
    });
    if (!marks.length) {
      return;
    }
    marks.sort(function (a, b) {
      return a.y - b.y;
    });
    for (let i = 1; i < marks.length; i += 1) {
      let gap = marks[i].y - marks[i - 1].y;
      if (gap < options.lineHeight) {
        marks[i].y = marks[i - 1].y + options.lineHeight;
      }
    }
    ctx.save();
    ctx.font = options.font;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    marks.forEach(function (mark) {
      ctx.fillStyle = mark.color;
      ctx.beginPath();
      ctx.arc(mark.x, mark.y, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillText(mark.text, mark.x + 7, mark.y);
    });
    ctx.restore();
  }
};

const rugPlugin = {
  id: "rug",
  afterDatasetsDraw(chart, args, options) {
    if (!options.values || !options.values.length) {
      return;
    }
    let area = chart.chartArea;
    let scale = chart.scales.x;
    let height = (area.bottom - area.top) * 0.02;
    let ctx = chart.ctx;
    ctx.save();
    ctx.strokeStyle = options.color;
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    options.values.forEach(function (value) {
      let x = scale.getPixelForValue(value);
      if (x >= area.left && x <= area.right) {
        ctx.moveTo(x, area.bottom);
        ctx.lineTo(x, area.bottom - height);
      }
    });
    ctx.stroke();
    ctx.restore();
  }
};

const noteBox = {
  id: "noteBox",
  afterDatasetsDraw(chart, args, options) {
    if (!options.text) {
      return;
    }
    let area = chart.chartArea;
    let ctx = chart.ctx;
    ctx.save();
    ctx.font = options.font;
    ctx.fillStyle = options.color;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    let lines = String(options.text).split("\n");
    let step = options.lineHeight;
    lines.forEach(function (line, i) {
      ctx.fillText(line, area.left + 8, area.top + 4 + i * step);
    });
    ctx.restore();
  }
};

const thresholdLine = {
  id: "thresholdLine",
  afterDatasetsDraw(chart, args, options) {
    let mark = options.mark;
    if (!mark) {
      return;
    }
    let area = chart.chartArea;
    let x = chart.scales.x.getPixelForValue(mark.value);
    if (!Number.isFinite(x) || x < area.left || x > area.right) {
      return;
    }
    let ctx = chart.ctx;
    ctx.save();
    ctx.strokeStyle = options.color;
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(x, area.top);
    ctx.lineTo(x, area.bottom);
    ctx.stroke();
    ctx.setLineDash([]);
    if (mark.label) {
      ctx.fillStyle = options.color;
      ctx.font = options.font;
      ctx.textBaseline = "top";
      let flip = x + 6 + ctx.measureText(mark.label).width > area.right;
      ctx.textAlign = flip ? "right" : "left";
      ctx.fillText(mark.label, flip ? x - 6 : x + 6, area.top + 2);
    }
    ctx.restore();
  }
};

const NOTE_FONT = "11px sans-serif";
const LABEL_LINE = 14;
const END_LABEL_ROOM = 58;

function linesConfig(chart) {
  let digits = Number.isInteger(chart.digits) ? chart.digits : 2;
  let datasets = [];

  if (chart.band) {
    datasets.push({
      label: chart.band.label, hideTooltip: true, data: zip(chart.x, chart.band.lo),
      borderWidth: 0, pointRadius: 0, fill: false
    });
    datasets.push({
      label: chart.band.label, hideTooltip: true, data: zip(chart.x, chart.band.hi),
      borderWidth: 0, pointRadius: 0,
      fill: "-1", backgroundColor: alpha(chart.band.color, 0.13)
    });
  }
  (chart.dashed || []).forEach(function (one) {
    datasets.push({
      label: one.label, data: zip(chart.x, one.data),
      borderColor: one.color, borderWidth: 1.1, borderDash: [4, 3],
      pointRadius: 0, fill: false
    });
  });
  chart.series.forEach(function (one) {
    datasets.push({
      label: one.label, data: zip(chart.x, one.data),
      borderColor: one.color, backgroundColor: one.color,
      borderWidth: 2, pointRadius: chart.showPoints ? 2.4 : 0,
      fill: false, endLabel: true
    });
  });

  return {
    type: "line",
    data: { datasets: datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      layout: { padding: { right: END_LABEL_ROOM, top: 6 } },
      interaction: { mode: "index", intersect: false },
      plugins: {
        legend: { display: false },
        endLabels: { font: NOTE_FONT, lineHeight: LABEL_LINE },
        tooltip: {
          callbacks: {
            title: function (items) {
              let i = items[0].dataIndex;
              return chart.xLabels ? chart.xLabels[i] : String(items[0].parsed.x);
            },
            label: function (item) {
              return item.dataset.label + ": " + item.parsed.y.toFixed(digits);
            }
          },
          filter: function (item) {
            return !item.dataset.hideTooltip && item.parsed.y !== null;
          }
        }
      },
      scales: axes(chart)
    },
    plugins: [endLabels]
  };
}

function scatterConfig(chart) {
  let digits = Number.isInteger(chart.digits) ? chart.digits : 2;
  let band = alpha(chart.color, 0.13);
  return {
    type: "scatter",
    data: {
      datasets: [
        {
          label: "95% CI", hideTooltip: true, data: zip(chart.fx, chart.lo),
          borderWidth: 0, pointRadius: 0, showLine: true, fill: false
        },
        {
          label: "95% CI", hideTooltip: true, data: zip(chart.fx, chart.hi),
          borderWidth: 0, pointRadius: 0, showLine: true,
          fill: "-1", backgroundColor: band
        },
        {
          label: "Patient", data: zip(chart.px, chart.py),
          pointRadius: 2.1, pointHoverRadius: 4.5, pointHitRadius: 6,
          pointBackgroundColor: alpha(chart.color, 0.32), pointBorderWidth: 0
        },
        {
          label: "Fitted", hideTooltip: true, data: zip(chart.fx, chart.fy),
          borderColor: chart.color, borderWidth: 2, pointRadius: 0,
          showLine: true, fill: false
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      layout: { padding: { right: 12, top: 6 } },
      interaction: { mode: "nearest", intersect: true },
      plugins: {
        legend: { display: false },
        rug: { values: chart.px, color: alpha(chart.color, 0.4) },
        noteBox: { text: chart.note, color: softColor(), font: NOTE_FONT, lineHeight: LABEL_LINE },
        tooltip: {
          callbacks: {
            title: function () {
              return "";
            },
            label: function (item) {
              return item.parsed.x.toFixed(2) + " → " + item.parsed.y.toFixed(digits);
            }
          },
          filter: function (item) {
            return !item.dataset.hideTooltip;
          }
        }
      },
      scales: axes(Object.assign({}, chart, { xMin: undefined, xMax: undefined }))
    },
    plugins: [rugPlugin, noteBox]
  };
}

function histogramConfig(chart) {
  let breaks = chart.breaks;
  let colors = chart.colors || {};
  let mark = chart.threshold;
  let points = [];
  let backgrounds = [];
  for (let i = 0; i < chart.counts.length; i += 1) {
    let mid = (breaks[i] + breaks[i + 1]) / 2;
    points.push({ x: mid, y: chart.counts[i] });
    backgrounds.push(mark && mid > mark.value ? colors.above : colors.below);
  }
  let unit = chart.yLabel.toLowerCase();
  return {
    type: "bar",
    data: {
      datasets: [
        {
          label: chart.yLabel,
          data: points,
          backgroundColor: backgrounds,
          barPercentage: 0.92,
          categoryPercentage: 1
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        thresholdLine: { mark: mark, color: inkColor(), font: NOTE_FONT },
        tooltip: {
          callbacks: {
            title: function (items) {
              let i = items[0].dataIndex;
              return Math.round(breaks[i]) + "–" + Math.round(breaks[i + 1]);
            },
            label: function (item) {
              return item.parsed.y + " " + unit;
            }
          }
        }
      },
      scales: {
        x: {
          type: "linear",
          offset: false,
          title: { display: true, text: chart.xLabel, color: softColor() },
          ticks: { color: softColor() },
          grid: { display: false },
          border: { color: gridColor() }
        },
        y: {
          beginAtZero: true,
          ticks: { precision: 0, color: softColor() },
          title: { display: true, text: chart.yLabel, color: softColor() },
          grid: { color: gridColor() },
          border: { display: false }
        }
      }
    },
    plugins: [thresholdLine]
  };
}

function monthlyConfig(chart, key) {
  let unit = chart.yLabel.toLowerCase();
  return {
    type: "bar",
    data: {
      labels: chart.labels,
      datasets: [
        { label: chart.yLabel, data: chart.counts, backgroundColor: MONTHLY_BAR }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            title: function (items) {
              return items[0].label + "/" + key;
            },
            label: function (item) {
              return item.parsed.y + " " + unit;
            }
          }
        }
      },
      scales: {
        x: {
          title: { display: true, text: chart.xLabel, color: softColor() },
          ticks: { color: softColor() },
          grid: { display: false },
          border: { color: gridColor() }
        },
        y: {
          beginAtZero: true,
          ticks: { precision: 0, color: softColor() },
          title: { display: true, text: chart.yLabel, color: softColor() },
          grid: { color: gridColor() },
          border: { display: false }
        }
      }
    }
  };
}

const CHART_BUILDERS = {
  lines: linesConfig,
  scatter: scatterConfig,
  histogram: histogramConfig,
  monthly: monthlyConfig
};

const WIDE_KINDS = { monthly: true };

const HIDDEN_FIGURES = { fig03: true, fig04: true };

export default {
  name: "archivedStatistics",
  components: { FigureBuilder },
  data() {
    return {
      stats: {
        patients: 0,
        records: 0,
        averageStayDays: null,
        generatedAt: "",
        refreshHour: 1
      },
      figures: { available: false, figures: [] },
      figuresEtag: "",
      variantChoice: {},
      loading: false,
      error: "",
      rebuilding: false,
      rebuildNote: "",
      rebuildFailed: false
    };
  },
  computed: {
    updatedAt() {
      if (!this.stats.generatedAt) {
        return "";
      }
      let when = new Date(this.stats.generatedAt);
      let pad = function (value) {
        return String(value).padStart(2, "0");
      };
      return (
        when.getFullYear() + "-" + pad(when.getMonth() + 1) + "-" + pad(when.getDate()) +
        " " + pad(when.getHours()) + ":" + pad(when.getMinutes())
      );
    },
    figuresGeneratedAt() {
      if (!this.figures.generatedAt) {
        return "";
      }
      return String(this.figures.generatedAt).slice(0, 16).replace("T", " ");
    },
    referenceSource() {
      return REFERENCE_SOURCE;
    },
    visibleFigures() {
      if (!this.figures.available) {
        return [];
      }
      return (this.figures.figures || []).filter(function (figure) {
        return !HIDDEN_FIGURES[figure.id];
      });
    },
    figureNumbers() {
      let numbers = this.batchFigures.map(function (figure) {
        return String(figure.id).replace(/^fig/, "");
      });
      return numbers.join(", ");
    },
    rebuildLabel() {
      return this.figureNumbers
        ? "Rebuild figures " + this.figureNumbers
        : "Rebuild R figures";
    },
    batchFigures() {
      return this.visibleFigures.filter(function (figure) {
        return !figure.live;
      });
    },
    cards() {
      return [
        {
          label: "Patient-times",
          value: this.stats.patients.toLocaleString(),
          unit: "",
          note: "patients discharged > 7d."
        },
        {
          label: "Total records",
          value: this.stats.records.toLocaleString(),
          unit: "",
          note: "total number of watermeter daily records."
        },
        {
          label: "Average length of stay",
          value: this.stats.averageStayDays === null ? "—" : this.stats.averageStayDays,
          unit: " d",
          note: "first→last water meter entry."
        }
      ];
    }
  },
  watch: {
    figures() {
      this.$nextTick(this.drawCharts);
    },
    variantChoice() {
      this.$nextTick(this.drawCharts);
    }
  },
  created() {
    this.canvases = {};
    this.charts = {};
    this.load();
    this.loadFigures();
  },
  beforeUnmount() {
    for (const id of Object.keys(this.charts)) {
      this.destroyChart(id);
    }
    this.destroyed = true;
    if (this.rebuildTimer) {
      clearTimeout(this.rebuildTimer);
      this.rebuildTimer = null;
    }
  },
  methods: {
    load(force) {
      let vm = this;
      vm.loading = true;
      vm.error = "";
      getArchivedStatistics({ force: force === true })
        .then(function (stats) {
          vm.stats = stats;
        })
        .catch(function (error) {
          vm.error = error.message || "無法載入統計";
        })
        .finally(function () {
          vm.loading = false;
          vm.$nextTick(vm.drawCharts);
        });
    },
    rebuild() {
      let vm = this;
      if (vm.rebuilding) {
        return;
      }
      vm.rebuilding = true;
      vm.rebuildFailed = false;
      vm.rebuildNote = "Rebuilding — this takes a minute.";
      let before = vm.figures.generatedAt || "";

      rebuildArchivedFigures()
        .then(function () {
          return vm.waitForFigures(before, Date.now() + REBUILD_TIMEOUT_MS);
        })
        .then(function (swapped) {
          if (!swapped) {
            vm.rebuildNote = "Still running. Reload the page in a few minutes to pick it up.";
            return;
          }
          vm.load(true);
          vm.rebuildNote = "Figures 01-05 updated.";
        })
        .catch(function (error) {
          vm.rebuildFailed = true;
          vm.rebuildNote = error.message || "Could not start the rebuild batch.";
        })
        .finally(function () {
          vm.rebuilding = false;
        });
    },
    waitForFigures(before, deadline) {
      let vm = this;
      return new Promise(function (resolve) {
        let schedule = function () {
          if (vm.destroyed || Date.now() >= deadline) {
            resolve(false);
            return;
          }
          vm.rebuildTimer = setTimeout(tick, REBUILD_POLL_MS);
        };
        let tick = function () {
          if (vm.destroyed) {
            resolve(false);
            return;
          }
          getArchivedFigures("")
            .then(function (result) {
              let data = result.data;
              if (data && data.available && data.generatedAt && data.generatedAt !== before) {
                vm.figuresEtag = result.etag || "";
                vm.figures = data;
                resolve(true);
                return;
              }
              schedule();
            })
            .catch(function () {
              schedule();
            });
        };
        schedule();
      });
    },
    referenceBands(figure) {
      let bands = figure.reference.bands;
      let out = [];
      for (let i = 0; i < bands.length - 1; i += 1) {
        out.push(
          bands[i].toLocaleString("en-US") + "–" +
          bands[i + 1].toLocaleString("en-US") + " g"
        );
      }
      return out;
    },
    referenceRows(figure) {
      let reference = figure.reference;
      return REFERENCE_ROWS.map(function (row) {
        return {
          label: row.label,
          values: reference[row.group][row.route].map(function (value) {
            return value.toFixed(row.digits);
          })
        };
      });
    },
    shown(figure) {
      if (!figure.variants) {
        return figure;
      }
      let key = this.variantKey(figure);
      let match = figure.variants.filter(function (option) {
        return option.key === key;
      });
      return match.length ? match[0] : figure.variants[0];
    },
    variantKey(figure) {
      return this.variantChoice[figure.id] || figure.variants[0].key;
    },
    filtersOf(figure) {
      return this.shown(figure).filters || figure.filters || [];
    },
    filterNoteOf(figure) {
      return this.shown(figure).filterNote || figure.filterNote || "";
    },
    count(value) {
      return typeof value === "number" ? value.toLocaleString("en-US") : "—";
    },
    selectVariant(figure, key) {
      this.variantChoice = Object.assign({}, this.variantChoice, { [figure.id]: key });
    },
    loadFigures() {
      let vm = this;
      getArchivedFigures(vm.figuresEtag)
        .then(function (result) {
          if (result.notModified) {
            vm.applyLiveFigures();
            return;
          }
          vm.figuresEtag = result.etag || "";
          vm.figures = result.data || { available: false, figures: [] };
          vm.applyLiveFigures();
        })
        .catch(function () {
          vm.figures = { available: false, figures: [] };
          vm.applyLiveFigures();
        });
    },
    applyLiveFigures() {
      let vm = this;
      fetchLiveFigures()
        .then(function (live) {
          if (!live || !live.available || !live.figures || !live.figures.length) {
            return;
          }
          let figures = (vm.figures.figures || []).slice();
          for (const entry of live.figures) {
            let at = figures.findIndex(function (figure) {
              return figure.id === entry.id;
            });
            if (at === -1) {
              figures.push(entry);
            } else {
              figures.splice(at, 1, entry);
            }
          }
          figures.sort(function (a, b) {
            return String(a.id).localeCompare(String(b.id));
          });
          vm.figures = Object.assign({}, vm.figures, {
            available: true,
            figures: figures
          });
        })
        .catch(function () {
        });
    },
    wide(figure) {
      let chart = this.shown(figure).chart;
      return !!(chart && WIDE_KINDS[chart.kind]);
    },
    setCanvas(id, element) {
      if (element) {
        this.canvases[id] = element;
      } else {
        delete this.canvases[id];
      }
    },
    destroyChart(id) {
      if (this.charts[id]) {
        this.charts[id].destroy();
        delete this.charts[id];
      }
    },
    drawCharts() {
      for (const figure of this.visibleFigures) {
        let view = this.shown(figure);
        let canvas = this.canvases[figure.id];
        let build = view.chart ? CHART_BUILDERS[view.chart.kind] : null;
        this.destroyChart(figure.id);
        if (!build || !canvas) {
          continue;
        }
        this.charts[figure.id] = new Chart(canvas, build(view.chart, view.key));
      }
    }
  }
};
</script>

<style scoped>
.stat-card {
  background-color: var(--m-surface);
  border: 1px solid var(--m-border-soft);
  border-radius: 4px;
  padding: 10px 14px;
  height: 100%;
}
.stat-label {
  font-size: 0.8rem;
  color: var(--m-ink-soft);
}
.stat-value {
  font-size: 1.8rem;
  font-weight: 600;
  color: var(--m-blue-ink);
  line-height: 1.2;
}
.stat-unit {
  font-size: 0.9rem;
  font-weight: 400;
  color: var(--m-ink-soft);
}
.stat-note {
  font-size: 0.7rem;
  color: var(--m-ink-faint);
}
.chart-card {
  background-color: var(--m-surface);
  border: 1px solid var(--m-border-soft);
  border-radius: 4px;
  padding: 10px 14px;
}
.chart-title {
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--m-blue-ink);
}
.chart-outer {
  position: relative;
  height: 320px;
}
.figure-card {
  display: flex;
  flex-direction: column;
}
.variant-picker {
  width: auto;
  flex: 0 0 auto;
}
.ref-wrap {
  position: relative;
  align-self: flex-start;
}
.ref-tag {
  display: inline-block;
  font-size: 0.7rem;
  line-height: 1.5;
  padding: 0 6px;
  border: 1px solid var(--m-border-soft);
  border-radius: 3px;
  color: var(--m-ink-soft);
  background-color: var(--m-surface);
}
.ref-wrap:hover .ref-tag,
.ref-wrap:focus-within .ref-tag {
  color: var(--m-blue-ink);
  border-color: var(--m-blue-ink);
}
.ref-pop {
  visibility: hidden;
  opacity: 0;
  transition: opacity 0.15s;
  position: absolute;
  top: 100%;
  left: 0;
  z-index: 1050;
  width: max-content;
  max-width: min(760px, calc(100vw - 32px));
  padding: 8px 10px;
  background-color: var(--m-surface);
  border: 1px solid var(--m-border-soft);
  border-radius: 4px;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.12);
}
.ref-wrap:hover .ref-pop,
.ref-wrap:focus-within .ref-pop {
  visibility: visible;
  opacity: 1;
}
.ref-pop-title {
  font-size: 0.72rem;
  color: var(--m-ink-soft);
  margin-bottom: 6px;
}
.ref-pop-scroll {
  overflow-x: auto;
}
.ref-table {
  font-size: 0.72rem;
  margin-bottom: 0;
}
.ref-table th,
.ref-table td {
  white-space: nowrap;
  padding: 2px 6px;
}
.ref-table thead th {
  font-weight: 600;
  color: var(--m-ink-soft);
}
.ref-row-label {
  font-weight: 400;
  white-space: normal;
  min-width: 9rem;
}
.figure-caption {
  white-space: pre-line;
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
.figure-filter-note {
  margin-top: 4px;
}
.text-xs {
  font-size: 0.75rem;
}
</style>
