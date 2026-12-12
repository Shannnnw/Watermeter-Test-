<template>
  <div class="calc-og" :class="{'calc-og-compact': compact}">
    <div class="calc-og-title">
      <span class="fw-bold">{{order.label}}</span> , 總體積: <span class="fw-bold">{{show(order.totalMl)}}</span> ml
    </div>

    <div class="calc-og-grid">
      <div class="calc-og-sec">1. TPN Solution:</div>
      <div></div>
      <div class="calc-og-name">Infusion rate</div>
      <div class="calc-og-box">{{show(order.rateMlPerHour)}}</div>
      <div class="calc-og-unit">ml/hr</div>

      <div class="calc-og-name">Admin Route</div>
      <div class="calc-og-box calc-og-span">{{order.route}}</div>
      <div class="calc-og-rest"></div>

      <template v-for="(pair, index) in pairs" :key="index">
        <template v-if="pair.left">
          <div class="calc-og-name">
            <select
              v-if="pair.left.select"
              class="calc-og-select"
              :value="product"
              @change="$emit('update:product', $event.target.value)"
            >
              <option v-for="item in products" :key="item.key" :value="item.key">{{item.label}}</option>
            </select>
            <template v-else>{{pair.left.entry.label}}</template>
          </div>
          <div class="calc-og-box">{{pair.left.entry.display}}</div>
          <div class="calc-og-unit">{{pair.left.entry.unit}}</div>
        </template>
        <div v-else class="calc-og-half"></div>
        <div></div>
        <template v-if="pair.right">
          <div class="calc-og-name">{{pair.right.label}}</div>
          <div class="calc-og-box">{{pair.right.display}}</div>
          <div class="calc-og-unit">{{pair.right.unit}}</div>
        </template>
        <div v-else class="calc-og-half"></div>
      </template>

      <div class="calc-og-sec calc-og-full">2. Lipid:</div>
      <div class="calc-og-name">{{order.lipid.label}}</div>
      <div class="calc-og-box">{{show(order.lipid.ml)}}</div>
      <div class="calc-og-unit">ml</div>
      <div></div>
      <div class="calc-og-name">Infusion rate</div>
      <div class="calc-og-box">{{show(order.lipid.rateMlPerHour)}}</div>
      <div class="calc-og-unit">ml/hr</div>

      <div class="calc-og-sec calc-og-full">3.</div>

      <div class="calc-og-name">4. Total TPN calorie</div>
      <div class="calc-og-box">{{show(order.totalKcal)}}</div>
      <div class="calc-og-unit">Kcal/day</div>
      <div></div>
      <div class="calc-og-name">Total TPN fluid</div>
      <div class="calc-og-box">{{show(order.totalFluidMl)}}</div>
      <div class="calc-og-unit">ml/day</div>
    </div>
  </div>
</template>

<script>
export default {
  name: "pnOrderGrid",
  props: {
    order: { type: Object, required: true },
    products: { type: Array, required: true },
    product: { type: String, default: "" },
    compact: { type: Boolean, default: false }
  },
  emits: ["update:product"],
  computed: {
    pairs: function() {
      const left = [{ select: true, entry: this.order.aminoAcid }].concat(
        this.order.left.map(function(entry) { return { entry: entry }; })
      );
      const right = this.order.right;
      const count = Math.max(left.length, right.length);
      const pairs = [];
      for (let i = 0; i < count; i += 1) {
        pairs.push({ left: left[i] || null, right: right[i] || null });
      }
      return pairs;
    }
  },
  methods: {
    show: function(value) {
      if (typeof value !== "number") return value;
      return value > 0 ? String(value) : "";
    }
  }
};
</script>

<style scoped>
.calc-og-title {
  padding: 6px 0 6px 24px;
  color: black;
  font-size: 1.2rem;
}
.calc-og-grid {
  display: grid;
  grid-template-columns: max-content 100px 50px 28px max-content 100px 58px;
  row-gap: 8px;
  align-items: center;
  padding-left: 24px;
  margin-top: 8px;
}
.calc-og-sec {
  grid-column: span 3;
  font-weight: 600;
  padding-top: 6px;
}
.calc-og-full { grid-column: 1 / -1; }
.calc-og-half { grid-column: span 3; }
.calc-og-rest { grid-column: span 4; }
.calc-og-span { grid-column: span 2; }
.calc-og-name {
  padding-right: 12px;
  white-space: nowrap;
}
.calc-og-box {
  height: 24px;
  line-height: 22px;
  padding-left: 5px;
  background-color: white;
  border: grey solid 1px;
  border-radius: 3px;
  white-space: nowrap;
  overflow: hidden;
}
.calc-og-unit {
  padding-left: 4px;
  white-space: nowrap;
}
.calc-og-select {
  -webkit-appearance: none;
  appearance: none;
  font: inherit;
  color: inherit;
  height: 24px;
  line-height: 22px;
  padding: 0 22px 0 5px;
  border: grey solid 1px;
  border-radius: 3px;
  background: #fff url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='8' height='5' viewBox='0 0 8 5'%3E%3Cpath d='M0 0l4 5 4-5z' fill='%23666'/%3E%3C/svg%3E") no-repeat right 7px center;
  cursor: pointer;
}

.calc-og-compact {
  font-size: 10.5px;
}
.calc-og-compact .calc-og-title {
  padding: 0 0 4px;
  font-size: 13px;
}
.calc-og-compact .calc-og-grid {
  grid-template-columns:
    minmax(0, max-content) minmax(min-content, 1fr) minmax(0, max-content) minmax(5px, 1fr)
    minmax(0, max-content) minmax(min-content, 1fr) minmax(0, max-content);
  row-gap: 3px;
  padding-left: 0;
  margin-top: 0;
}
.calc-og-compact .calc-og-sec { padding-top: 2px; }
.calc-og-compact .calc-og-name {
  padding-right: 6px;
  overflow: hidden;
  text-overflow: ellipsis;
}
.calc-og-compact .calc-og-box {
  min-width: 32px;
  height: 17px;
  line-height: 15px;
  padding: 0 3px;
  border-color: #9a9a9a;
  border-radius: 2px;
  font-variant-numeric: tabular-nums;
}
.calc-og-compact .calc-og-unit { padding-left: 3px; color: var(--m-ink-soft); }
.calc-og-compact .calc-og-select {
  max-width: 100%;
  height: 17px;
  line-height: 15px;
  padding: 0 15px 0 3px;
  border-color: #9a9a9a;
  border-radius: 2px;
  background-position: right 4px center;
}
</style>
