'use strict'

const AGE_KEYS = [
  'Preterm D1', 'Preterm D2', 'Preterm D3', 'Preterm D4', 'Preterm D5', 'Preterm >D5',
  'Term D1', 'Term D2', 'Term D3', 'Term D4', 'Term D5', 'Term >D5',
  '1-6m', '7-11m',
  '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '14', '15', '16', '17', '18'
]

const BIRTH_WEIGHT_GROUPS = ['<1000g', '1000-1500g', '>1500g']

const PHASES = [
  { key: 'acute', label: '急性期' },
  { key: 'stable', label: '穩定期' },
  { key: 'recovery', label: '復原期' }
]

const ROUTES = [
  { key: 'peripheral', label: '周邊', maxDextrose: 12.5, maxAminoAcid: 3, maxOsm: 900 },
  { key: 'central', label: '中央靜脈', maxDextrose: 20, maxAminoAcid: 4, maxOsm: null }
]

const TPN_DAYS = ['1', '2', '3', '>3']

const AMINO_ACID_PRODUCTS = [
  { key: 'moriamin', name: '10% Moriamin-SN', note: '' },
  { key: 'amiyu', name: '7.4% Amiyu', note: '腎不好' },
  { key: 'aminopoly', name: '7.1% Aminopoly-H', note: '肝不好' },
  { key: 'dipeptiven', name: '20% Dipeptiven', note: '自費' },
  { key: 'aminoinfant', name: '10% Amino-infant', note: '' }
].map(function (product) {
  return Object.assign({ label: product.note ? '(' + product.note + ')' + product.name : product.name }, product)
})

const DEFAULT_AMINO_ACID = 'moriamin'

