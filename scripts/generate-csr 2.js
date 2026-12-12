const fs = require('fs')
const path = require('path')
const { spawnSync } = require('child_process')

const rootDir = path.resolve(__dirname, '..')
const certDir = path.join(rootDir, 'certs')
const baseName = process.env.CSR_BASENAME || 'nicutpncalculator'
const commonName = process.env.CSR_COMMON_NAME || 'NICUTPNCalculator.vghtpe.gov.tw'
const dnsNames = (process.env.CSR_DNS_NAMES || commonName)
  .split(',')
  .map(value => value.trim())
  .filter(Boolean)
const ipAddresses = (process.env.CSR_IP_ADDRESSES || '')
  .split(',')
  .map(value => value.trim())
  .filter(Boolean)

fs.mkdirSync(certDir, { recursive: true })

const altNames = []
dnsNames.forEach((name, index) => altNames.push(`DNS.${index + 1} = ${name}`))
ipAddresses.forEach((ip, index) => altNames.push(`IP.${index + 1} = ${ip}`))

const config = `[ req ]
default_bits = 2048
prompt = no
default_md = sha256
distinguished_name = dn
req_extensions = req_ext

[ dn ]
C = ${process.env.CSR_COUNTRY || 'TW'}
ST = ${process.env.CSR_STATE || 'Taipei'}
L = ${process.env.CSR_LOCALITY || 'Taipei'}
O = ${process.env.CSR_ORGANIZATION || 'Taipei Veterans General Hospital'}
OU = ${process.env.CSR_ORG_UNIT || 'Pediatrics'}
CN = ${commonName}

[ req_ext ]
subjectAltName = @alt_names

[ alt_names ]
${altNames.join('\n')}
`

const configPath = path.join(certDir, `${baseName}.openssl.cnf`)
const keyPath = path.join(certDir, `${baseName}.key`)
const csrPath = path.join(certDir, `${baseName}.csr`)

fs.writeFileSync(configPath, config)

const result = spawnSync('openssl', [
  'req',
  '-new',
  '-newkey',
  'rsa:2048',
  '-nodes',
  '-keyout',
  keyPath,
  '-out',
  csrPath,
  '-config',
  configPath
], {
  stdio: 'inherit'
})

if (result.status !== 0) {
  process.exit(result.status || 1)
}

fs.chmodSync(keyPath, 0o600)
console.log(`CSR: ${csrPath}`)
console.log(`Private key: ${keyPath}`)
