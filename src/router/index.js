import { createRouter, createWebHistory } from 'vue-router'
import { getCurrentUser } from '@/services/authService'

import Welcome from '@/components/Welcome'
import Login from '@/components/Login'
import SignUp from '@/components/SignUp'
import Open from '@/components/Open'

import WaterMeter from '@/components/watermeter/WaterMeter'
import WaterMeterPatient from '@/components/watermeter/WaterMeterPatient'
import WaterMeterData from '@/components/watermeter/WaterMeterData'
import ArchivedPatients from '@/components/watermeter/ArchivedPatients'
import FormulaTables from '@/components/watermeter/FormulaTables'
import ArchivedPatientView from '@/components/watermeter/ArchivedPatientView'

import StandBy from '@/components/standby/StandBy'

import RecordSearch from '@/components/search/RecordSearch'

import PnCalculator from '@/components/calculator/PnCalculator'


const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/:pathMatch(.*)*',
      redirect: '/login'
    },
    {
      path: '/',
      name: 'Welcome',
      component: Welcome
    },
    {
      path: '/signup',
      name: 'SignUp',
      component: SignUp
    },
    {
      path: '/login',
      name: 'Login',
      component: Login
    },
    {
      path: '/login2',
      name: 'HandoffLogin',
      component: Login,
      meta: {
        handoff: true
      }
    },
    {
      path: '/open',
      name: 'Open',
      component: Open
    },
    {
      path: '/watermeter',
      name: 'WaterMeter',
      component: WaterMeter,
      meta: {
        requiresAuth: true
      },
      children: [
        {
          path: 'formulas',
          name: 'FormulaTables',
          component: FormulaTables
        },
        {
          path: 'archived',
          name: 'ArchivedPatients',
          component: ArchivedPatients
        },
        {
          path: 'archived/pkey/:pkey',
          name: 'ArchivedPatientView',
          component: ArchivedPatientView
        },
        {
          path: 'pkey/:pkey',
          name: 'WaterMeterPatient',
          component: WaterMeterPatient,
          children: [
            {
              path: 'dkey/:dkey',
              name: 'WaterMeterData',
              component: WaterMeterData
            }
          ]
        }
      ]
    },
    {
      path: '/standby',
      name: 'StandBy',
      component: StandBy
    },
    {
      path: '/search',
      name: 'RecordSearch',
      component: RecordSearch,
      meta: {
        requiresAuth: true
      }
    },
    {
      path: '/calculator',
      name: 'PnCalculator',
      component: PnCalculator,
      meta: {
        requiresAuth: true
      }
    }
  ]
})

router.beforeEach((to, from, next) => {
  let currentUser = getCurrentUser()
  let requiresAuth = to.matched.some(record => record.meta.requiresAuth)
  if (requiresAuth && !currentUser) next({ path: '/login', query: { redirect: to.fullPath } })
  else next()
})

export default router