const ageRows = [
  { key: 'Preterm D1 <1000g', kcalAcuteLo: 45, kcalAcuteHi: 55, kcalStableLo: 45, kcalStableHi: 55, kcalRecoveryLo: 45, kcalRecoveryHi: 55, fluidLo: 80, fluidHi: 100, naLo: 0, naHi: 2, naMax: 3, kLo: 0, kHi: 3, clLo: 0, clHi: 3, whoMaleC: 59.51, whoMaleK: -30.35, whoFemaleC: 58.32, whoFemaleK: -31.07, schoMaleC: 59.5, schoMaleK: -30, schoFemaleC: 58.3, schoFemaleK: -31, ageGroup: 'Preterm <1500g', lpGroup: 1 },
  { key: 'Preterm D2 <1000g', kcalAcuteLo: 90, kcalAcuteHi: 120, kcalStableLo: 90, kcalStableHi: 120, kcalRecoveryLo: 90, kcalRecoveryHi: 120, fluidLo: 100, fluidHi: 120, naLo: 0, naHi: 2, naMax: 3, kLo: 0, kHi: 3, clLo: 0, clHi: 3, whoMaleC: 59.51, whoMaleK: -30.35, whoFemaleC: 58.32, whoFemaleK: -31.07, schoMaleC: 59.5, schoMaleK: -30, schoFemaleC: 58.3, schoFemaleK: -31, ageGroup: 'Preterm <1500g', lpGroup: 1 },
  { key: 'Preterm D3 <1000g', kcalAcuteLo: 90, kcalAcuteHi: 120, kcalStableLo: 90, kcalStableHi: 120, kcalRecoveryLo: 90, kcalRecoveryHi: 120, fluidLo: 120, fluidHi: 140, naLo: 0, naHi: 5, naMax: 7, kLo: 0, kHi: 3, clLo: 0, clHi: 3, whoMaleC: 59.51, whoMaleK: -30.35, whoFemaleC: 58.32, whoFemaleK: -31.07, schoMaleC: 59.5, schoMaleK: -30, schoFemaleC: 58.3, schoFemaleK: -31, ageGroup: 'Preterm <1500g', lpGroup: 1 },
  { key: 'Preterm D4 <1000g', kcalAcuteLo: 90, kcalAcuteHi: 120, kcalStableLo: 90, kcalStableHi: 120, kcalRecoveryLo: 90, kcalRecoveryHi: 120, fluidLo: 140, fluidHi: 160, naLo: 2, naHi: 5, naMax: 7, kLo: 2, kHi: 3, clLo: 2, clHi: 5, whoMaleC: 59.51, whoMaleK: -30.35, whoFemaleC: 58.32, whoFemaleK: -31.07, schoMaleC: 59.5, schoMaleK: -30, schoFemaleC: 58.3, schoFemaleK: -31, ageGroup: 'Preterm <1500g', lpGroup: 1 },
  { key: 'Preterm D5 <1000g', kcalAcuteLo: 90, kcalAcuteHi: 120, kcalStableLo: 90, kcalStableHi: 120, kcalRecoveryLo: 90, kcalRecoveryHi: 120, fluidLo: 160, fluidHi: 180, naLo: 2, naHi: 5, naMax: 7, kLo: 2, kHi: 3, clLo: 2, clHi: 5, whoMaleC: 59.51, whoMaleK: -30.35, whoFemaleC: 58.32, whoFemaleK: -31.07, schoMaleC: 59.5, schoMaleK: -30, schoFemaleC: 58.3, schoFemaleK: -31, ageGroup: 'Preterm <1500g', lpGroup: 1 },
  { key: 'Preterm >D5 <1000g', kcalAcuteLo: 90, kcalAcuteHi: 120, kcalStableLo: 90, kcalStableHi: 120, kcalRecoveryLo: 90, kcalRecoveryHi: 120, fluidLo: 140, fluidHi: 160, naLo: 2, naHi: 5, naMax: 7, kLo: 1, kHi: 3, clLo: 2, clHi: 5, whoMaleC: 59.51, whoMaleK: -30.35, whoFemaleC: 58.32, whoFemaleK: -31.07, schoMaleC: 59.5, schoMaleK: -30, schoFemaleC: 58.3, schoFemaleK: -31, ageGroup: 'Preterm <1500g', lpGroup: 1 },
  { key: 'Preterm D1 1000-1500g', kcalAcuteLo: 45, kcalAcuteHi: 55, kcalStableLo: 45, kcalStableHi: 55, kcalRecoveryLo: 45, kcalRecoveryHi: 55, fluidLo: 70, fluidHi: 90, naLo: 0, naHi: 2, naMax: 3, kLo: 0, kHi: 3, clLo: 0, clHi: 3, whoMaleC: 59.51, whoMaleK: -30.35, whoFemaleC: 58.32, whoFemaleK: -31.07, schoMaleC: 59.5, schoMaleK: -30, schoFemaleC: 58.3, schoFemaleK: -31, ageGroup: 'Preterm <1500g', lpGroup: 1 },
  { key: 'Preterm D2 1000-1500g', kcalAcuteLo: 90, kcalAcuteHi: 120, kcalStableLo: 90, kcalStableHi: 120, kcalRecoveryLo: 90, kcalRecoveryHi: 120, fluidLo: 90, fluidHi: 110, naLo: 0, naHi: 2, naMax: 3, kLo: 0, kHi: 3, clLo: 0, clHi: 3, whoMaleC: 59.51, whoMaleK: -30.35, whoFemaleC: 58.32, whoFemaleK: -31.07, schoMaleC: 59.5, schoMaleK: -30, schoFemaleC: 58.3, schoFemaleK: -31, ageGroup: 'Preterm <1500g', lpGroup: 1 },
  { key: 'Preterm D3 1000-1500g', kcalAcuteLo: 90, kcalAcuteHi: 120, kcalStableLo: 90, kcalStableHi: 120, kcalRecoveryLo: 90, kcalRecoveryHi: 120, fluidLo: 110, fluidHi: 130, naLo: 0, naHi: 5, naMax: 7, kLo: 0, kHi: 3, clLo: 0, clHi: 3, whoMaleC: 59.51, whoMaleK: -30.35, whoFemaleC: 58.32, whoFemaleK: -31.07, schoMaleC: 59.5, schoMaleK: -30, schoFemaleC: 58.3, schoFemaleK: -31, ageGroup: 'Preterm <1500g', lpGroup: 1 },
  { key: 'Preterm D4 1000-1500g', kcalAcuteLo: 90, kcalAcuteHi: 120, kcalStableLo: 90, kcalStableHi: 120, kcalRecoveryLo: 90, kcalRecoveryHi: 120, fluidLo: 130, fluidHi: 150, naLo: 2, naHi: 5, naMax: 7, kLo: 2, kHi: 3, clLo: 2, clHi: 5, whoMaleC: 59.51, whoMaleK: -30.35, whoFemaleC: 58.32, whoFemaleK: -31.07, schoMaleC: 59.5, schoMaleK: -30, schoFemaleC: 58.3, schoFemaleK: -31, ageGroup: 'Preterm <1500g', lpGroup: 1 },
  { key: 'Preterm D5 1000-1500g', kcalAcuteLo: 90, kcalAcuteHi: 120, kcalStableLo: 90, kcalStableHi: 120, kcalRecoveryLo: 90, kcalRecoveryHi: 120, fluidLo: 160, fluidHi: 180, naLo: 2, naHi: 5, naMax: 7, kLo: 2, kHi: 3, clLo: 2, clHi: 5, whoMaleC: 59.51, whoMaleK: -30.35, whoFemaleC: 58.32, whoFemaleK: -31.07, schoMaleC: 59.5, schoMaleK: -30, schoFemaleC: 58.3, schoFemaleK: -31, ageGroup: 'Preterm <1500g', lpGroup: 1 },
  { key: 'Preterm >D5 1000-1500g', kcalAcuteLo: 90, kcalAcuteHi: 120, kcalStableLo: 90, kcalStableHi: 120, kcalRecoveryLo: 90, kcalRecoveryHi: 120, fluidLo: 140, fluidHi: 160, naLo: 2, naHi: 5, naMax: 7, kLo: 1, kHi: 3, clLo: 2, clHi: 5, whoMaleC: 59.51, whoMaleK: -30.35, whoFemaleC: 58.32, whoFemaleK: -31.07, schoMaleC: 59.5, schoMaleK: -30, schoFemaleC: 58.3, schoFemaleK: -31, ageGroup: 'Preterm <1500g', lpGroup: 1 },
  { key: 'Preterm D1 >1500g', kcalAcuteLo: 45, kcalAcuteHi: 55, kcalStableLo: 45, kcalStableHi: 55, kcalRecoveryLo: 45, kcalRecoveryHi: 55, fluidLo: 60, fluidHi: 80, naLo: 0, naHi: 2, naMax: 3, kLo: 0, kHi: 3, clLo: 0, clHi: 3, whoMaleC: 59.51, whoMaleK: -30.35, whoFemaleC: 58.32, whoFemaleK: -31.07, schoMaleC: 59.5, schoMaleK: -30, schoFemaleC: 58.3, schoFemaleK: -31, ageGroup: 'Preterm >1500g', lpGroup: 1 },
  { key: 'Preterm D2 >1500g', kcalAcuteLo: 90, kcalAcuteHi: 120, kcalStableLo: 90, kcalStableHi: 120, kcalRecoveryLo: 90, kcalRecoveryHi: 120, fluidLo: 80, fluidHi: 100, naLo: 0, naHi: 2, naMax: 3, kLo: 0, kHi: 3, clLo: 0, clHi: 3, whoMaleC: 59.51, whoMaleK: -30.35, whoFemaleC: 58.32, whoFemaleK: -31.07, schoMaleC: 59.5, schoMaleK: -30, schoFemaleC: 58.3, schoFemaleK: -31, ageGroup: 'Preterm >1500g', lpGroup: 1 },
  { key: 'Preterm D3 >1500g', kcalAcuteLo: 90, kcalAcuteHi: 120, kcalStableLo: 90, kcalStableHi: 120, kcalRecoveryLo: 90, kcalRecoveryHi: 120, fluidLo: 100, fluidHi: 120, naLo: 0, naHi: 3, naMax: null, kLo: 0, kHi: 3, clLo: 0, clHi: 3, whoMaleC: 59.51, whoMaleK: -30.35, whoFemaleC: 58.32, whoFemaleK: -31.07, schoMaleC: 59.5, schoMaleK: -30, schoFemaleC: 58.3, schoFemaleK: -31, ageGroup: 'Preterm >1500g', lpGroup: 1 },
  { key: 'Preterm D4 >1500g', kcalAcuteLo: 90, kcalAcuteHi: 120, kcalStableLo: 90, kcalStableHi: 120, kcalRecoveryLo: 90, kcalRecoveryHi: 120, fluidLo: 120, fluidHi: 140, naLo: 2, naHi: 5, naMax: null, kLo: 2, kHi: 3, clLo: 2, clHi: 5, whoMaleC: 59.51, whoMaleK: -30.35, whoFemaleC: 58.32, whoFemaleK: -31.07, schoMaleC: 59.5, schoMaleK: -30, schoFemaleC: 58.3, schoFemaleK: -31, ageGroup: 'Preterm >1500g', lpGroup: 1 },
  { key: 'Preterm D5 >1500g', kcalAcuteLo: 90, kcalAcuteHi: 120, kcalStableLo: 90, kcalStableHi: 120, kcalRecoveryLo: 90, kcalRecoveryHi: 120, fluidLo: 140, fluidHi: 160, naLo: 2, naHi: 5, naMax: null, kLo: 2, kHi: 3, clLo: 2, clHi: 5, whoMaleC: 59.51, whoMaleK: -30.35, whoFemaleC: 58.32, whoFemaleK: -31.07, schoMaleC: 59.5, schoMaleK: -30, schoFemaleC: 58.3, schoFemaleK: -31, ageGroup: 'Preterm >1500g', lpGroup: 1 },
  { key: 'Preterm >D5 >1500g', kcalAcuteLo: 90, kcalAcuteHi: 120, kcalStableLo: 90, kcalStableHi: 120, kcalRecoveryLo: 90, kcalRecoveryHi: 120, fluidLo: 140, fluidHi: 160, naLo: 2, naHi: 5, naMax: null, kLo: 1, kHi: 3, clLo: 2, clHi: 5, whoMaleC: 59.51, whoMaleK: -30.35, whoFemaleC: 58.32, whoFemaleK: -31.07, schoMaleC: 59.5, schoMaleK: -30, schoFemaleC: 58.3, schoFemaleK: -31, ageGroup: 'Preterm >1500g', lpGroup: 1 },
  { key: 'Term D1', kcalAcuteLo: 45, kcalAcuteHi: 50, kcalStableLo: 60, kcalStableHi: 65, kcalRecoveryLo: 75, kcalRecoveryHi: 85, fluidLo: 40, fluidHi: 60, naLo: 0, naHi: 2, naMax: null, kLo: 0, kHi: 3, clLo: 0, clHi: 3, whoMaleC: 59.51, whoMaleK: -30.35, whoFemaleC: 58.32, whoFemaleK: -31.07, schoMaleC: 59.5, schoMaleK: -30, schoFemaleC: 58.3, schoFemaleK: -31, ageGroup: 'Term', lpGroup: 2 },
  { key: 'Term D2', kcalAcuteLo: 45, kcalAcuteHi: 50, kcalStableLo: 60, kcalStableHi: 65, kcalRecoveryLo: 75, kcalRecoveryHi: 85, fluidLo: 50, fluidHi: 70, naLo: 0, naHi: 2, naMax: null, kLo: 0, kHi: 3, clLo: 0, clHi: 3, whoMaleC: 59.51, whoMaleK: -30.35, whoFemaleC: 58.32, whoFemaleK: -31.07, schoMaleC: 59.5, schoMaleK: -30, schoFemaleC: 58.3, schoFemaleK: -31, ageGroup: 'Term', lpGroup: 2 },
  { key: 'Term D3', kcalAcuteLo: 45, kcalAcuteHi: 50, kcalStableLo: 60, kcalStableHi: 65, kcalRecoveryLo: 75, kcalRecoveryHi: 85, fluidLo: 60, fluidHi: 80, naLo: 0, naHi: 2, naMax: null, kLo: 0, kHi: 3, clLo: 0, clHi: 3, whoMaleC: 59.51, whoMaleK: -30.35, whoFemaleC: 58.32, whoFemaleK: -31.07, schoMaleC: 59.5, schoMaleK: -30, schoFemaleC: 58.3, schoFemaleK: -31, ageGroup: 'Term', lpGroup: 2 },
  { key: 'Term D4', kcalAcuteLo: 45, kcalAcuteHi: 50, kcalStableLo: 60, kcalStableHi: 65, kcalRecoveryLo: 75, kcalRecoveryHi: 85, fluidLo: 60, fluidHi: 100, naLo: 1, naHi: 3, naMax: null, kLo: 2, kHi: 3, clLo: 2, clHi: 5, whoMaleC: 59.51, whoMaleK: -30.35, whoFemaleC: 58.32, whoFemaleK: -31.07, schoMaleC: 59.5, schoMaleK: -30, schoFemaleC: 58.3, schoFemaleK: -31, ageGroup: 'Term', lpGroup: 2 },
  { key: 'Term D5', kcalAcuteLo: 45, kcalAcuteHi: 50, kcalStableLo: 60, kcalStableHi: 65, kcalRecoveryLo: 75, kcalRecoveryHi: 85, fluidLo: 100, fluidHi: 140, naLo: 1, naHi: 3, naMax: null, kLo: 2, kHi: 3, clLo: 2, clHi: 5, whoMaleC: 59.51, whoMaleK: -30.35, whoFemaleC: 58.32, whoFemaleK: -31.07, schoMaleC: 59.5, schoMaleK: -30, schoFemaleC: 58.3, schoFemaleK: -31, ageGroup: 'Term', lpGroup: 2 },
  { key: 'Term >D5', kcalAcuteLo: 45, kcalAcuteHi: 50, kcalStableLo: 60, kcalStableHi: 65, kcalRecoveryLo: 75, kcalRecoveryHi: 85, fluidLo: 140, fluidHi: 170, naLo: 2, naHi: 3, naMax: null, kLo: 1, kHi: 3, clLo: 2, clHi: 5, whoMaleC: 59.51, whoMaleK: -30.35, whoFemaleC: 58.32, whoFemaleK: -31.07, schoMaleC: 59.5, schoMaleK: -30, schoFemaleC: 58.3, schoFemaleK: -31, ageGroup: 'Term', lpGroup: 2 },
  { key: '1-6m', kcalAcuteLo: 45, kcalAcuteHi: 50, kcalStableLo: 60, kcalStableHi: 65, kcalRecoveryLo: 75, kcalRecoveryHi: 85, fluidLo: 120, fluidHi: 150, naLo: 2, naHi: 3, naMax: null, kLo: 1, kHi: 3, clLo: 2, clHi: 4, whoMaleC: 59.51, whoMaleK: -30.35, whoFemaleC: 58.32, whoFemaleK: -31.07, schoMaleC: 59.5, schoMaleK: -30, schoFemaleC: 58.3, schoFemaleK: -31, ageGroup: 'Infant', lpGroup: 3 },
  { key: '7-11m', kcalAcuteLo: 45, kcalAcuteHi: 50, kcalStableLo: 60, kcalStableHi: 65, kcalRecoveryLo: 75, kcalRecoveryHi: 85, fluidLo: 120, fluidHi: 150, naLo: 2, naHi: 3, naMax: null, kLo: 1, kHi: 3, clLo: 2, clHi: 4, whoMaleC: 59.51, whoMaleK: -30.35, whoFemaleC: 58.32, whoFemaleK: -31.07, schoMaleC: 59.5, schoMaleK: -30, schoFemaleC: 58.3, schoFemaleK: -31, ageGroup: 'Infant', lpGroup: 3 },
  { key: '1', kcalAcuteLo: 40, kcalAcuteHi: 45, kcalStableLo: 55, kcalStableHi: 60, kcalRecoveryLo: 65, kcalRecoveryHi: 75, fluidLo: 80, fluidHi: 120, naLo: 1, naHi: 3, naMax: null, kLo: 1, kHi: 3, clLo: 2, clHi: 4, whoMaleC: 59.51, whoMaleK: -30.35, whoFemaleC: 58.32, whoFemaleK: -31.07, schoMaleC: 59.5, schoMaleK: -30, schoFemaleC: 58.3, schoFemaleK: -31, ageGroup: 'Children', lpGroup: 4 },
  { key: '2', kcalAcuteLo: 40, kcalAcuteHi: 45, kcalStableLo: 55, kcalStableHi: 60, kcalRecoveryLo: 65, kcalRecoveryHi: 75, fluidLo: 80, fluidHi: 120, naLo: 1, naHi: 3, naMax: null, kLo: 1, kHi: 3, clLo: 2, clHi: 4, whoMaleC: 59.51, whoMaleK: -30.35, whoFemaleC: 58.32, whoFemaleK: -31.07, schoMaleC: 59.5, schoMaleK: -30, schoFemaleC: 58.3, schoFemaleK: -31, ageGroup: 'Children', lpGroup: 4 },
  { key: '3', kcalAcuteLo: 40, kcalAcuteHi: 45, kcalStableLo: 55, kcalStableHi: 60, kcalRecoveryLo: 65, kcalRecoveryHi: 75, fluidLo: 80, fluidHi: 100, naLo: 1, naHi: 3, naMax: null, kLo: 1, kHi: 3, clLo: 2, clHi: 4, whoMaleC: 22.71, whoMaleK: 504.3, whoFemaleC: 20.32, whoFemaleK: 485.9, schoMaleC: 22.7, schoMaleK: 504, schoFemaleC: 20.3, schoFemaleK: 486, ageGroup: 'Children', lpGroup: 4 },
  { key: '4', kcalAcuteLo: 40, kcalAcuteHi: 45, kcalStableLo: 55, kcalStableHi: 60, kcalRecoveryLo: 65, kcalRecoveryHi: 75, fluidLo: 80, fluidHi: 100, naLo: 1, naHi: 3, naMax: null, kLo: 1, kHi: 3, clLo: 2, clHi: 4, whoMaleC: 22.71, whoMaleK: 504.3, whoFemaleC: 20.32, whoFemaleK: 485.9, schoMaleC: 22.7, schoMaleK: 504, schoFemaleC: 20.3, schoFemaleK: 486, ageGroup: 'Children', lpGroup: 4 },
  { key: '5', kcalAcuteLo: 40, kcalAcuteHi: 45, kcalStableLo: 55, kcalStableHi: 60, kcalRecoveryLo: 65, kcalRecoveryHi: 75, fluidLo: 80, fluidHi: 100, naLo: 1, naHi: 3, naMax: null, kLo: 1, kHi: 3, clLo: 2, clHi: 4, whoMaleC: 22.71, whoMaleK: 504.3, whoFemaleC: 20.32, whoFemaleK: 485.9, schoMaleC: 22.7, schoMaleK: 504, schoFemaleC: 20.3, schoFemaleK: 486, ageGroup: 'Children', lpGroup: 4 },
  { key: '6', kcalAcuteLo: 40, kcalAcuteHi: 45, kcalStableLo: 55, kcalStableHi: 60, kcalRecoveryLo: 65, kcalRecoveryHi: 75, fluidLo: 60, fluidHi: 80, naLo: 1, naHi: 3, naMax: null, kLo: 1, kHi: 3, clLo: 2, clHi: 4, whoMaleC: 22.71, whoMaleK: 504.3, whoFemaleC: 20.32, whoFemaleK: 485.9, schoMaleC: 22.7, schoMaleK: 504, schoFemaleC: 20.3, schoFemaleK: 486, ageGroup: 'Children', lpGroup: 4 },
  { key: '7', kcalAcuteLo: 30, kcalAcuteHi: 40, kcalStableLo: 40, kcalStableHi: 55, kcalRecoveryLo: 55, kcalRecoveryHi: 65, fluidLo: 60, fluidHi: 80, naLo: 1, naHi: 3, naMax: null, kLo: 1, kHi: 3, clLo: 2, clHi: 4, whoMaleC: 22.71, whoMaleK: 504.3, whoFemaleC: 20.32, whoFemaleK: 485.9, schoMaleC: 22.7, schoMaleK: 504, schoFemaleC: 20.3, schoFemaleK: 486, ageGroup: 'Children', lpGroup: 4 },
  { key: '8', kcalAcuteLo: 30, kcalAcuteHi: 40, kcalStableLo: 40, kcalStableHi: 55, kcalRecoveryLo: 55, kcalRecoveryHi: 65, fluidLo: 60, fluidHi: 80, naLo: 1, naHi: 3, naMax: null, kLo: 1, kHi: 3, clLo: 2, clHi: 4, whoMaleC: 22.71, whoMaleK: 504.3, whoFemaleC: 20.32, whoFemaleK: 485.9, schoMaleC: 22.7, schoMaleK: 504, schoFemaleC: 20.3, schoFemaleK: 486, ageGroup: 'Children', lpGroup: 4 },
  { key: '9', kcalAcuteLo: 30, kcalAcuteHi: 40, kcalStableLo: 40, kcalStableHi: 55, kcalRecoveryLo: 55, kcalRecoveryHi: 65, fluidLo: 60, fluidHi: 80, naLo: 1, naHi: 3, naMax: null, kLo: 1, kHi: 3, clLo: 2, clHi: 4, whoMaleC: 22.71, whoMaleK: 504.3, whoFemaleC: 20.32, whoFemaleK: 485.9, schoMaleC: 22.7, schoMaleK: 504, schoFemaleC: 20.3, schoFemaleK: 486, ageGroup: 'Children', lpGroup: 4 },
  { key: '10', kcalAcuteLo: 30, kcalAcuteHi: 40, kcalStableLo: 40, kcalStableHi: 55, kcalRecoveryLo: 55, kcalRecoveryHi: 65, fluidLo: 60, fluidHi: 80, naLo: 1, naHi: 3, naMax: null, kLo: 1, kHi: 3, clLo: 2, clHi: 4, whoMaleC: 17.69, whoMaleK: 658.22, whoFemaleC: 13.38, whoFemaleK: 692.64, schoMaleC: 17.7, schoMaleK: 658, schoFemaleC: 13.4, schoFemaleK: 692, ageGroup: 'Children', lpGroup: 4 },
  { key: '11', kcalAcuteLo: 30, kcalAcuteHi: 40, kcalStableLo: 40, kcalStableHi: 55, kcalRecoveryLo: 55, kcalRecoveryHi: 65, fluidLo: 60, fluidHi: 80, naLo: 1, naHi: 3, naMax: null, kLo: 1, kHi: 3, clLo: 2, clHi: 4, whoMaleC: 17.69, whoMaleK: 658.22, whoFemaleC: 13.38, whoFemaleK: 692.64, schoMaleC: 17.7, schoMaleK: 658, schoFemaleC: 13.4, schoFemaleK: 692, ageGroup: 'Children', lpGroup: 4 },
  { key: '12', kcalAcuteLo: 20, kcalAcuteHi: 30, kcalStableLo: 25, kcalStableHi: 40, kcalRecoveryLo: 30, kcalRecoveryHi: 55, fluidLo: 60, fluidHi: 80, naLo: 1, naHi: 3, naMax: null, kLo: 1, kHi: 3, clLo: 2, clHi: 4, whoMaleC: 17.69, whoMaleK: 658.22, whoFemaleC: 13.38, whoFemaleK: 692.64, schoMaleC: 17.7, schoMaleK: 658, schoFemaleC: 13.4, schoFemaleK: 692, ageGroup: 'Children', lpGroup: 4 },
  { key: '13', kcalAcuteLo: 20, kcalAcuteHi: 30, kcalStableLo: 25, kcalStableHi: 40, kcalRecoveryLo: 30, kcalRecoveryHi: 55, fluidLo: 50, fluidHi: 70, naLo: 1, naHi: 3, naMax: null, kLo: 1, kHi: 3, clLo: 2, clHi: 4, whoMaleC: 17.69, whoMaleK: 658.22, whoFemaleC: 13.38, whoFemaleK: 692.64, schoMaleC: 17.7, schoMaleK: 658, schoFemaleC: 13.4, schoFemaleK: 692, ageGroup: 'Children', lpGroup: 4 },
  { key: '14', kcalAcuteLo: 20, kcalAcuteHi: 30, kcalStableLo: 25, kcalStableHi: 40, kcalRecoveryLo: 30, kcalRecoveryHi: 55, fluidLo: 50, fluidHi: 70, naLo: 1, naHi: 3, naMax: null, kLo: 1, kHi: 3, clLo: 2, clHi: 4, whoMaleC: 17.69, whoMaleK: 658.22, whoFemaleC: 13.38, whoFemaleK: 692.64, schoMaleC: 17.7, schoMaleK: 658, schoFemaleC: 13.4, schoFemaleK: 692, ageGroup: 'Children', lpGroup: 4 },
  { key: '15', kcalAcuteLo: 20, kcalAcuteHi: 30, kcalStableLo: 25, kcalStableHi: 40, kcalRecoveryLo: 30, kcalRecoveryHi: 55, fluidLo: 50, fluidHi: 70, naLo: 1, naHi: 3, naMax: null, kLo: 1, kHi: 3, clLo: 2, clHi: 4, whoMaleC: 17.69, whoMaleK: 658.22, whoFemaleC: 13.38, whoFemaleK: 692.64, schoMaleC: 17.7, schoMaleK: 658, schoFemaleC: 13.4, schoFemaleK: 692, ageGroup: 'Children', lpGroup: 4 },
  { key: '16', kcalAcuteLo: 20, kcalAcuteHi: 30, kcalStableLo: 25, kcalStableHi: 40, kcalRecoveryLo: 30, kcalRecoveryHi: 55, fluidLo: 50, fluidHi: 70, naLo: 1, naHi: 3, naMax: null, kLo: 1, kHi: 3, clLo: 2, clHi: 4, whoMaleC: 17.69, whoMaleK: 658.22, whoFemaleC: 13.38, whoFemaleK: 692.64, schoMaleC: 17.7, schoMaleK: 658, schoFemaleC: 13.4, schoFemaleK: 692, ageGroup: 'Children', lpGroup: 4 },
  { key: '17', kcalAcuteLo: 20, kcalAcuteHi: 30, kcalStableLo: 25, kcalStableHi: 40, kcalRecoveryLo: 30, kcalRecoveryHi: 55, fluidLo: 50, fluidHi: 70, naLo: 1, naHi: 3, naMax: null, kLo: 1, kHi: 3, clLo: 2, clHi: 4, whoMaleC: 17.69, whoMaleK: 658.22, whoFemaleC: 13.38, whoFemaleK: 692.64, schoMaleC: 17.7, schoMaleK: 658, schoFemaleC: 13.4, schoFemaleK: 692, ageGroup: 'Children', lpGroup: 4 },
  { key: '18', kcalAcuteLo: 20, kcalAcuteHi: 30, kcalStableLo: 25, kcalStableHi: 40, kcalRecoveryLo: 30, kcalRecoveryHi: 55, fluidLo: 50, fluidHi: 70, naLo: 1, naHi: 3, naMax: null, kLo: 1, kHi: 3, clLo: 2, clHi: 4, whoMaleC: 17.69, whoMaleK: 658.22, whoFemaleC: 13.38, whoFemaleK: 692.64, schoMaleC: 17.7, schoMaleK: 658, schoFemaleC: 13.4, schoFemaleK: 692, ageGroup: 'Children', lpGroup: 4 }
]

