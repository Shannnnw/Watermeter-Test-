<template>
  <div class="calc-om-backdrop" @click="$emit('close')">
    <div class="calc-om" @click.stop>
      <div class="calc-om-banner">非正式醫囑，請覆核再於北榮系統開立</div>
      <pn-order-grid
        :order="order"
        :products="products"
        :product="product"
        @update:product="$emit('update:product', $event)"
      />

      <div class="calc-om-warnings" v-if="order.warnings.length">
        <div v-for="message in order.warnings" :key="message">！ {{message}}</div>
      </div>

      <div class="calc-om-actions">
        <button type="button" class="btn btn-sm btn-primary" @click="copy">複製醫囑</button>
        <span class="calc-om-status">{{copyStatus}}</span>
      </div>
    </div>
  </div>
</template>

<script>
import orderText from "@shared/order/text";
import { copyToClipboard } from "@/services/orderService";
import { getCurrentUserId } from "@/services/authService";
import PnOrderGrid from "./PnOrderGrid";

export default {
  name: "pnOrderSheet",
  components: { PnOrderGrid },
  props: {
    order: { type: Object, required: true },
    products: { type: Array, required: true },
    product: { type: String, default: "" },
    context: { type: Object, default: function() { return {}; } }
  },
  emits: ["close", "update:product"],
  data: function() {
    return {
      copyStatus: "",
      copyTimer: null
    };
  },
  beforeUnmount: function() {
    clearTimeout(this.copyTimer);
  },
  methods: {
    copy: async function() {
      const vm = this;
      const context = Object.assign({ author: getCurrentUserId(), generatedAt: new Date() }, vm.context);
      const copied = await copyToClipboard(orderText.renderSheet(vm.order, context));
      vm.copyStatus = copied
        ? "已複製"
        : "複製失敗，請手動選取內容";
      clearTimeout(vm.copyTimer);
      vm.copyTimer = setTimeout(function() {
        vm.copyStatus = "";
      }, 4000);
    }
  }
};
</script>

<style scoped>
.calc-om-backdrop {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  overflow-y: auto;
  background-color: rgba(0, 0, 0, 0.3);
  z-index: 9999999;
}
.calc-om {
  position: relative;
  margin: 5vh auto;
  width: 80%;
  max-width: 760px;
  padding: 24px;
  background-color: var(--m-rose-pale);
  color: var(--m-ink);
  text-align: left;
  font-size: 14.4px;
  border-radius: 8px;
}
.calc-om-banner {
  margin-bottom: 8px;
  padding: 4px 10px;
  border-radius: 4px;
  background-color: rgb(139, 44, 44);
  color: #fff;
  font-size: 0.85em;
  letter-spacing: 0.5px;
}
.calc-om-warnings {
  margin-top: 12px;
  padding: 6px 10px;
  border-radius: 4px;
  background-color: rgba(255, 255, 255, 0.75);
  color: var(--m-clay);
  font-size: 0.85em;
}
.calc-om-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid rgba(0, 0, 0, 0.15);
}
.calc-om-status {
  color: var(--m-sage-deep);
  font-size: 0.85em;
}
</style>
