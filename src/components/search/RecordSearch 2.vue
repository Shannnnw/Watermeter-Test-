<template>
  <div class="record-search-page">
    <div ref="scroller" class="record-search">
      <div class="page-head">
        <h4 class="mb-0">搜尋</h4>
      </div>

      <div v-if="metaError" class="alert alert-danger py-2 px-3 text-xs mb-0">{{ metaError }}</div>

      <search-filters
        :fields="fields"
        :steps="steps"
        :steps-loading="stepsLoading"
        :steps-error="stepsError"
        :applied-filters="applied"
        @change="scheduleSteps"
        @apply="apply"
        @clear="clearAll"
      />

      <search-results
        :fields="fields"
        :result="result"
        :applied-filters="applied"
        :loading="loading"
        :error="error"
        :exporting="exporting"
        @sort="changeSort"
        @limit="changeLimit"
        @page="changePage"
        @export="exportCsv"
      />
    </div>
  </div>
</template>

<script>
import SearchFilters from "./SearchFilters";
import SearchResults from "./SearchResults";
import { fetchAnalyticsFields } from "@/services/analyticsService";
import { fetchSearchExport, fetchSearchRecords, fetchSearchSteps } from "@/services/searchService";
import { FILE_NAME, buildCsv, scopeText } from "@shared/searchExport";

const STEPS_DELAY_MS = 350;

function emptyResult() {
  return {
    rows: [],
    cohort: { records: 0, patients: 0 },
    sort: "year_desc",
    sorts: [],
    limit: 50,
    offset: 0
  };
}

export default {
  name: "recordSearch",
  components: {
    SearchFilters,
    SearchResults
  },
  data() {
    return {
      fields: [],
      metaError: "",
      population: null,
      steps: [],
      stepsLoading: false,
      stepsError: "",
      applied: [],
      sort: "year_desc",
      limit: 50,
      offset: 0,
      result: emptyResult(),
      loading: false,
      error: "",
      exporting: false,
      stepsTimer: null,
      stepsSeq: 0,
      recordsSeq: 0
    };
  },
  mounted() {
    this.load();
  },
  beforeUnmount() {
    clearTimeout(this.stepsTimer);
  },
  methods: {
    scopeText,
    async load() {
      this.fetchRecords();
      try {
        const meta = await fetchAnalyticsFields();
        this.fields = meta.fields || [];
      } catch (error) {
        this.metaError = error.message || "讀不到篩選欄位";
        this.fetchSteps([]);
      }
    },
    scheduleSteps(filters) {
      clearTimeout(this.stepsTimer);
      this.stepsTimer = setTimeout(() => this.fetchSteps(filters), STEPS_DELAY_MS);
    },
    async fetchSteps(filters) {
      const seq = ++this.stepsSeq;
      this.stepsLoading = true;
      try {
        const data = await fetchSearchSteps(filters);
        if (seq !== this.stepsSeq) {
          return;
        }
        this.steps = data.steps || [];
        this.population = data.population || null;
        this.stepsError = "";
      } catch (error) {
        if (seq === this.stepsSeq) {
          this.stepsError = error.message || "筆數計算失敗";
        }
      } finally {
        if (seq === this.stepsSeq) {
          this.stepsLoading = false;
        }
      }
    },
    revealResults() {
      const scroller = this.$refs.scroller;
      const card = scroller && scroller.querySelector(".results-card");
      if (!card) {
        return;
      }
      const box = scroller.getBoundingClientRect();
      const top = card.getBoundingClientRect().top;
      if (top < box.top || top > box.bottom - 120) {
        scroller.scrollTop += top - box.top - 8;
      }
    },
    async fetchRecords(reveal) {
      const seq = ++this.recordsSeq;
      this.loading = true;
      this.error = "";
      try {
        const data = await fetchSearchRecords({
          filters: this.applied,
          sort: this.sort,
          limit: this.limit,
          offset: this.offset
        });
        if (seq !== this.recordsSeq) {
          return;
        }
        this.result = data;
        this.sort = data.sort;
        this.limit = data.limit;
        this.offset = data.offset;
        if (reveal) {
          this.$nextTick(this.revealResults);
        }
      } catch (error) {
        if (seq === this.recordsSeq) {
          this.error = error.message || "查詢失敗";
        }
      } finally {
        if (seq === this.recordsSeq) {
          this.loading = false;
        }
      }
    },
    apply(filters) {
      this.applied = filters;
      this.offset = 0;
      this.fetchRecords(true);
    },
    clearAll() {
      this.applied = [];
      this.offset = 0;
      this.fetchRecords(true);
    },
    changeSort(sort) {
      this.sort = sort;
      this.offset = 0;
      this.fetchRecords(false);
    },
    changeLimit(limit) {
      this.limit = limit;
      this.offset = 0;
      this.fetchRecords(true);
    },
    changePage(offset) {
      this.offset = offset;
      this.fetchRecords(true);
    },
    async exportCsv() {
      if (this.exporting) {
        return;
      }
      this.exporting = true;
      try {
        const data = await fetchSearchExport({ filters: this.applied, sort: this.sort });
        const csv = buildCsv({ fields: this.fields, result: data, generatedAt: new Date().toISOString() });
        const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = FILE_NAME;
        link.click();
        URL.revokeObjectURL(url);
      } catch (error) {
        this.error = error.message || "匯出失敗";
      } finally {
        this.exporting = false;
      }
    }
  }
};
</script>

<style scoped>
.record-search-page {
  display: flex;
  flex-direction: column;
  min-height: 0;
}
.record-search {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px 16px 12px;
  overflow-y: auto;
}
.record-search > * {
  flex: 0 0 auto;
}
.page-head {
  display: flex;
  align-items: baseline;
  gap: 14px;
  flex-wrap: wrap;
  flex: 0 0 auto;
}
.scope-note {
  font-size: 0.8rem;
  color: var(--m-ink-soft);
}
.text-xs {
  font-size: 0.75rem;
}
</style>

<style>
.record-search::-webkit-scrollbar,
.record-search ::-webkit-scrollbar {
  width: 0.6em;
  height: 0.6em;
}
.record-search::-webkit-scrollbar-thumb,
.record-search ::-webkit-scrollbar-thumb {
  border-radius: 5px;
  background-color: var(--m-mauve-deep);
}
.record-search::-webkit-scrollbar-thumb:hover,
.record-search ::-webkit-scrollbar-thumb:hover {
  background-color: var(--m-mauve-ink);
}
.record-search::-webkit-scrollbar-track,
.record-search ::-webkit-scrollbar-track {
  border-radius: 5px;
  background-color: var(--m-surface-alt);
}
</style>