const aaRows = [
  { key: 'Preterm D1 <1000g', aaLo: 1.5, aaHi: 2.5, caLo: 0.8, caHi: 2, mgLo: 0.1, mgHi: 0.2, pLo: 1, pHi: 2, lpLo: 0.3, lpHi: 0.5 },
  { key: 'Preterm D2 <1000g', aaLo: 2.5, aaHi: 3.5, caLo: 0.8, caHi: 2, mgLo: 0.1, mgHi: 0.2, pLo: 1, pHi: 2, lpLo: 0.3, lpHi: 0.5 },
  { key: 'Preterm D3 <1000g', aaLo: 2.5, aaHi: 3.5, caLo: 0.8, caHi: 2, mgLo: 0.1, mgHi: 0.2, pLo: 1, pHi: 2, lpLo: 0.3, lpHi: 0.5 },
  { key: 'Preterm D4 <1000g', aaLo: 2.5, aaHi: 3.5, caLo: 0.8, caHi: 2, mgLo: 0.1, mgHi: 0.2, pLo: 1, pHi: 2, lpLo: 0.3, lpHi: 0.5 },
  { key: 'Preterm D5 <1000g', aaLo: 2.5, aaHi: 3.5, caLo: 0.8, caHi: 2, mgLo: 0.1, mgHi: 0.2, pLo: 1, pHi: 2, lpLo: 0.3, lpHi: 0.5 },
  { key: 'Preterm >D5 <1000g', aaLo: 2.5, aaHi: 3.5, caLo: 1.6, caHi: 3.5, mgLo: 0.2, mgHi: 0.3, pLo: 1.6, pHi: 3.5, lpLo: 0.3, lpHi: 0.5 },
  { key: 'Preterm D1 1000-1500g', aaLo: 1.5, aaHi: 2.5, caLo: 0.8, caHi: 2, mgLo: 0.1, mgHi: 0.2, pLo: 1, pHi: 2, lpLo: 0.3, lpHi: 0.5 },
  { key: 'Preterm D2 1000-1500g', aaLo: 2.5, aaHi: 3.5, caLo: 0.8, caHi: 2, mgLo: 0.1, mgHi: 0.2, pLo: 1, pHi: 2, lpLo: 0.3, lpHi: 0.5 },
  { key: 'Preterm D3 1000-1500g', aaLo: 2.5, aaHi: 3.5, caLo: 0.8, caHi: 2, mgLo: 0.1, mgHi: 0.2, pLo: 1, pHi: 2, lpLo: 0.3, lpHi: 0.5 },
  { key: 'Preterm D4 1000-1500g', aaLo: 2.5, aaHi: 3.5, caLo: 0.8, caHi: 2, mgLo: 0.1, mgHi: 0.2, pLo: 1, pHi: 2, lpLo: 0.3, lpHi: 0.5 },
  { key: 'Preterm D5 1000-1500g', aaLo: 2.5, aaHi: 3.5, caLo: 0.8, caHi: 2, mgLo: 0.1, mgHi: 0.2, pLo: 1, pHi: 2, lpLo: 0.3, lpHi: 0.5 },
  { key: 'Preterm >D5 1000-1500g', aaLo: 2.5, aaHi: 3.5, caLo: 1.6, caHi: 3.5, mgLo: 0.2, mgHi: 0.3, pLo: 1.6, pHi: 3.5, lpLo: 0.3, lpHi: 0.5 },
  { key: 'Preterm D1 >1500g', aaLo: 1.5, aaHi: 2.5, caLo: 0.8, caHi: 2, mgLo: 0.1, mgHi: 0.2, pLo: 1, pHi: 2, lpLo: 0.3, lpHi: 0.5 },
  { key: 'Preterm D2 >1500g', aaLo: 2.5, aaHi: 3.5, caLo: 0.8, caHi: 2, mgLo: 0.1, mgHi: 0.2, pLo: 1, pHi: 2, lpLo: 0.3, lpHi: 0.5 },
  { key: 'Preterm D3 >1500g', aaLo: 2.5, aaHi: 3.5, caLo: 0.8, caHi: 2, mgLo: 0.1, mgHi: 0.2, pLo: 1, pHi: 2, lpLo: 0.3, lpHi: 0.5 },
  { key: 'Preterm D4 >1500g', aaLo: 2.5, aaHi: 3.5, caLo: 0.8, caHi: 2, mgLo: 0.1, mgHi: 0.2, pLo: 1, pHi: 2, lpLo: 0.3, lpHi: 0.5 },
  { key: 'Preterm D5 >1500g', aaLo: 2.5, aaHi: 3.5, caLo: 0.8, caHi: 2, mgLo: 0.1, mgHi: 0.2, pLo: 1, pHi: 2, lpLo: 0.3, lpHi: 0.5 },
  { key: 'Preterm >D5 >1500g', aaLo: 2.5, aaHi: 3.5, caLo: 1.6, caHi: 3.5, mgLo: 0.2, mgHi: 0.3, pLo: 1.6, pHi: 3.5, lpLo: 0.3, lpHi: 0.5 },
  { key: 'Term D1', aaLo: 1.5, aaHi: 3, caLo: 0.8, caHi: 1.5, mgLo: 0.1, mgHi: 0.2, pLo: 0.7, pHi: 1.3, lpLo: 0.3, lpHi: 0.5 },
  { key: 'Term D2', aaLo: 1.5, aaHi: 3, caLo: 0.8, caHi: 1.5, mgLo: 0.1, mgHi: 0.2, pLo: 0.7, pHi: 1.3, lpLo: 0.3, lpHi: 0.5 },
  { key: 'Term D3', aaLo: 1.5, aaHi: 3, caLo: 0.8, caHi: 1.5, mgLo: 0.1, mgHi: 0.2, pLo: 0.7, pHi: 1.3, lpLo: 0.3, lpHi: 0.5 },
  { key: 'Term D4', aaLo: 1.5, aaHi: 3, caLo: 0.8, caHi: 1.5, mgLo: 0.1, mgHi: 0.2, pLo: 0.7, pHi: 1.3, lpLo: 0.3, lpHi: 0.5 },
  { key: 'Term D5', aaLo: 1.5, aaHi: 3, caLo: 0.8, caHi: 1.5, mgLo: 0.1, mgHi: 0.2, pLo: 0.7, pHi: 1.3, lpLo: 0.3, lpHi: 0.5 },
  { key: 'Term >D5', aaLo: 1.5, aaHi: 3, caLo: 0.8, caHi: 1.5, mgLo: 0.1, mgHi: 0.2, pLo: 0.7, pHi: 1.3, lpLo: 0.3, lpHi: 0.5 },
  { key: '1-6m', aaLo: 1, aaHi: 2.5, caLo: 0.8, caHi: 1.5, mgLo: 0.1, mgHi: 0.2, pLo: 0.7, pHi: 1.3, lpLo: 0.3, lpHi: 0.5 },
  { key: '7-11m', aaLo: 1, aaHi: 2.5, caLo: 0.5, caHi: null, mgLo: 0.15, mgHi: null, pLo: 0.5, pHi: null, lpLo: 0.3, lpHi: 0.5 },
  { key: '1', aaLo: 1, aaHi: 2.5, caLo: 0.25, caHi: 0.4, mgLo: 0.1, mgHi: null, pLo: 0.2, pHi: 0.7, lpLo: 0.5, lpHi: 1 },
  { key: '2', aaLo: 1, aaHi: 2.5, caLo: 0.25, caHi: 0.4, mgLo: 0.1, mgHi: null, pLo: 0.2, pHi: 0.7, lpLo: 0.5, lpHi: 1 },
  { key: '3', aaLo: 1, aaHi: 2, caLo: 0.25, caHi: 0.4, mgLo: 0.1, mgHi: null, pLo: 0.2, pHi: 0.7, lpLo: 0.5, lpHi: 1 },
  { key: '4', aaLo: 1, aaHi: 2, caLo: 0.25, caHi: 0.4, mgLo: 0.1, mgHi: null, pLo: 0.2, pHi: 0.7, lpLo: 0.5, lpHi: 1 },
  { key: '5', aaLo: 1, aaHi: 2, caLo: 0.25, caHi: 0.4, mgLo: 0.1, mgHi: null, pLo: 0.2, pHi: 0.7, lpLo: 0.5, lpHi: 1 },
  { key: '6', aaLo: 1, aaHi: 2, caLo: 0.25, caHi: 0.4, mgLo: 0.1, mgHi: null, pLo: 0.2, pHi: 0.7, lpLo: 0.5, lpHi: 1 },
  { key: '7', aaLo: 1, aaHi: 2, caLo: 0.25, caHi: 0.4, mgLo: 0.1, mgHi: null, pLo: 0.2, pHi: 0.7, lpLo: 0.5, lpHi: 1 },
  { key: '8', aaLo: 1, aaHi: 2, caLo: 0.25, caHi: 0.4, mgLo: 0.1, mgHi: null, pLo: 0.2, pHi: 0.7, lpLo: 0.5, lpHi: 1 },
  { key: '9', aaLo: 1, aaHi: 2, caLo: 0.25, caHi: 0.4, mgLo: 0.1, mgHi: null, pLo: 0.2, pHi: 0.7, lpLo: 0.5, lpHi: 1 },
  { key: '10', aaLo: 1, aaHi: 2, caLo: 0.25, caHi: 0.4, mgLo: 0.1, mgHi: null, pLo: 0.2, pHi: 0.7, lpLo: 0.5, lpHi: 1 },
  { key: '11', aaLo: 1, aaHi: 2, caLo: 0.25, caHi: 0.4, mgLo: 0.1, mgHi: null, pLo: 0.2, pHi: 0.7, lpLo: 0.5, lpHi: 1 },
  { key: '12', aaLo: 1, aaHi: 2, caLo: 0.25, caHi: 0.4, mgLo: 0.1, mgHi: null, pLo: 0.2, pHi: 0.7, lpLo: 0.5, lpHi: 1 },
  { key: '13', aaLo: 1, aaHi: 2, caLo: 0.25, caHi: 0.4, mgLo: 0.1, mgHi: null, pLo: 0.2, pHi: 0.7, lpLo: 0.5, lpHi: 1 },
  { key: '14', aaLo: 1, aaHi: 2, caLo: 0.25, caHi: 0.4, mgLo: 0.1, mgHi: null, pLo: 0.2, pHi: 0.7, lpLo: 0.5, lpHi: 1 },
  { key: '15', aaLo: 1, aaHi: 2, caLo: 0.25, caHi: 0.4, mgLo: 0.1, mgHi: null, pLo: 0.2, pHi: 0.7, lpLo: 0.5, lpHi: 1 },
  { key: '16', aaLo: 1, aaHi: 2, caLo: 0.25, caHi: 0.4, mgLo: 0.1, mgHi: null, pLo: 0.2, pHi: 0.7, lpLo: 0.5, lpHi: 1 },
  { key: '17', aaLo: 1, aaHi: 2, caLo: 0.25, caHi: 0.4, mgLo: 0.1, mgHi: null, pLo: 0.2, pHi: 0.7, lpLo: 0.5, lpHi: 1 },
  { key: '18', aaLo: 1, aaHi: 2, caLo: 0.25, caHi: 0.4, mgLo: 0.1, mgHi: null, pLo: 0.2, pHi: 0.7, lpLo: 0.5, lpHi: 1 }
]

