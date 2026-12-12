<template>
  <div class="formula-page p-3">
    <h4 class="mb-2">Feeding 營養成分表</h4>

    <h5 class="ps-1 mt-3">奶種</h5>
    <p class="ps-1 text-xs text-muted mb-1">
      水表的營養合計欄位是以這張表為基準，再用濃度線性調整。
      標 <span class="src-tag verified">✔</span> 有存公開成分表來源資訊，
      標 <span class="src-tag">！</span> 者為病房提供。
    </p>
    <table class="table table-sm formula-table">
      <thead>
        <tr>
          <th>奶種</th>
          <th class="text-end">kcal/ml</th>
          <th class="text-end">protein<br>g/100ml</th>
          <th>出處</th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="row in formulaTable"
          :key="row.key"
          :class="{'table-secondary text-muted':row.legacy}"
        >
          <td class="text-nowrap">
            <span class="src-tag" :class="{'verified':row.verified}">{{row.verified?'✔':'！'}}</span>
            {{row.label}}
          </td>
          <td class="text-end">{{row.kcalPerMl}}</td>
          <td class="text-end">
            {{row.proteinPer100ml}}
            <span
              class="text-xs text-muted"
              v-if="row.fortifierPacksPer100ml"
            >＋{{row.fortifierPacksPer100ml}} pack/100ml</span>
          </td>
          <td class="text-xs">{{row.source}}</td>
        </tr>
        <tr>
          <td class="text-nowrap">
            <span class="src-tag">！</span> 其他
          </td>
          <td class="text-end">{{fallbackFormula.kcalPerMl}}</td>
          <td class="text-end">{{fallbackFormula.proteinPer100ml}}</td>
          <td class="text-xs">對不到現有奶種品項時使用（與 HA1 同值），計算結果會標記非對應品項</td>
        </tr>
      </tbody>
    </table>

    <h5 class="ps-1 mt-3">母乳強化劑（HMF）</h5>
    <p class="ps-1 text-xs text-muted mb-1">
      全量＝每25ml一包、半量＝每50ml一包，水表上是填每餐幾包。
    </p>
    <table class="table table-sm formula-table">
      <thead>
        <tr>
          <th>廠牌</th>
          <th class="text-end">kcal/pk</th>
          <th class="text-end">protein g/pk</th>
          <th>出處</th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="row in fortifierTable"
          :key="row.key"
        >
          <td class="text-nowrap">
            <span class="src-tag" :class="{'verified':row.verified}">{{row.verified?'✔':'！'}}</span>
            {{row.label}}
            <span class="text-xs text-muted" v-if="row.isDefault">（預設）</span>
          </td>
          <td class="text-end">{{row.kcalPerPack}}</td>
          <td class="text-end">{{row.proteinPerPack}}</td>
          <td class="text-xs">{{row.source}}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<script>
import {
  formulaTable,
  fortifierTable,
  FALLBACK_FORMULA
} from "@shared/nutrition";

export default {
  name: "formulaTables",
  computed: {
    formulaTable() {
      return formulaTable();
    },
    fortifierTable() {
      return fortifierTable();
    },
    fallbackFormula() {
      return FALLBACK_FORMULA;
    }
  }
};
</script>

<style scoped>
.formula-page {
  height: 100%;
  overflow-y: auto;
}
.formula-table {
  font-size: 0.85rem;
}
.formula-table th {
  font-weight: 600;
  white-space: nowrap;
}
.src-tag {
  font-size: 0.75em;
  color: var(--m-clay);
}
.src-tag.verified {
  color: var(--m-sage-deep);
}
.text-xs {
  font-size: 0.75rem;
}
</style>
