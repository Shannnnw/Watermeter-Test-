<template>
  <div id="app">
    <div id="nav" :class="colorStyle">
      <router-link to="/" id="btn-logo" class="btn">
        <img id="logo-mark" :src="logoSrc" alt="">
        <div>VGHTPE PedTool</div>
      </router-link>
      <router-link to="/watermeter" id="btn-watermeter" class="btn">
        <div>WaterMeter</div>
      </router-link>
      <router-link to="/standby" id="btn-standby" class="btn">
        <div>StandBy</div>
      </router-link>
      <router-link to="/search" id="btn-search" class="btn">
        <div>Search</div>
      </router-link>
      <AccountMenu :user="user" @logout="logout" />
    </div>
    <router-view id="content-box" />
  </div>
</template>

<script>
import AccountMenu from '@/components/AccountMenu'
import {
  getCurrentUser,
  onAuthStateChanged,
  signOut
} from '@/services/authService'
export default {
  name: "App",
  components: {
    AccountMenu
  },
  data: function() {
    return {
      user: null,
      colorStyle: ""
    };
  },
  watch: {
    $route: function(to, from) {
      this.colorStyle = to.path.split("/")[1];
    }
  },
  computed: {
    logoSrc: function() {
      return ["watermeter", "standby", "search", "calculator"].includes(this.colorStyle)
        ? "/static/logo-white.png"
        : "/static/logo-blue.png";
    }
  },
  methods: {
    logout: function() {
      signOut()
        .then(() => {
          this.$router.replace("/login");
        });
    },
    checkAuth: function(user) {
      this.user = user || null;
    }
  },
  mounted: function() {
    let vm = this;
    vm.checkAuth(getCurrentUser());
    onAuthStateChanged(function(user) {
      vm.checkAuth(user);
    });
    vm.colorStyle = vm.$route.path.split("/")[1];
  }
};
</script>

<style lang="scss">
$info: #9fb5c3;

@import "bootstrap/scss/bootstrap.scss";

@font-face {
  font-family: "TASA";
  src: url("./assets/fonts/TASAOrbiter-Regular.woff2") format("woff2");
  font-weight: 100 400;
  font-style: normal;
  font-display: swap;
}
@font-face {
  font-family: "TASA";
  src: url("./assets/fonts/TASAExplorer-SemiBold.woff2") format("woff2");
  font-weight: 500 900;
  font-style: normal;
  font-display: swap;
}
@font-face {
  font-family: "Noto Sans TC";
  src: url("./assets/fonts/NotoSansTC-Light.woff2") format("woff2");
  font-weight: 100 400;
  font-style: normal;
  font-display: swap;
}
@font-face {
  font-family: "Noto Sans TC";
  src: url("./assets/fonts/NotoSansTC-Medium.woff2") format("woff2");
  font-weight: 500 900;
  font-style: normal;
  font-display: swap;
}

.table-info {
  --bs-table-bg: #bfccd4;
  --bs-table-border-color: #a9b8c1;
  --bs-table-striped-bg: #b6c2ca;
  --bs-table-hover-bg: #b2bec6;
}



:root {
  --m-bg: #f2f2f2;
  --m-surface: #fafafa;
  --m-surface-alt: #e7e7e7;
  --m-border: #d0d0d0;
  --m-border-soft: #dfdfdf;
  --m-ink: #474747;
  --m-ink-soft: #838383;
  --m-ink-faint: #a1a1a1;
  --m-panel: #eaeaea;

  --m-blue-pale: #dde3e7;
  --m-blue-soft: #c3d0d8;
  --m-blue: #a6b8c4;
  --m-blue-deep: #7b8f9e;
  --m-blue-ink: #4e6373;

  --m-sage-pale: #e2e6dd;
  --m-sage: #bcc7b6;
  --m-sage-deep: #8fa088;

  --m-rose-pale: #ece2e1;
  --m-rose: #d3bcbb;
  --m-rose-deep: #a98c8b;

  --m-sand-pale: #ece5d8;
  --m-sand: #d3c6ad;
  --m-clay: #b99e86;

  --m-mauve-pale: #e1dce6;
  --m-mauve-soft: #c2b8cc;
  --m-mauve-deep: #9c989d;
  --m-mauve-ink: #6a636e;

  --m-cond-0: hsl(40, 6%, 92%);
  --m-cond-1: hsl(6, 32%, 78%);
  --m-cond-2: hsl(30, 30%, 84%);
  --m-cond-3: hsl(52, 26%, 88%);
  --m-cond-4: hsl(92, 22%, 84%);
  --m-cond-5: hsl(132, 24%, 78%);

  --alert-red: rgb(200, 0, 0);
  --alert-red-ink: rgb(187, 28, 28);
  --alert-red-bg: rgb(255, 230, 230);
  --alert-red-glow: rgba(255, 0, 0, 0.6);
  --alert-amber-bg: rgb(255, 255, 220);
  --alert-amber-border: rgb(200, 200, 160);
  --alert-amber-glow: rgba(255, 255, 0, 0.6);

  --m-font-sans: "TASA", "Noto Sans TC", "PingFang TC", "Microsoft JhengHei",
    Helvetica, Arial, sans-serif;
  --bs-body-font-family: var(--m-font-sans);
}