const girRows = [
  { key: 'Preterm D1', lo: 4, hi: 8, max: 12 },
  { key: 'Preterm D2+', lo: 8, hi: 10, max: 12 },
  { key: 'Term D1', lo: 2.5, hi: 5, max: 12 },
  { key: 'Term D2+', lo: 5, hi: 10, max: 12 },
  { key: '<=10kg acute', lo: 2, hi: 4, max: 4 },
  { key: '<=10kg stable', lo: 4, hi: 6, max: 6 },
  { key: '<=10kg recover', lo: 6, hi: 10, max: 10 },
  { key: '11-30kg acute', lo: 1.5, hi: 2.5, max: 2.5 },
  { key: '11-30kg stable', lo: 2, hi: 4, max: 4 },
  { key: '11-30kg recover', lo: 3, hi: 6, max: 6 },
  { key: '31-45kg acute', lo: 1, hi: 1.5, max: 1.5 },
  { key: '31-45kg stable', lo: 1.5, hi: 3, max: 3 },
  { key: '31-45kg recover', lo: 3, hi: 4, max: 4 },
  { key: '>45kg acute', lo: 0.5, hi: 1, max: 1 },
  { key: '>45kg stable', lo: 1, hi: 2, max: 2 },
  { key: '>45kg recover', lo: 2, hi: 3, max: 3 }
]


