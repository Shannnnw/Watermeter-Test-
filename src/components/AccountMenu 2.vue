<template>
  <div class="account-menu" v-if="user">
    <button
      type="button"
      class="account-trigger"
      :class="{ 'is-open': open }"
      :title="accountId"
      :aria-label="'帳號 ' + accountId"
      aria-haspopup="dialog"
      :aria-expanded="open ? 'true' : 'false'"
      @click="toggle"
    >
      <AccountAvatar
        :avatar-id="avatarId"
        :initial="initial"
        :size="30"
        :uploaded-image="uploadedImage"
      />
    </button>

    <div class="account-panel" v-if="open" role="dialog" aria-label="帳號">
      <button type="button" class="btn-close account-close" aria-label="關閉" @click="close"></button>

      <div class="account-identity">
        <div class="identity-avatar">
          <AccountAvatar
            :avatar-id="avatarId"
            :initial="initial"
            :size="68"
            :uploaded-image="uploadedImage"
          />
          <button
            type="button"
            class="avatar-edit"
            :aria-label="picking ? '收起頭像選項' : '更換頭像'"
            :aria-expanded="picking ? 'true' : 'false'"
            @click="togglePicker"
          >
            <svg viewBox="0 0 16 16" width="11" height="11" aria-hidden="true">
              <path
                fill="currentColor"
                d="M12.1 1.6a1.4 1.4 0 0 1 2 0l.3.3a1.4 1.4 0 0 1 0 2l-.9.9-2.3-2.3.9-.9zM10.4 3.3l2.3 2.3-6.6 6.6-2.9.6.6-2.9 6.6-6.6z"
              />
            </svg>
          </button>
        </div>
        <div class="account-id">{{ accountId }}</div>
        <div class="account-role-chip">{{ roleLabel }}</div>
      </div>

      <div class="avatar-picker" v-if="picking">
        <template v-if="!editingImage">
          <div class="picker-title">選一個頭像</div>
          <div class="picker-options">
            <button
              v-for="preset in options"
              :key="preset.id"
              type="button"
              class="picker-option"
              :class="{ 'is-current': preset.id === avatarId, 'is-saving': preset.id === saving }"
              :title="preset.label"
              :aria-label="preset.label"
              :aria-pressed="preset.id === avatarId ? 'true' : 'false'"
              @click="pick(preset.id)"
            >
              <AccountAvatar
                :avatar-id="preset.id"
                :initial="initial"
                :size="34"
                :uploaded-image="uploadedImage"
              />
            </button>
          </div>
          <div class="picker-error" v-if="error">{{ error }}</div>
        </template>

        <div class="picker-divider" v-if="!editingImage"></div>

        <AvatarEditor
          :has-image="Boolean(uploadedImage)"
          @editing="editingImage = $event"
          @saved="onImageSaved"
          @removed="onImageRemoved"
        />
      </div>

      <div class="account-rows">
        <div class="account-row">
          <span class="row-icon" aria-hidden="true">
            <svg viewBox="0 0 16 16" width="15" height="15">
              <path
                fill="currentColor"
                d="M8 1 3 3v4.2c0 3 2.1 5.8 5 6.8 2.9-1 5-3.8 5-6.8V3L8 1zm0 1.6 3.5 1.4v3.2c0 2.3-1.5 4.4-3.5 5.3-2-.9-3.5-3-3.5-5.3V4L8 2.6z"
              />
            </svg>
          </span>
          <span class="row-body">
            <span class="row-label">帳號權限</span>
            <span class="row-note">{{ roleNote }}</span>
          </span>
          <span class="row-value">{{ roleLabel }}</span>
        </div>

        <button type="button" class="account-row account-row-action" @click="logout">
          <span class="row-icon" aria-hidden="true">
            <svg viewBox="0 0 16 16" width="15" height="15">
              <path
                fill="currentColor"
                d="M6.5 2h-3A1.5 1.5 0 0 0 2 3.5v9A1.5 1.5 0 0 0 3.5 14h3v-1.2h-3a.3.3 0 0 1-.3-.3v-9c0-.2.1-.3.3-.3h3V2zm3.4 2.1-.9.9 1.9 1.9H6v1.2h4.9L9 10l.9.9L13.3 7.5 9.9 4.1z"
              />
            </svg>
          </span>
          <span class="row-body">
            <span class="row-label">登出</span>
          </span>
        </button>
      </div>
    </div>
  </div>
