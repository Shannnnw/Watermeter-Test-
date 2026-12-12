<template>
  <div id="volume-chart" class="chart-card">
    <div class="chart-title">
      水量表(ml/kg/d)
    </div>
    <div class="chart-body">
      <canvas id="volumecanvas"></canvas>
    </div>
    <div class="chart-note"></div>
  </div>
</template>
<script>
import Chart from "chart.js/auto";
import util from "@/util";
export default {
  methods: {
    render(patientData, watermeterData) {
      renderChart();
      updateChart(patientData, watermeterData);
    }
  }
};

let chart = {};
let renderChart = function() {
  chart.destroy && chart.destroy();
  var ctx = document.getElementById("volumecanvas");
  chart = new Chart(ctx, {
    type: "bar",
    data: {},
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: {
        duration: 200
      },
      scales: {
        x: { stacked: true },
        y: {
          stacked: true,
          min: 0,
          suggestedMax: 200,
          ticks: { stepSize: 25 }
        }
      },
      plugins: {
        tooltip: {
          mode: "index",
          intersect: false
        },
        legend: {
          position: "top",
          labels: {
            boxWidth: 12,
            boxHeight: 12,
            padding: 12
          }
        }
      }
    }
  });
};
let updateChart = function(patientData, watermeterData) {
  if (!chart.data || watermeterData.length == 0) {
    return;
  }
  let data = {
    labels: [],
    datasets: [
      {
        label: "IV",
        data: [],
        backgroundColor: "#8fa5b8"
      },
      {
        label: "Feed",
        data: [],
        backgroundColor: "#c4ac8a"
      }
    ]
  };
  let endD = util.getDayDiff(patientData.birthdate, watermeterData[0].date);
  let startD = util.getDayDiff(
    patientData.birthdate,
    watermeterData[watermeterData.length - 1].date
  );
  for (var i = startD; i <= endD; i++) {
    data.labels.push("D" + i);
    let e = watermeterData.find(
      x => util.getDayDiff(patientData.birthdate, x.date) === i
    );
    if (!e) {
      data.datasets[0].data.push(NaN);
      data.datasets[1].data.push(NaN);
    } else {
      let feed_perday = 0;
      if (e.bw && e.wm.feed_total) {
        feed_perday = Math.round(e.wm.feed_total / e.bw * 1000);
      }
      data.datasets[0].data.push(Math.round(e.wm.wm_summary_daily - feed_perday,0));
      data.datasets[1].data.push(feed_perday);
    }
  }
  chart.data = data;
  chart.update();
};
</script>

<style lang="scss" scoped>
@import "./chart-card.scss";
</style>