const activityRows = [
  { key: 'Paralyzed or Comatose', factor: 0.8 },
  { key: 'Sleeping', factor: 1 },
  { key: 'Lying awake or sitting', factor: 1.2 },
  { key: 'Post-Operation', factor: 1.4 },
  { key: 'Normal Activity', factor: 1.7 }
]

const vitaminRows = [
  { name: 'VitA', unit: 'IU', perMl: 825, perSet: 3300, preterm: { lo: 700, hi: 1500, per: 'kg' }, infant: { lo: 2300, hi: 2300, per: 'day' }, child: { lo: 150, hi: 150, per: 'day' } },
  { name: 'VitD', unit: 'IU', perMl: 50, perSet: 200, preterm: { lo: 80, hi: 400, per: 'kg' }, infant: { lo: 40, hi: 150, per: 'kg' }, child: { lo: 400, hi: 600, per: 'day' } },
  { name: 'VitE', unit: 'mg', perMl: 2.5, perSet: 10, preterm: { lo: 2.8, hi: 3.5, per: 'kg' }, infant: { lo: 2.8, hi: 3.5, per: 'kg' }, child: { lo: 11, hi: 11, per: 'day' } },
  { name: 'VitK', unit: 'µg', perMl: 500, perSet: 2000, preterm: { lo: 10, hi: 10, per: 'kg' }, infant: { lo: 10, hi: 10, per: 'kg' }, child: { lo: 200, hi: 200, per: 'day' } },
  { name: 'VitB1', unit: 'mg', perMl: 0.975, perSet: 3.9, preterm: { lo: 0.35, hi: 0.5, per: 'kg' }, infant: { lo: 0.35, hi: 0.5, per: 'kg' }, child: { lo: 1.2, hi: 1.2, per: 'day' } },
  { name: 'VitB2', unit: 'mg', perMl: 1.15, perSet: 4.6, preterm: { lo: 0.15, hi: 0.2, per: 'kg' }, infant: { lo: 0.15, hi: 0.2, per: 'kg' }, child: { lo: 1.4, hi: 1.4, per: 'day' } },
  { name: 'VitB3', unit: 'mg', perMl: 10, perSet: 40, preterm: { lo: 4, hi: 6.8, per: 'kg' }, infant: { lo: 4, hi: 6.8, per: 'kg' }, child: { lo: 17, hi: 17, per: 'day' } },
  { name: 'VitB5', unit: 'mg', perMl: 3.5, perSet: 14, preterm: { lo: 2.5, hi: 2.5, per: 'kg' }, infant: { lo: 2.5, hi: 2.5, per: 'kg' }, child: { lo: 5, hi: 5, per: 'day' } },
  { name: 'VitB6', unit: 'mg', perMl: 1.225, perSet: 4.9, preterm: { lo: 0.15, hi: 0.2, per: 'kg' }, infant: { lo: 0.15, hi: 0.2, per: 'kg' }, child: { lo: 1, hi: 1, per: 'day' } },
  { name: 'VitB12', unit: 'µg', perMl: 1.25, perSet: 5, preterm: { lo: 0.3, hi: 0.3, per: 'kg' }, infant: { lo: 0.3, hi: 0.3, per: 'kg' }, child: { lo: 1, hi: 1, per: 'day' } },
  { name: 'VitC', unit: 'mg', perMl: 25, perSet: 100, preterm: { lo: 15, hi: 25, per: 'kg' }, infant: { lo: 15, hi: 25, per: 'kg' }, child: { lo: 80, hi: 80, per: 'day' } },
  { name: 'Biotin', unit: 'µg', perMl: 15, perSet: 60, preterm: { lo: 5, hi: 8, per: 'kg' }, infant: { lo: 5, hi: 8, per: 'kg' }, child: { lo: 20, hi: 20, per: 'day' } },
  { name: 'Folic acid', unit: 'µg', perMl: 100, perSet: 400, preterm: { lo: 56, hi: 56, per: 'kg' }, infant: { lo: 56, hi: 56, per: 'kg' }, child: { lo: 140, hi: 140, per: 'day' } }
]

