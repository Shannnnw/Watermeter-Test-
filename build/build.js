'use strict'
require('./check-versions')()

process.env.NODE_ENV = 'production'

const oraImport = require('ora')
const ora = oraImport.default || oraImport
const fs = require('fs')
const path = require('path')
const { setTimeout: sleep } = require('timers/promises')
const chalkImport = require('chalk')
const chalk = chalkImport.default || chalkImport
const webpack = require('webpack')
const config = require('../config')
const webpackConfig = require('./webpack.prod.conf')

const assetsDir = path.join(config.build.assetsRoot, config.build.assetsSubDirectory)
const staleGraceMs = 5000

function staleEntries(dir, keep) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const entryPath = path.join(dir, entry.name)
    if (keep.has(entryPath)) {
      return []
    }
    if (entry.isDirectory() && [...keep].some(file => file.startsWith(entryPath + path.sep))) {
      return staleEntries(entryPath, keep)
    }
    return [entryPath]
  })
}

webpackConfig.plugins.push({
  apply(compiler) {
    const outputFs = compiler.outputFileSystem
    let newIndex

    compiler.outputFileSystem = Object.create(outputFs, {
      writeFile: {
        value: (file, data, callback) => {
          if (file !== config.build.index) {
            return outputFs.writeFile(file, data, callback)
          }
          newIndex = data
          callback()
        }
      }
    })

    compiler.hooks.afterEmit.tapPromise('WriteIndexLast', async compilation => {
      if (newIndex !== undefined) {
        const tmp = config.build.index + '.tmp'
        fs.writeFileSync(tmp, newIndex)
        fs.renameSync(tmp, config.build.index)
      }

      const keep = new Set(compilation.getAssets().map(asset => path.join(config.build.assetsRoot, asset.name)))
      const stale = staleEntries(assetsDir, keep)
      if (stale.length > 0) {
        await sleep(staleGraceMs)
        stale.forEach(entry => fs.rmSync(entry, { recursive: true, force: true }))
      }
    })
  }
})

const spinner = ora('building for production :D')
spinner.start()

webpack(webpackConfig, (err, stats) => {
    spinner.stop()
    if (err) throw err
    process.stdout.write(stats.toString({
      colors: true,
      modules: false,
      children: false, // If you are using ts-loader, setting this to true will make TypeScript errors show up during build.
      chunks: false,
      chunkModules: false
    }) + '\n\n')

    if (stats.hasErrors()) {
      console.log(chalk.red('  Build failed with errors.\n'))
      process.exit(1)
    }

    console.log(chalk.cyan('  Build complete.\n'))
  })
