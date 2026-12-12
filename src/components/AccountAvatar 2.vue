<template>
  <span class="avatar" :style="frameStyle">
    <img v-if="src" class="avatar-image" :src="src" alt="" draggable="false" @error="broken = true">
    <template v-else>{{ initial }}</template>
  </span>
</template>

<script>
import { avatarColor, avatarPreset } from "@shared/avatar";
import { avatarImage } from "@/data/avatarImages";

export default {
  name: "AccountAvatar",
  props: {
    avatarId: {
      type: String,
      default: ""
    },
    initial: {
      type: String,
      default: "?"
    },
    size: {
      type: Number,
      default: 30
    },
    uploadedImage: {
      type: String,
      default: ""
    }
  },
  data: function() {
    return {
      broken: false
    };
  },
  computed: {
    src: function() {
      if (this.broken) {
        return "";
      }
      const preset = avatarPreset(this.avatarId);
      if (preset.kind === "upload") {
        return this.uploadedImage;
      }
      return preset.kind === "image" ? avatarImage(preset.id) : "";
    },
    frameStyle: function() {
      return {
        width: this.size + "px",
        height: this.size + "px",
        backgroundColor: avatarColor(this.avatarId),
        fontSize: Math.round(this.size * 0.45) + "px"
      };
    }
  },
  watch: {
    avatarId: function() {
      this.broken = false;
    },
    uploadedImage: function() {
      this.broken = false;
    }
  }
};
</script>

<style scoped>
.avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  border-radius: 50%;
  overflow: hidden;
  color: #fff;
  font-weight: 500;
  line-height: 1;
  user-select: none;
}

.avatar-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
</style>
