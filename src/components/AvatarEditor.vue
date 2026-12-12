<template>
  <div class="avatar-editor">
    <input
      ref="file"
      class="visually-hidden"
      type="file"
      :accept="acceptTypes"
      @change="onFilePicked"
    >

    <template v-if="!source">
      <div class="editor-actions">
        <button type="button" class="editor-btn editor-btn-main" @click="openFilePicker">
          {{ hasImage ? "換一張圖片" : "上傳圖片" }}
        </button>
        <button
          type="button"
          class="editor-btn"
          v-if="hasImage"
          :disabled="busy"
          @click="remove"
        >移除</button>
      </div>
      <div class="editor-hint">JPG/PNG/WebP</div>
    </template>

    <template v-else>
      <div
        ref="frame"
        class="editor-frame"
        :style="{ width: frameSize + 'px', height: frameSize + 'px' }"
        @pointerdown="startDrag"
        @pointermove="onDrag"
        @pointerup="endDrag"
        @pointercancel="endDrag"
      >
        <img class="editor-source" :src="source" :style="imageStyle" alt="" draggable="false">
        <div class="editor-mask"></div>
      </div>

      <input
        class="editor-zoom"
        type="range"
        min="1"
        max="3"
        step="0.01"
        aria-label="縮放"
        :value="zoom"
        @input="onZoom"
      >

      <div class="editor-actions">
        <button type="button" class="editor-btn editor-btn-main" :disabled="busy" @click="save">
          {{ busy ? "儲存中…" : "儲存" }}
        </button>
        <button type="button" class="editor-btn" :disabled="busy" @click="cancel">取消</button>
      </div>
      <div class="editor-hint">拖曳移動、拉桿縮放</div>
    </template>

    <div class="editor-error" v-if="error">{{ error }}</div>
  </div>
</template>

<script>
import { AVATAR_IMAGE } from "@shared/avatar";
import { removeAvatarImage, uploadAvatarImage } from "@/services/authService";

const FRAME_SIZE = 168;