const traceRows = [
  { key: 'zn', label: 'Zn', unit: 'µg', lo: 400, hi: 500, verified: false },
  { key: 'cu', label: 'Cu', unit: 'µg', lo: 20, hi: 20, verified: false },
  { key: 'mn', label: 'Mn', unit: 'µg', lo: null, hi: 1, verified: false },
  { key: 'se', label: 'Se', unit: 'µg', lo: 7, hi: 7, verified: false },
  { key: 'i', label: 'I', unit: 'µg', lo: 1, hi: 10, verified: false },
  { key: 'f', label: 'F', unit: 'µg', lo: null, hi: null, verified: false },
  { key: 'fe', label: 'Fe', unit: 'µg', lo: 200, hi: 250, verified: false }
]

const products = {
  lyopovigent: {
    key: 'lyopovigent',
    label: 'Lyo-povigent',
    mlPerSet: 4,
    mlPerSetVerified: false,
    source: '嘉基藥品公告 3050'
  },
  peditrace: {
    key: 'peditrace',
    label: 'Peditrace',
    perKgLo: 1,
    perKgHi: 1,
    maxMlPerDay: 15,
    trace: { zn: 250, cu: 20, mn: 1, se: 2, f: 57, i: 1 },
    source: '奇美電子處方集 17P187'
  },
  addaven: {
    key: 'addaven',
    label: 'Addaven',
    perDayLo: 5,
    perDayHi: 10,
    trace: null,
    source: '仿單'
  },
  zincSulfate: {
    key: 'zincSulfate',
    label: 'Zinc. Sulfate',
    trace: { zn: 1350 },
    source: '濟生鋅硫注射液仿單'
  }
}

