const app = require('./app')
const config = require('./config')

app.listen(config.port, config.bindHost, () => {
  console.log(`WaterMeter API listening on ${config.bindHost}:${config.port}`)
})
