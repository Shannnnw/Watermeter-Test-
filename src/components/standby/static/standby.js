import Chart from 'chart.js/auto';
import { CENTILES, curve, percentile as fentonPercentile } from '@shared/fenton2025';

function floorTo(value, precision) {
  const number = Number(value);
  if (!Number.isFinite(number)) {
    return NaN;
  }
  if (!precision) {
    return Math.floor(number);
  }
  let pair = (String(number) + 'e').split('e');
  const shifted = Math.floor(Number(pair[0] + 'e' + (Number(pair[1]) + precision)));
  pair = (String(shifted) + 'e').split('e');
  return Number(pair[0] + 'e' + (Number(pair[1]) - precision));
}

function findLastIndex(array, predicate) {
  for (let index = array.length - 1; index >= 0; index -= 1) {
    if (predicate(array[index])) {
      return index;
    }
  }
  return -1;
}

export default {
  name: "StandBy",
  data() {
    return {
      item: {
        cpap: false,
        neopuff: false,
        ambu: false,
        suction: false,
        endo: false,
        stylet: false,
        skin: false,
        bottle: false,
        thermometer: false,
        hat: false,
        uc: false,
        needle: false,
        iv: false,
        uvsampling: false,
        bag: false,
        incubator: false,
        monitor: false,
        stetho: false,
        thermometer: false,
        epi: false,
        bica: false,
        ns: false,
        survanta: false,
      },
      endo: endo,
      sex: "female",
      gawk: 28,
      gaday: 0,
      bw: 1000,
    };
  },
  computed: {
    chartPara: function () {
      let bw = this.bw;
      let gawk = this.gawk;
      let gaday = this.gaday;
      let ga = Number(gawk) + Number(gaday) / 7;
      updateChart(bw, ga, this.sex);
      return bw;
    },
    percentile: function () {
      let ga = Number(this.gawk) + Number(this.gaday) / 7;
      return fentonPercentile(this.sex, ga, this.bw);
    },
    endoDepth: function () {
      let bw = this.bw / 1000;
      let gawk = this.gawk;
      endo = this.endo;
      endo.forEach(e => e.selected = [false, false, false]);
      let ga_index = findLastIndex(endo, x => x.ga_lower <= gawk)
      let bw_index = findLastIndex(endo, x => x.bw_lower <= bw)
      if (ga_index < 0) { ga_index = 0 }
      if (bw_index < 0) { bw_index = 0 }
      let start = ga_index < bw_index ? ga_index : bw_index;
      let end = ga_index > bw_index ? ga_index : bw_index;
      for (var i = start; i <= end; i++) {
        endo[i].selected[1] = true;
      }
      endo[ga_index].selected[0] = true;
      endo[bw_index].selected[2] = true;
      return start == end ? endo[start].depth : endo[start].depth + "-" + endo[end].depth
    }
    , UA: function () {
      let bw = this.bw;
      return (bw * 3 / 1000 + 9).toFixed(1)
    },
    UV: function () {
      let bw = this.bw;
      return ((bw * 3 / 1000 + 9) / 2 + 1).toFixed(1)
    },
    epi_iv: function () {
      let bw = this.bw;
      return floorTo(bw * 0.3 / 1000, 1)
    },
    epi_et: function () {
      let bw = this.bw;
      return floorTo(bw / 1000, 1)
    },
    bica: function () {
      let bw = this.bw;
      return floorTo(bw / 1000, 1)
    },
    ns: function () {
      let bw = this.bw;
      return floorTo(bw / 1000 * 10, 1)
    },
    survanta: function () {
      let bw = this.bw;
      return floorTo(bw / 1000 * 2, 1)
    },
    ampicillin: function () {
      let bw = this.bw / 1000;
      return floorTo(Math.round(bw / 5 * 100) * 5, 1)
    },
    claforan: function () {
      let bw = this.bw / 1000;
      return floorTo(Math.round(bw / 5 * 50) * 5, 1)
    },
    fentanyl_lower: function () {
      let bw = this.bw / 1000;
      return Math.max(floorTo(bw / 8, 1), 0.1)
    },
    dormicum_lower: function () {
      let bw = this.bw / 1000;
      return Math.max(floorTo(bw / 8.33, 1), 0.1)
    },
    dopamine_dilute: function () {
      let bw = this.bw / 1000;
      return floorTo(bw * 20 * 60 * 10 / 1000, 1)
    }

  },
  watch: {

  },
  mounted() {
    let bw = this.bw;
    let ga = Number(this.gawk) + Number(this.gaday) / 7;
    renderChart(bw, ga, this.sex);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (chart && chart.resize) {
          chart.resize();
        }
      });
    }
  }
};
let chart = {};
let updateChart = function (bw, ga, sex) {
  if (!chart.data) { return; }
  CENTILES.forEach(centile => {
    chart.data.datasets.find(x => x.label == centile + "%").data = curve(sex, centile)
  })
  chart.data.datasets.find(x => x.label == "patient").data = [{ x: ga, y: bw }]
  chart.update();
}

let renderChart = function (bw, ga, sex) {
  var ctx = document.getElementById("bwchart");
  chart = new Chart(ctx, {
    type: 'scatter',
    data: {
      datasets: [...CENTILES.map(centile => ({
        label: centile + '%',
        data: curve(sex, centile),
        borderWidth: 1,
        borderColor: "#99BB99",
        borderDash: centile == 3 || centile == 97 ? [4, 3] : [],
        pointStyle: "line",
        fill: false,
        showLine: true,
        pointRadius: 0
      })), {
        label: 'patient',
        data: [{ x: ga, y: bw }],
        borderWidth: 1,
        borderColor: "#000000",
        fill: false
      },],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        x: {
          suggestedMin: 22,
          suggestedMax: 44,
          ticks: { stepSize: 2 }
        },
        y: {
          min: 0,
          suggestedMax: 5000,
          ticks: { stepSize: 500 }
        }
      },
      elements: {
        line: {
          tension: 0.5
        }
      },
      plugins: {
        tooltip: { enabled: false },
        legend: {
          onClick: (e) => e.stopPropagation(),
          labels: { usePointStyle: true, boxWidth: 12, boxHeight: 12, padding: 12 }
        }
      },
      spanGaps: true,
      hover: { mode: null },
    }
  });
}

let endo = [
  { ga_lower: 23, ga_upper: 24, depth: 5.5, bw_lower: 0.5, bw_upper: 0.6, selected: [false, false, false] },
  { ga_lower: 25, ga_upper: 26, depth: 6, bw_lower: 0.7, bw_upper: 0.8, selected: [false, false, false] },
  { ga_lower: 27, ga_upper: 29, depth: 6.5, bw_lower: 0.9, bw_upper: 1.0, selected: [false, false, false] },
  { ga_lower: 30, ga_upper: 32, depth: 7, bw_lower: 1.1, bw_upper: 1.4, selected: [false, false, false] },
  { ga_lower: 33, ga_upper: 34, depth: 7.5, bw_lower: 1.5, bw_upper: 1.8, selected: [false, false, false] },
  { ga_lower: 35, ga_upper: 37, depth: 8, bw_lower: 1.9, bw_upper: 2.4, selected: [false, false, false] },
  { ga_lower: 38, ga_upper: 40, depth: 8.5, bw_lower: 2.5, bw_upper: 3.1, selected: [false, false, false] },
  { ga_lower: 41, ga_upper: 43, depth: 9, bw_lower: 3.2, bw_upper: 4.2, selected: [false, false, false] },
]