export default {
  name: "AvatarEditor",
  props: {
    hasImage: {
      type: Boolean,
      default: false
    }
  },
  emits: ["saved", "removed", "editing"],
  data: function() {
    return {
      source: "",
      naturalWidth: 0,
      naturalHeight: 0,
      zoom: 1,
      offsetX: 0,
      offsetY: 0,
      dragging: false,
      dragStartX: 0,
      dragStartY: 0,
      busy: false,
      error: "",
      frameSize: FRAME_SIZE
    };
  },
  computed: {
    acceptTypes: function() {
      return AVATAR_IMAGE.mimeTypes.join(",");
    },
    baseScale: function() {
      if (!this.naturalWidth || !this.naturalHeight) {
        return 1;
      }
      return FRAME_SIZE / Math.min(this.naturalWidth, this.naturalHeight);
    },
    drawWidth: function() {
      return this.naturalWidth * this.baseScale * this.zoom;
    },
    drawHeight: function() {
      return this.naturalHeight * this.baseScale * this.zoom;
    },
    imageStyle: function() {
      return {
        width: this.drawWidth + "px",
        height: this.drawHeight + "px",
        transform: `translate(${this.offsetX}px, ${this.offsetY}px)`
      };
    }
  },
  methods: {
    openFilePicker: function() {
      this.error = "";
      this.$refs.file.click();
    },
    onFilePicked: function(event) {
      const file = event.target.files && event.target.files[0];
      event.target.value = "";
      if (!file) {
        return;
      }
      if (AVATAR_IMAGE.mimeTypes.indexOf(file.type) === -1) {
        this.error = "只收 JPG、PNG 或 WebP";
        return;
      }
      if (file.size > AVATAR_IMAGE.maxSourceBytes) {
        this.error = `圖片太大（上限 ${Math.round(AVATAR_IMAGE.maxSourceBytes / 1024 / 1024)} MB）`;
        return;
      }
      this.loadSource(file);
    },
    loadSource: function(file) {
      let vm = this;
      const url = URL.createObjectURL(file);
      const image = new Image();
      image.onload = function() {
        vm.releaseSource();
        vm.source = url;
        vm.naturalWidth = image.naturalWidth;
        vm.naturalHeight = image.naturalHeight;
        vm.zoom = 1;
        vm.offsetX = (FRAME_SIZE - vm.drawWidth) / 2;
        vm.offsetY = (FRAME_SIZE - vm.drawHeight) / 2;
        vm.error = "";
        vm.$emit("editing", true);
      };
      image.onerror = function() {
        URL.revokeObjectURL(url);
        vm.error = "這個檔案讀不出來";
      };
      image.src = url;
    },
    releaseSource: function() {
      if (this.source) {
        URL.revokeObjectURL(this.source);
        this.source = "";
      }
    },
    clamp: function(value, size) {
      const min = FRAME_SIZE - size;
      if (min >= 0) {
        return min / 2;
      }
      return Math.min(0, Math.max(min, value));
    },
    startDrag: function(event) {
      this.dragging = true;
      this.dragStartX = event.clientX - this.offsetX;
      this.dragStartY = event.clientY - this.offsetY;
      if (event.target.setPointerCapture) {
        event.target.setPointerCapture(event.pointerId);
      }
    },
    onDrag: function(event) {
      if (!this.dragging) {
        return;
      }
      event.preventDefault();
      this.offsetX = this.clamp(event.clientX - this.dragStartX, this.drawWidth);
      this.offsetY = this.clamp(event.clientY - this.dragStartY, this.drawHeight);
    },
    endDrag: function() {
      this.dragging = false;
    },
    onZoom: function(event) {
      const next = Number(event.target.value);
      const previous = this.zoom || 1;
      const ratio = next / previous;
      const center = FRAME_SIZE / 2;
      const nextX = center - (center - this.offsetX) * ratio;
      const nextY = center - (center - this.offsetY) * ratio;
      this.zoom = next;
      this.offsetX = this.clamp(nextX, this.drawWidth);
      this.offsetY = this.clamp(nextY, this.drawHeight);
    },
    toDataUrl: function() {
      const ratio = AVATAR_IMAGE.size / FRAME_SIZE;
      const canvas = document.createElement("canvas");
      canvas.width = AVATAR_IMAGE.size;
      canvas.height = AVATAR_IMAGE.size;

      const context = canvas.getContext("2d");
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.imageSmoothingQuality = "high";
      context.drawImage(
        this.$refs.frame.querySelector(".editor-source"),
        this.offsetX * ratio,
        this.offsetY * ratio,
        this.drawWidth * ratio,
        this.drawHeight * ratio
      );

      return canvas.toDataURL(AVATAR_IMAGE.outputMime, AVATAR_IMAGE.outputQuality);
    },
    save: function() {
      if (this.busy) {
        return;
      }

      let vm = this;
      let dataUrl;
      try {
        dataUrl = vm.toDataUrl();
      } catch (error) {
        vm.error = "這張圖轉不出來，換一張試試";
        return;
      }

      vm.busy = true;
      vm.error = "";
      uploadAvatarImage(dataUrl)
        .then(function() {
          vm.busy = false;
          vm.reset();
          vm.$emit("saved");
        })
        .catch(function(error) {
          vm.busy = false;
          vm.error = error && error.status
            ? "沒有存成功：" + error.message
            : "沒有存成功，請檢查網路連線";
        });
    },
    remove: function() {
      if (this.busy) {
        return;
      }

      let vm = this;
      vm.busy = true;
      vm.error = "";
      removeAvatarImage()
        .then(function() {
          vm.busy = false;
          vm.$emit("removed");
        })
        .catch(function(error) {
          vm.busy = false;
          vm.error = error && error.status
            ? "沒有移除成功：" + error.message
            : "沒有移除成功，請檢查網路連線";
        });
    },
    cancel: function() {
      this.reset();
      this.error = "";
    },
    reset: function() {
      this.releaseSource();
      this.naturalWidth = 0;
      this.naturalHeight = 0;
      this.zoom = 1;
      this.offsetX = 0;
      this.offsetY = 0;
      this.$emit("editing", false);
    }
  },
  beforeUnmount: function() {
    this.releaseSource();
  }
};
</script>

<style scoped>
.avatar-editor {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

.editor-frame {
  position: relative;
  overflow: hidden;
  border-radius: 50%;
  background-color: var(--m-surface-alt);
  cursor: grab;
  touch-action: none;
}

.editor-frame:active {
  cursor: grabbing;
}

.editor-source {
  position: absolute;
  top: 0;
  left: 0;
  max-width: none;
  transform-origin: top left;
  user-select: none;
  -webkit-user-drag: none;
}

.editor-mask {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.15);
  pointer-events: none;
}

.editor-zoom {
  width: 80%;
  accent-color: var(--m-blue-deep);
}

.editor-actions {
  display: flex;
  gap: 8px;
}

.editor-btn {
  padding: 4px 12px;
  border: 1px solid var(--m-border);
  border-radius: 999px;
  background-color: var(--m-surface);
  color: var(--m-ink);
  font-size: 12px;
  cursor: pointer;
}

.editor-btn:hover:not(:disabled) {
  background-color: var(--m-surface-alt);
}

.editor-btn:disabled {
  opacity: 0.5;
  cursor: default;
}

.editor-btn-main {
  border-color: var(--m-blue-deep);
  background-color: var(--m-blue-pale);
  color: var(--m-blue-ink);
}

.editor-hint {
  font-size: 11px;
  color: var(--m-ink-soft);
}

.editor-error {
  font-size: 11px;
  color: var(--alert-red-ink);
  text-align: center;
}
</style>
