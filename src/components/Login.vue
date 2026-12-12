<template>
  <div class="login">
    <div class="login-scroll">
      <form class="login-card" @submit.prevent="signIn">
        <img class="login-logo" src="/static/logo-blue.png" alt="">
        <h1 class="login-title">LOGIN</h1>

        <template v-if="!handoff">
          <div class="shared-account">
            <div class="shared-label">共用帳號<span class="slash">/</span>密碼</div>
            <div class="shared-value">vghtpe_user<span class="slash">/</span>1qaz@WSX</div>
          </div>

          <div class="login-divider"></div>
        </template>

        <div class="login-field">
          <label for="login-account">帳號</label>
          <input
            id="login-account"
            ref="account"
            type="text"
            name="username"
            autocomplete="username"
            autocapitalize="none"
            spellcheck="false"
            v-model="email"
            @keydown.enter="focusPassword"
          >
        </div>
        <div class="login-field">
          <label for="login-password">密碼</label>
          <input
            id="login-password"
            ref="password"
            type="password"
            name="password"
            autocomplete="current-password"
            v-model="password"
          >
        </div>

        <div class="login-error" v-if="error" role="alert">
          <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
            <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" stroke-width="1.5" />
            <path d="M8 4.3v4.6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
            <circle cx="8" cy="11.4" r="0.95" fill="currentColor" />
          </svg>
          {{ error }}
        </div>

        <button type="submit" class="login-submit">LOGIN</button>
        <!-- <router-link to="/signup">create account</router-link> -->
      </form>
    </div>
  </div>
</template>

<script>
/* eslint-disable */
import { signIn } from '@/services/authService'
export default {
  name: "login",
  data: function() {
    return {
      email: "",
      password: "",
      error: ""
    };
  },
  computed: {
    handoff: function() {
      return this.$route.meta.handoff === true;
    }
  },
  methods: {
    redirectTarget: function() {
      const target = this.$route.query.redirect;
      if (typeof target !== "string" || !target.startsWith("/") || target.startsWith("//")) return "/watermeter";
      if (/^\/login2?(\?|$)/.test(target)) return "/watermeter";
      return target;
    },
    focusPassword: function(event) {
      if (event.isComposing || event.keyCode === 229) return;
      event.preventDefault();
      this.$refs.password.focus();
    },
    signIn: function() {
      let vm = this;
      vm.email = vm.$refs.account.value;
      vm.password = vm.$refs.password.value;
      vm.error = "";
      signIn(vm.email, vm.password, { handoff: vm.handoff })
        .then(
          user => {
            vm.$router.replace(vm.redirectTarget());
          },
          function(err) {
            console.log("err", err);
            if (err && err.status === 401) {
              vm.error = "帳號或密碼錯誤";
            } else if (err && err.status) {
              vm.error = "登入失敗，請稍後再試（" + err.status + "）";
            } else {
              vm.error = "無法連線到伺服器，請稍後再試";
            }
          }
        );
    }
  }
};
</script>

<style scoped>
.login {
  display: flex;
  flex-direction: column;
}

.login-scroll {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  padding: 24px 16px calc(24px + 8vh);
}

.login-card {
  width: 100%;
  max-width: 380px;
  margin: auto;
  padding: 32px 36px 34px;
  background-color: #fff;
  border: 1px solid var(--m-border-soft);
  border-radius: 0px;
  box-shadow: 0 10px 10px rgba(0, 0, 0, 0.07)/*, 0 1px 3px rgba(0, 0, 0, 0.05)*/;
}

.login-logo {
  display: block;
  width: 40px;
  height: 40px;
  margin: 0 auto 10px;
}

.login-title {
  margin: 0;
  text-align: center;
  font-size: 28px;
  font-weight: 600;
  line-height: 1.2;
  letter-spacing: 0.16em;
  padding-left: 0.16em;
  color: var(--m-ink);
}

.shared-account {
  margin-top: 22px;
  padding: 10px 12px 11px;
  border-radius: 5px;
  background-color: var(--m-blue-pale);
  text-align: center;
}
.shared-label {
  font-size: 12px;
  font-weight: 500;
  letter-spacing: 0.06em;
  color: var(--m-blue-deep);
}
.shared-value {
  margin-top: 2px;
  font-size: 16px;
  font-weight: 600;
  color: var(--m-blue-ink);
  overflow-wrap: anywhere;
}
.slash {
  margin: 0 0.2em;
  opacity: 0.55;
}

.login-divider {
  height: 1px;
  margin: 24px 0 18px;
  background-color: var(--m-border-soft);
}

.login-field {
  margin-bottom: 14px;
}
.login-field label {
  display: block;
  margin-bottom: 6px;
  font-size: 13px;
  font-weight: 500;
  color: var(--m-ink-soft);
}
.login-field input {
  width: 100%;
  height: 42px;
  padding: 0 12px;
  border: 1px solid var(--m-border);
  border-radius: 5px;
  background-color: #fff;
  font-size: 15px;
  color: var(--m-ink);
  outline: none;
  transition: border-color 0.15s, box-shadow 0.15s;
}
.login-field input:focus {
  border-color: var(--m-blue-deep);
  box-shadow: 0 0 0 3px rgba(166, 184, 196, 0.35);
}

.login-error {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 2px 0 12px;
  padding: 8px 12px;
  border-radius: 5px;
  background-color: var(--alert-red-bg);
  color: var(--alert-red-ink);
  font-size: 13px;
  font-weight: 500;
}
.login-error svg {
  flex: 0 0 auto;
}

.login-submit {
  width: 100%;
  height: 44px;
  margin-top: 8px;
  padding: 0 0 0 0.24em;
  border: 0;
  border-radius: 5px;
  background-color: var(--m-blue-ink);
  box-shadow: 0 2px 6px rgba(78, 99, 115, 0.25);
  color: #fff;
  font-size: 14px;
  font-weight: 600;
  letter-spacing: 0.24em;
  cursor: pointer;
  transition: background-color 0.15s;
}
.login-submit:hover {
  background-color: #435665;
}
.login-submit:active {
  background-color: #3a4b58;
}
.login-submit:focus-visible {
  outline: 2px solid var(--m-blue-deep);
  outline-offset: 2px;
}

@media (max-width: 420px) {
  .login-card {
    padding: 28px 22px 26px;
  }
}
</style>
