// The Vue build version to load with the `import` command
// (runtime-only or standalone) has been set in webpack.base.conf with an alias.
import { createApp } from 'vue'
import App from './App'
import router from './router'
import store from './store/store'

const app = createApp(App)
app.config.productionTip = false

app.use(router)
app.use(store)
app.mount('#app')