const PRETERM_PREFIX = 'Preterm '
const DEFAULT_BIRTH_WEIGHT_GROUP = '>1500g'
const TERM_BIRTH_WEIGHT_GRAM = 2500
const TERM_GA_WEEK = 37
const NEONATE_DAYS = 28
const HALF_YEAR_DAYS = 182
const YEAR_DAYS = 365
const DAYS_PER_YEAR = 365.25

function isPretermAt (birthWeightGram, gaWeek) {
  const week = Number(gaWeek) || 0
  if (week > 0) return week < TERM_GA_WEEK
  const gram = Number(birthWeightGram) || 0
  return gram > 0 && gram < TERM_BIRTH_WEIGHT_GRAM
}

function postmenstrualWeek (gaWeek, gaDay, dayOfLife) {
  const week = Number(gaWeek) || 0
  if (!(week > 0) || dayOfLife === '' || dayOfLife === null || dayOfLife === undefined) return null
  const days = Number(dayOfLife)
  if (!Number.isFinite(days)) return null
  return week + (Number(gaDay) || 0) / 7 + days / 7
}

function stillPreterm (days, gaWeek, gaDay) {
  const week = Number(gaWeek) || 0
  if (!(week > 0) || week >= TERM_GA_WEEK) return false
  return postmenstrualWeek(week, gaDay, days) < TERM_GA_WEEK
}