body {
  background-color: var(--m-bg);
  color: var(--m-ink);
}

@supports not selector(::-webkit-scrollbar) {
  html {
    scrollbar-width: thin;
    scrollbar-color: var(--m-blue) var(--m-surface-alt);
  }
}

.input-group > .form-control:not(:has(~ .input-group-text)):not(:has(~ .btn)) {
  border-top-right-radius: var(--bs-border-radius) !important;
  border-bottom-right-radius: var(--bs-border-radius) !important;
}
.input-group-sm > .form-control:not(:has(~ .input-group-text)):not(:has(~ .btn)) {
  border-top-right-radius: var(--bs-border-radius-sm) !important;
  border-bottom-right-radius: var(--bs-border-radius-sm) !important;
}
#app {
  font-family: var(--m-font-sans);
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  max-height: 100vh;
  overflow: hidden;
  justify-content: space-between;
}
.no-gutters {
  margin-right: 0;
  margin-left: 0;
  > .col,
  > [class*="col-"] {
    padding-right: 0;
    padding-left: 0;
  }
}
.new {
  font-size: 0.5em !important;
  background-color: var(--m-sand-pale);
  position: relative;
  top: -10px;
  left: 3px;
  border-radius: 5px;
  padding-left: 3px;
  padding-right: 3px;
}
$standby: #cdd4c2;
#nav {
  background-color: var(--m-surface-alt);
  &.watermeter {
    background-color: var(--m-blue);
    #btn-watermeter {
      background-color: rgba(0, 0, 0, 0.15);
    }
    #btn-logo {
      color: #fff;
    }
  }
  &.standby {
    background-color: $standby;
    #btn-standby {
      background-color: rgba(0, 0, 0, 0.15);
    }
    #btn-logo {
      color: #fff;
    }
  }
  &.search {
    background-color: var(--m-mauve-soft);
    #btn-search {
      background-color: rgba(0, 0, 0, 0.15);
    }
    #btn-logo {
      color: #fff;
    }
  }
  &.calculator {
    background-color: var(--m-sand);
    #btn-calculator {
      background-color: rgba(0, 0, 0, 0.15);
    }
    #btn-logo {
      color: #fff;
    }
  }
  transition: all 0.5s;
}
#btn-watermeter {
  background-color: rgba(0, 0, 0, 0.05);
  &:hover {
    background-color: rgba(0, 0, 0, 0.2);
  }
}
#btn-standby,
#btn-search,
#btn-calculator {
  background-color: rgba(0, 0, 0, 0.05);
  &:hover {
    background-color: rgba(0, 0, 0, 0.2);
  }
}

#nav {
  height: 45px;
  display: flex;
  flex-direction: row;
  flex-wrap: nowrap;
  flex: 0 0 auto;
  position: relative;
  z-index: 1200;
}

.btn {
  cursor: pointer;
  height: 100%;
  border-radius: 0px;
}

#btn-logo,
#btn-watermeter,
#btn-standby,
#btn-search,
#btn-calculator {
  display: flex;
  align-items: center;
  font-size: 20px;
  div {
    line-height: 22.5px;
    position: relative;
    top: 1.25px;
    white-space: nowrap;
  }
}

#btn-logo {
  color: var(--m-blue-ink);
  font-weight: 700;
  gap: 6.25px;
  min-width: 0;
  div {
    overflow: hidden;
    text-overflow: ellipsis;
  }
}

#logo-mark {
  height: 22.5px;
  width: 22.5px;
  object-fit: contain;
  flex: 0 0 auto;
}

#btn-watermeter {
  color: black;
  transition: all 0.3s;
}
#btn-standby,
#btn-search,
#btn-calculator {
  color: black;
  transition: all 0.3s;
}

.account-menu {
  margin-left: auto;
}

#content-box {
  flex: 1 1 auto;
  overflow-y: hidden;
}
</style>
