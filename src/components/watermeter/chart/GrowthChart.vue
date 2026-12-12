<template>
  <div id="growth-chart" class="chart-card">
    <div class="chart-title">
      生長曲線表
    </div>
    <div class="chart-body">
      <canvas id="growthcanvas"></canvas>
    </div>
    <div class="chart-note">
      需在水表內輸入每日之「實際體重」才能繪製資料點。
    </div>
  </div>
</template>
<script>
import Chart from "chart.js/auto";
import { CENTILES, curve } from "@shared/fenton2025";
export default {
  methods: {
    render(patientData, watermeterData) {
      renderChart();
      updateChart(patientData, watermeterData);
    }
  }
};

const CENTILE_STYLE = {
  3: { color: "#a6b8c4", dash: [4, 3] },
  10: { color: "#a6b8c4", dash: [] },
  90: { color: "#7b8f9e", dash: [] },
  97: { color: "#7b8f9e", dash: [4, 3] }
};

let chart = {};
let renderChart = function() {
  chart.destroy && chart.destroy();
  var ctx = document.getElementById("growthcanvas");
  chart = new Chart(ctx, {
    type: "scatter",
    data: {
      datasets: [
        ...CENTILES.map(centile => ({
          label: centile + "%",
          data: [],
          borderWidth: 1.5,
          borderColor: CENTILE_STYLE[centile].color,
          borderDash: CENTILE_STYLE[centile].dash,
          pointStyle: "line",
          fill: false,
          showLine: true,
          pointRadius: 0
        })),
        {
          label: "patient",
          data: [],
          borderWidth: 0,
          radius: 1.5,
          borderColor: "#a98c8b",
          pointBackgroundColor: "#a98c8b",
          fill: false
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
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
        title: { display: false, text: "未填性別", color: "#a98c8b" },
        legend: {
          labels: {
            usePointStyle: true,
            filter: (item, data) =>
              item.text === "patient" || data.datasets[item.datasetIndex].data.length > 0
          }
        }
      },
      spanGaps: true,
      hover: { mode: null }
    }
  });
};
let updateChart = function(patientData, watermeterData) {
  if (!chart.data) {
    return;
  }
  let sex = patientData.gender;
  let hasSex = sex === "male" || sex === "female";
  CENTILES.forEach(centile => {
    chart.data.datasets.find(x => x.label == centile + "%").data = hasSex ? curve(sex, centile) : [];
  });
  chart.options.plugins.title.display = !hasSex;

  let birthdate = patientData.birthdate;
  let gaWeek = patientData.ga_week;
  let gaDay = patientData.ga_day;
  let data = [];
  watermeterData.forEach(e => {
    if (e.bw_measure) {
      let daysDiff = Math.abs(new Date(e.date) - new Date(birthdate));
      daysDiff = Math.ceil(daysDiff / (1000 * 3600 * 24));
      let ageInDay = Number(gaWeek) * 7 + Number(gaDay) + daysDiff;
      data.push({ x: ageInDay / 7, y: e.bw_measure });
    }
  });

  chart.data.datasets.find(x => x.label == "patient").data = data;
  chart.update();
};
</script>

<style lang="scss" scoped>
@import "./chart-card.scss";
</style>
