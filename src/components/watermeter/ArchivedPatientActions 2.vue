<template>
  <span>
    <router-link
      class="btn btn-sm btn-outline-secondary me-1"
      :to="'/watermeter/archived/pkey/' + patient.pkey"
    >瀏覽</router-link>
    <button
      type="button"
      class="btn btn-sm btn-outline-primary me-1"
      v-if="canWrite && !readOnly"
      :disabled="restoring === patient.pkey"
      @click="$emit('restore', patient)"
    >{{ restoring === patient.pkey ? '取回中…' : '取回' }}</button>
    <button
      type="button"
      class="btn btn-sm btn-outline-danger"
      v-if="canWrite && !readOnly"
      :disabled="removing === patient.pkey"
      @click="$emit('remove', patient)"
    >{{ removing === patient.pkey ? '刪除中…' : '刪除' }}</button>
  </span>
</template>

<script>
export default {
  name: "archivedPatientActions",
  props: {
    patient: Object,
    canWrite: Boolean,
    readOnly: Boolean,
    restoring: String,
    removing: String
  },
  emits: ["restore", "remove"]
};
</script>