</template>

<script>
import AccountAvatar from "@/components/AccountAvatar";
import AvatarEditor from "@/components/AvatarEditor";
import {
  AVATAR_PRESETS,
  UPLOAD_AVATAR_ID,
  accountName,
  avatarInitial,
  avatarPreset,
  resolveAvatarId
} from "@shared/avatar";
import {
  getAvatarImage,
  isAdminUser,
  isReadOnlyUser,
  loadAvatarImage,
  onAvatarImageChanged,
  updateAvatar
} from "@/services/authService";

const ROLE_TEXT = {
  admin: { label: "管理員", note: "可編輯，並可取回、刪除出院超過七天的封存病人" },
  read_write: { label: "可編輯", note: "可新增與修改水表資料" },
  read_only: { label: "唯讀", note: "只能檢視，不能修改資料" }
};

export default {
  name: "AccountMenu",
  components: {
    AccountAvatar,
    AvatarEditor
  },
  props: {
    user: {
      type: Object,
      default: null
    }
  },
  emits: ["logout"],
  data: function() {
    return {
      open: false,
      picking: false,
      uploadedImage: getAvatarImage(),
      editingImage: false,
      saving: "",
      error: "",
      unsubscribeImage: null
    };
  },
  computed: {
    options: function() {
      const list = AVATAR_PRESETS.slice();
      if (this.uploadedImage) {
        list.unshift(avatarPreset(UPLOAD_AVATAR_ID));
      }
      return list;
    },
    accountId: function() {
      return accountName(this.user && this.user.email);
    },
    initial: function() {
      return avatarInitial(this.accountId);
    },
    avatarId: function() {
      return resolveAvatarId(this.user && this.user.avatar);
    },
    roleKey: function() {
      if (isReadOnlyUser(this.user)) {
        return "read_only";
      }
      return isAdminUser(this.user) ? "admin" : "read_write";
    },
    roleLabel: function() {
      return ROLE_TEXT[this.roleKey].label;
    },
    roleNote: function() {
      return ROLE_TEXT[this.roleKey].note;
    }
  },
  watch: {
    user: function(next, previous) {
      const nextId = next ? next.id : "";
      const previousId = previous ? previous.id : "";
      if (nextId !== previousId) {
        this.close();
        this.syncImageIfNeeded();
      }
    }
  },
  methods: {
    toggle: function() {
      if (this.open) {
        this.close();
      } else {
        this.open = true;
      }
    },
    close: function() {
      this.open = false;
      this.picking = false;
      this.editingImage = false;
      this.error = "";
    },
    togglePicker: function() {
      this.picking = !this.picking;
      this.error = "";
      if (this.picking) {
        this.syncImage();
      }
    },
    syncImageIfNeeded: function() {
      if (this.user && this.user.avatar === UPLOAD_AVATAR_ID) {
        this.syncImage();
      }
    },
    syncImage: function() {
      let vm = this;
      loadAvatarImage().catch(function() {
        vm.uploadedImage = getAvatarImage();
      });
    },
    onImageSaved: function() {
      this.picking = false;
      this.error = "";
    },
    onImageRemoved: function() {
      this.error = "";
    },
    pick: function(id) {
      if (this.saving) {
        return;
      }
      if (id === this.avatarId) {
        this.picking = false;
        return;
      }

      let vm = this;
      vm.saving = id;
      vm.error = "";
      updateAvatar(id)
        .then(function() {
          vm.saving = "";
          vm.picking = false;
        })
        .catch(function(error) {
          vm.saving = "";
          vm.error = error && error.status
            ? "頭像沒有存成功：" + error.message
            : "頭像沒有存成功，請檢查網路連線";
        });
    },
    logout: function() {
      this.close();
      this.$emit("logout");
    },
    onDocumentClick: function(event) {
      if (this.open && this.$el && !this.$el.contains(event.target)) {
        this.close();
      }
    },
    onKeydown: function(event) {
      if (this.open && event.key === "Escape") {
        this.close();
      }
    }
  },
  mounted: function() {
    let vm = this;
    document.addEventListener("click", this.onDocumentClick);
    document.addEventListener("keydown", this.onKeydown);
    this.unsubscribeImage = onAvatarImageChanged(function(image) {
      vm.uploadedImage = image;
    });
    this.syncImageIfNeeded();
  },
  beforeUnmount: function() {
    document.removeEventListener("click", this.onDocumentClick);
    document.removeEventListener("keydown", this.onKeydown);
    if (this.unsubscribeImage) {
      this.unsubscribeImage();
    }
  }
};
</script>