function ageKeyFromDays (dayOfLife, birthWeightGram, gaWeek, gaDay) {
  if (dayOfLife === '' || dayOfLife === null || dayOfLife === undefined) return ''
  const days = Math.floor(Number(dayOfLife))
  if (!Number.isFinite(days) || days < 0) return ''
  if (days <= NEONATE_DAYS) {
    const prefix = isPretermAt(birthWeightGram, gaWeek) ? PRETERM_PREFIX : 'Term '
    const day = Math.max(1, days)
    return prefix + (day <= 5 ? 'D' + day : '>D5')
  }
  if (stillPreterm(days, gaWeek, gaDay)) return PRETERM_PREFIX + '>D5'
  if (days <= HALF_YEAR_DAYS) return '1-6m'
  if (days <= YEAR_DAYS) return '7-11m'
  return String(Math.min(18, Math.max(1, Math.floor(days / DAYS_PER_YEAR))))
}

function daysBetween (from, to) {
  const start = new Date(from)
  const end = to ? new Date(to) : new Date()
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null
  const startDay = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate())
  const endDay = Date.UTC(end.getFullYear(), end.getMonth(), end.getDate())
  return Math.floor((endDay - startDay) / 86400000)
}

function isPreterm (ageKey) {
  return String(ageKey || '').indexOf(PRETERM_PREFIX) === 0
}

function isNeonate (ageKey) {
  const key = String(ageKey || '')
  return isPreterm(key) || key.indexOf('Term ') === 0
}

function birthWeightGroup (birthWeightGram) {
  const gram = Number(birthWeightGram) || 0
  if (gram <= 0) return DEFAULT_BIRTH_WEIGHT_GROUP
  if (gram < 1000) return '<1000g'
  if (gram <= 1500) return '1000-1500g'
  return '>1500g'
}

function rowKey (ageKey, birthWeightGram) {
  const key = String(ageKey || '')
  if (!isPreterm(key)) return key
  return key + ' ' + birthWeightGroup(birthWeightGram)
}

function findRow (rows, key) {
  for (let i = 0; i < rows.length; i += 1) {
    if (rows[i].key === key) return rows[i]
  }
  return null
}

function findAgeRow (ageKey, birthWeightGram) {
  return findRow(ageRows, rowKey(ageKey, birthWeightGram))
}

function findAaRow (ageKey, birthWeightGram) {
  return findRow(aaRows, rowKey(ageKey, birthWeightGram))
}

function weightBand (weightKg) {
  const kg = Number(weightKg) || 0
  if (kg <= 10) return '<=10kg'
  if (kg <= 30) return '11-30kg'
  if (kg <= 45) return '31-45kg'
  return '>45kg'
}

const GIR_PHASE = { acute: 'acute', stable: 'stable', recovery: 'recover' }

function girKey (ageKey, weightKg, phase) {
  const key = String(ageKey || '')
  if (isPreterm(key)) return key === 'Preterm D1' ? 'Preterm D1' : 'Preterm D2+'
  if (key.indexOf('Term ') === 0) return key === 'Term D1' ? 'Term D1' : 'Term D2+'
  return weightBand(weightKg) + ' ' + (GIR_PHASE[phase] || GIR_PHASE.stable)
}

function findGirRow (ageKey, weightKg, phase) {
  return findRow(girRows, girKey(ageKey, weightKg, phase))
}

function energyRange (row, phase) {
  if (!row) return null
  if (phase === 'acute') return { lo: row.kcalAcuteLo, hi: row.kcalAcuteHi }
  if (phase === 'recovery') return { lo: row.kcalRecoveryLo, hi: row.kcalRecoveryHi }
  return { lo: row.kcalStableLo, hi: row.kcalStableHi }
}

function activityFactor (key) {
  const row = findRow(activityRows, key)
  return row ? row.factor : 1
}

function vitaminGroup (ageKey) {
  const key = String(ageKey || '')
  if (isPreterm(key)) return 'preterm'
  if (isNeonate(key) || key === '1-6m' || key === '7-11m') return 'infant'
  return 'child'
}

function traceProduct (weightKg, ageKey) {
  const kg = Number(weightKg) || 0
  return kg > 40 || String(ageKey) === '18' ? products.addaven : products.peditrace
}

function routeFor (key) {
  return findRow(ROUTES, key) || ROUTES[0]
}

function aminoAcidProduct (key) {
  return findRow(AMINO_ACID_PRODUCTS, key) || findRow(AMINO_ACID_PRODUCTS, DEFAULT_AMINO_ACID)
}

module.exports = {
  AGE_KEYS: AGE_KEYS,
  TERM_BIRTH_WEIGHT_GRAM: TERM_BIRTH_WEIGHT_GRAM,
  TERM_GA_WEEK: TERM_GA_WEEK,
  BIRTH_WEIGHT_GROUPS: BIRTH_WEIGHT_GROUPS,
  PHASES: PHASES,
  ROUTES: ROUTES,
  TPN_DAYS: TPN_DAYS,
  AMINO_ACID_PRODUCTS: AMINO_ACID_PRODUCTS,
  DEFAULT_AMINO_ACID: DEFAULT_AMINO_ACID,
  ageRows: ageRows,
  aaRows: aaRows,
  girRows: girRows,
  activityRows: activityRows,
  vitaminRows: vitaminRows,
  traceRows: traceRows,
  products: products,
  ageKeyFromDays: ageKeyFromDays,
  isPretermAt: isPretermAt,
  postmenstrualWeek: postmenstrualWeek,
  daysBetween: daysBetween,
  isPreterm: isPreterm,
  isNeonate: isNeonate,
  birthWeightGroup: birthWeightGroup,
  rowKey: rowKey,
  findAgeRow: findAgeRow,
  findAaRow: findAaRow,
  weightBand: weightBand,
  girKey: girKey,
  findGirRow: findGirRow,
  energyRange: energyRange,
  activityFactor: activityFactor,
  vitaminGroup: vitaminGroup,
  traceProduct: traceProduct,
  routeFor: routeFor,
  aminoAcidProduct: aminoAcidProduct
}
