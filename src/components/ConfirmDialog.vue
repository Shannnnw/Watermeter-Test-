<template>
  <div class="confirm-modal" @click="answer(false)" @keydown.esc="answer(false)">
    <div class="confirm-panel" role="alertdialog" aria-modal="true" :aria-label="message" @click.stop>
      <div class="confirm-message">{{ message }}</div>
      <div class="confirm-actions">
        <button type="button" class="btn btn-sm btn-danger" @click="answer(true)">{{ yesLabel }}</button>
        <button type="button" class="btn btn-sm btn-outline-secondary" ref="no" @click="answer(false)">{{ noLabel }}</button>
      </div>
    </div>
  </div>
</template>

<script>
export default {
  name: "ConfirmDialog",
  props: {
    message: { type: String, required: true },
    yesLabel: { type: String, default: "是" },
    noLabel: { type: String, default: "否" },
    onAnswer: { type: Function, required: true }
  },
  methods: {
    answer(value) {
      this.onAnswer(value);
    }
  },
  mounted() {
    this.$refs.no.focus();
  }
};
</script>

<style scoped>
.confirm-modal {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background-color: rgba(0, 0, 0, 0.35);
  z-index: 9999999;
}
.confirm-panel {
  position: relative;
  margin: auto;
  top: 30%;
  width: 92%;
  max-width: 360px;
  padding: 16px;
  background-color: var(--m-surface);
  border-radius: 8px;
}
.confirm-message {
  margin-bottom: 16px;
}
.confirm-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
.confirm-actions .btn {
  min-width: 64px;
}
</style>
