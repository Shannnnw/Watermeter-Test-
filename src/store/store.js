import { createStore } from 'vuex'

const store = createStore({
  state: {
    snapshot: {},
    patientList: [],
    route: {}
  },
  mutations: {
    // load from API snapshot and push into state
    setSnapshot(state, snapshot) {
      snapshot = snapshot || {}
      state.snapshot = snapshot
      state.patientList = []
      for (var key in snapshot) {
        let waterMeterData = []
        const patientWatermeterData = snapshot[key].watermeterData || {}
        for (var dkey in patientWatermeterData) {
          let newInstance = {
            dkey: dkey,
            date: patientWatermeterData[dkey].date,
            bw: patientWatermeterData[dkey].bw,
            bw_measure: patientWatermeterData[dkey].bw_measure,
            note: patientWatermeterData[dkey].note,
            wm: patientWatermeterData[dkey].wm || {},
            pn: patientWatermeterData[dkey].pn || {},
            dex: (patientWatermeterData[dkey].pn || {}).glu_conc,
            active: patientWatermeterData[dkey].active,
            lastUpdate: patientWatermeterData[dkey].lastUpdate,
            updateBy: patientWatermeterData[dkey].updateBy,
            version: patientWatermeterData[dkey].version
          }
          
          if (!('heparin_perML' in newInstance.pn)){
            newInstance.pn.heparin_perML = 0
          }
          if (!('heparin_prescribe' in newInstance.pn)){
            newInstance.pn.heparin_prescribe = ""
          }
          if (!('zinc_perKg' in newInstance.pn)){
            newInstance.pn.zinc_perKg = ""
          }
          if (!('zinc_prescribe' in newInstance.pn)){
            newInstance.pn.zinc_prescribe = ""
          }

          waterMeterData.push(newInstance)
        }
        waterMeterData = waterMeterData.sort((a, b) => {
          return a.date === b.date ? -(new Date(a.lastUpdate) - new Date(b.lastUpdate)) :
            -(new Date(a.date) - new Date(b.date))
        })
        let updateBy = snapshot[key].updateBy
        let lastUpdate = snapshot[key].lastUpdate
        if (waterMeterData.length > 0) {
          const latest = waterMeterData.reduce((a, b) =>
            (b.lastUpdate || '') > (a.lastUpdate || '') ? b : a)
          updateBy = latest.updateBy
          lastUpdate = latest.lastUpdate
        }

        state.patientList.push({
          name: snapshot[key].name,
          gender: snapshot[key].gender,
          hisid: snapshot[key].hisid,
          bedno: snapshot[key].bedno,
          active: snapshot[key].active,
          birthdate: snapshot[key].birthdate,
          birthWeight: snapshot[key].birthWeight,
          birthWeightUnknown: snapshot[key].birthWeightUnknown,
          ga_day: snapshot[key].ga_day,
          ga_week: snapshot[key].ga_week,
          lastUpdate: lastUpdate,
          updateBy: updateBy,
          number: waterMeterData.length,
          watermeterData: waterMeterData,
          version: snapshot[key].version,
          pkey: key
        })
      }
    },
    setRoute(state, route) {
      state.route = route
    }
  },
  getters: {
    pkeyExist: state => {
      if (!state.route.params || !state.route.params.pkey) {
        return false
      }
      if (state.patientList.find(x => x.pkey === state.route.params.pkey)) {
        return true
      }
      return false
    },
    currentPatient: (state, getters) => {
      if (!getters.pkeyExist) {
        return {}
      }
      return state.patientList.find(x => x.pkey === state.route.params.pkey)
    },
    dkeyExist: (state, getters) => {
      if (!state.route.params || !state.route.params.pkey || !state.route.params.dkey) {
        return false
      }
      if (getters.currentPatient &&
        getters.currentPatient.watermeterData.find(x => x.dkey === state.route.params.dkey)) {
        return true
      }
      return false
    },
    currentWaterMeterData: (state, getters) => {
      if (!getters.pkeyExist || !getters.dkeyExist) {
        return {}
      }
      return getters.currentPatient.watermeterData.find(x => x.dkey === state.route.params.dkey)
    }
  }
})

export default store