<style scoped>
.account-menu {
  --account-inset: 20px;
  position: relative;
  display: flex;
  align-items: center;
  height: 100%;
  padding-right: var(--account-inset);
}

.account-trigger {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  background: none;
  border-radius: 50%;
  cursor: pointer;
  box-shadow: 0 0 0 0 rgba(0, 0, 0, 0);
  transition: box-shadow 0.15s;
}

.account-trigger:hover,
.account-trigger:focus-visible {
  box-shadow: 0 0 0 4px rgba(0, 0, 0, 0.08);
  outline: none;
}

.account-trigger.is-open {
  box-shadow: 0 0 0 4px rgba(0, 0, 0, 0.14);
}

.account-panel {
  position: absolute;
  top: calc(100% + 6px);
  right: var(--account-inset);
  width: 292px;
  padding: 10px 0 8px;
  background-color: var(--m-surface);
  border: 1px solid var(--m-border-soft);
  border-radius: 16px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.18);
  color: var(--m-ink);
  text-align: center;
  cursor: default;
}

.account-close {
  position: absolute;
  top: 8px;
  right: 10px;
  padding: 0;
  width: 12px;
  height: 12px;
  opacity: 0.4;
}

.account-close:hover {
  opacity: 0.8;
}

.account-identity {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 10px 16px 12px;
}

.identity-avatar {
  position: relative;
  display: flex;
}

.avatar-edit {
  position: absolute;
  right: -2px;
  bottom: -2px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  padding: 0;
  border: 1px solid var(--m-border);
  border-radius: 50%;
  background-color: var(--m-surface);
  color: var(--m-ink);
  cursor: pointer;
}

.avatar-edit:hover {
  background-color: var(--m-surface-alt);
}

.account-id {
  font-size: 15px;
  font-weight: 500;
  word-break: break-all;
}

.account-role-chip {
  font-size: 11px;
  line-height: 1;
  padding: 3px 8px;
  border-radius: 999px;
  background-color: var(--m-blue-pale);
  color: var(--m-blue-ink);
}

.avatar-picker {
  margin: 0 12px 8px;
  padding: 8px;
  border-radius: 12px;
  background-color: var(--m-panel);
}

.picker-title {
  font-size: 11px;
  color: var(--m-ink-soft);
  margin-bottom: 6px;
}

.picker-options {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
}

.picker-option {
  display: flex;
  padding: 0;
  border: 0;
  background: none;
  border-radius: 50%;
  cursor: pointer;
  box-shadow: 0 0 0 0 var(--m-ink);
  transition: box-shadow 0.15s;
}

.picker-option:hover {
  box-shadow: 0 0 0 2px var(--m-ink-faint);
}

.picker-option.is-current {
  box-shadow: 0 0 0 2px var(--m-panel), 0 0 0 4px var(--m-ink);
}

.picker-option.is-saving {
  opacity: 0.5;
  cursor: progress;
}

.picker-divider {
  height: 1px;
  margin: 8px 4px;
  background-color: var(--m-border-soft);
}

.picker-error {
  margin-top: 6px;
  font-size: 11px;
  color: var(--alert-red-ink);
}

.account-rows {
  border-top: 1px solid var(--m-border-soft);
  padding-top: 6px;
  margin-top: 2px;
}

.account-row {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 8px 16px;
  border: 0;
  background: none;
  text-align: left;
  color: var(--m-ink);
}

.account-row-action {
  cursor: pointer;
}

.account-row-action:hover {
  background-color: var(--m-surface-alt);
}

.row-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 20px;
  color: var(--m-ink-soft);
}

.row-body {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-width: 0;
}

.row-label {
  font-size: 13px;
}

.row-note {
  font-size: 11px;
  color: var(--m-ink-soft);
}

.row-value {
  flex: 0 0 auto;
  font-size: 12px;
  color: var(--m-ink-soft);
}
</style>
