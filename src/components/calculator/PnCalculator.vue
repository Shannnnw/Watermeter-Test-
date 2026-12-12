<template>
  <div class="calculator-page">
    <div class="calculator">
      <div class="calc-row calc-row-top">
        <div class="calc-card">
          <div class="calc-hd">
            <span class="calc-no">1</span>病人基礎資訊
            <button type="button" class="calc-help-btn" :class="{active: showHelp}" @click="showHelp = !showHelp">
              <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
                <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" stroke-width="1.4"/>
                <rect x="7.25" y="3.6" width="1.5" height="6" fill="currentColor"/>
                <circle cx="8" cy="11.8" r="0.95" fill="currentColor"/>
              </svg>
            </button>
          </div>
          <div class="calc-bd calc-bd-fill">
            <div class="calc-help" v-if="showHelp">
              <p>病歷號輸入後按 Enter 或離開欄位會搜尋水表病人與 VM 本機暫存，有紀錄時取最新一筆並出現帶入按鈕；暫存按鈕在頁面最下方，VM 本機暫存紀錄每筆保留 7 天。</p>
              <p>必填輸入欄：日齡、體重<br>建議輸入欄：出生體重、GA、性別<br>GA 未填時以出生體重判斷（&lt;2500 g 視為早產，未填視為足月）；早產兒依出生體重分 &lt;1000／1000–1500／&gt;1500 g；出生體重未填則用體重欄位；病程階段未填預設 stable；性別預設 Male。</p>
              <p>Physical activity 在病人 ≥3 kg 時用於計算 TEE；給藥路徑決定 Osm、葡萄糖與 AA 濃度上限。</p>
            </div>
            <div class="calc-fields">
              <div class="calc-span2">
                <label class="calc-label">病歷號</label>
                <input
                  type="text"
                  class="form-control form-control-sm"
                  v-model.trim="form.hisid"
                  @change="lookupPatient"
                >
              </div>
              <div class="calc-span2 calc-lookup" v-if="lookupState">
                <a
                  v-if="lookupHref"
                  :href="lookupHref"
                  target="_blank"
                  rel="noopener"
                  class="calc-link"
                >{{lookupState}}</a>
                <span v-else>{{lookupState}}</span>
              </div>
              <div class="calc-span2 calc-apply" v-if="applySources.length">
                <button
                  v-for="source in applySources"
                  :key="source.key"
                  type="button"
                  class="btn btn-sm btn-outline-secondary"
                  @click="source.apply"
                >{{source.label}}</button>
              </div>
              <div>
                <label class="calc-label">日齡 ＊</label>
                <div class="input-group input-group-sm">
                  <input type="number" min="0" step="1" class="form-control" v-model.number="form.dayOfLife">
                  <span class="input-group-text">天</span>
                </div>
              </div>
              <div>
                <label class="calc-label">體重 ＊</label>
                <div class="input-group input-group-sm">
                  <input type="number" min="0" step="10" class="form-control" v-model.number="form.weightGram">
                  <span class="input-group-text">g</span>
                </div>
              </div>
              <div>
                <label class="calc-label">出生體重</label>
                <div class="input-group input-group-sm">
                  <input type="number" min="0" step="10" class="form-control" v-model.number="form.birthWeightGram">
                  <span class="input-group-text">g</span>
                </div>
              </div>
              <div>
                <label class="calc-label">GA</label>
                <div class="input-group input-group-sm">
                  <input type="number" min="20" max="43" step="1" class="form-control" v-model.number="form.gaWeek">
                  <span class="input-group-text">+</span>
                  <input type="number" min="0" max="6" step="1" class="form-control" v-model.number="form.gaDay">
                </div>
              </div>
              <div class="calc-span2 calc-group" v-if="groupLabel">{{groupLabel}}</div>
              <div>
                <label class="calc-label">病程階段</label>
                <select class="form-select form-select-sm" v-model="form.phase">
                  <option value="">----</option>
                  <option v-for="phase in phases" :key="phase.key" :value="phase.key">{{phase.label}}</option>
                </select>
              </div>
              <div>
                <label class="calc-label">性別</label>
                <select class="form-select form-select-sm" v-model="form.sex">
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                </select>
              </div>
              <div>
                <label class="calc-label">Physical activity</label>
                <select class="form-select form-select-sm" v-model="form.activity">
                  <option v-for="row in activityRows" :key="row.key" :value="row.key">{{row.key}}</option>
                </select>
              </div>
              <div>
                <label class="calc-label">給藥路徑</label>
                <select class="form-select form-select-sm" v-model="form.route">
                  <option v-for="route in routes" :key="route.key" :value="route.key">{{route.label}}</option>
                </select>
              </div>
            </div>
            <div class="calc-pin">
              <button
                type="button"
                class="btn btn-sm calc-btn calc-btn-plain"
                :disabled="!ready"
                @click="applyVolumes"
              >顯示建議量</button>
              <button
                type="button"
                class="btn btn-sm calc-btn"
                :disabled="!ready"
                @click="applyDefaults"
              >帶入建議平均值</button>
            </div>
          </div>
        </div>

        <div class="calc-card">
          <div class="calc-hd">
            <span class="calc-no">2</span>給液體積
            <button type="button" class="calc-help-btn" :class="{active: showFluidHelp}" @click="showFluidHelp = !showFluidHelp">
              <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
                <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" stroke-width="1.4"/>
                <rect x="7.25" y="3.6" width="1.5" height="6" fill="currentColor"/>
                <circle cx="8" cy="11.8" r="0.95" fill="currentColor"/>
              </svg>
            </button>
          </div>
          <div class="calc-bd calc-bd-fill">
            <div class="calc-help" v-if="showFluidHelp">
              <p>依據病人分組給每日總水分建議量，開立量以 5 ml 進位；上調總水分時優先提高 TPN 體積，TPN 體積大於零時加入 Priming 30 ml。</p>
              <p>水表的 Feeding 加總帶入灌食預扣，Infusion 項目加總後帶入藥物管路預扣。</p>
              <p>口服比例 = 灌食預扣 / (不含 Lipid 的 PN 體積 + 灌食預扣 + 藥物管路預扣)</p>
              <p>Fluid 建議量參考：2018 ESPGHAN/ESPEN/ESPR guidelines on pediatric parenteral nutrition: Fluid and electrolytes <a :href="espghanFluidUrl + '#tbl1'" target="_blank" rel="noopener" class="calc-link">Table 1</a>、<a :href="espghanFluidUrl + '#tbl2'" target="_blank" rel="noopener" class="calc-link">Table 2</a>、<a :href="espghanFluidUrl + '#tbl5'" target="_blank" rel="noopener" class="calc-link">Table 5</a></p>
            </div>
            <table class="table table-sm calc-table calc-fluid">
              <thead>
                <tr>
                  <th class="calc-rec-col text-end">建議量</th>
                  <th class="calc-in-col">輸入</th>
                  <th></th>
                  <th class="text-end calc-kg-col">每公斤</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in fluidRows" :key="row.key">
                  <td class="text-end">
                    <span
                      v-if="row.recommend"
                      class="calc-rec"
                      @click="applyValue(row.key, row.fill)"
                    >{{row.recommend}}</span>
                    <span v-else class="calc-none">—</span>
                  </td>
                  <td>
                    <div class="input-group input-group-sm">
                      <input
                        v-if="row.locked"
                        type="number"
                        class="form-control"
                        :value="row.lockedValue"
                        disabled
                      >
                      <input
                        v-else
                        type="number"
                        min="0"
                        :step="row.step"
                        class="form-control"
                        :class="{'calc-error': row.alert}"
                        :title="row.warning || ''"
                        v-model.number="form[row.key]"
                        @focus="onFluidFocus(row.key)"
                        @input="onFluidInput(row.key)"
                        @change="onFluidChange(row.key)"
                        @blur="onFluidBlur(row.key)"
                      >
                      <span class="input-group-text">{{row.unit}}</span>
                    </div>
                  </td>
                  <td class="calc-name">{{row.label}}</td>
                  <td class="text-end calc-num">{{row.perKg}}</td>
                </tr>
              </tbody>
            </table>
            <div class="calc-foot">
              <span>開立量 <b>{{fmt(result.volume.orderMl, 0)}}</b> ml</span>
              <span>TPN <b>{{fmt(result.volume.rateMlPerHour, 1)}}</b> ml/hr</span>
              <span>水劑 {{fmt(result.volume.aqueousMl, 1)}} + 脂肪 {{fmt(result.volume.lipidMl, 1)}}</span>
            </div>
          </div>
        </div>

        <div class="calc-card">
          <div class="calc-hd">
            總結
            <button type="button" class="calc-help-btn" :class="{active: showSummaryHelp}" @click="showSummaryHelp = !showSummaryHelp">
              <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
                <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" stroke-width="1.4"/>
                <rect x="7.25" y="3.6" width="1.5" height="6" fill="currentColor"/>
                <circle cx="8" cy="11.8" r="0.95" fill="currentColor"/>
              </svg>
            </button>
          </div>
          <div class="calc-bd calc-bd-fill">
            <div class="calc-help" v-if="showSummaryHelp">
              <p>顯示步驟 1–5 總結開立項。</p>
              <p>檢查：</p>
              <ol>
                <li>WHO REE、Schofield BMR 在病人體重 ≥3000 g 時顯示。</li>
                <li>熱量達成率依據 2018 ESPGHAN/ESPEN/ESPR guidelines on pediatric parenteral nutrition: Energy <a :href="espghanEnergyUrl + '#tbl2'" target="_blank" rel="noopener" class="calc-link">Table 2</a>、R 2.4–R 2.6 顯示</li>
                <li>脂肪佔非蛋白熱量 25–35% 以外變色</li>
                <li>滲透壓 ≥900 顯示 Central</li>
              </ol>
            </div>
            <div class="calc-stack">
              <div class="calc-seg calc-seg-cho" :style="{width: pct(result.energy.choShare)}">CHO {{fmt(result.energy.choShare * 100, 0)}}%</div>
              <div class="calc-seg calc-seg-aa" :style="{width: pct(result.energy.aaShare)}">AA</div>
              <div class="calc-seg calc-seg-lipid" :style="{width: pct(result.energy.lipidShare)}">脂 {{fmt(result.energy.lipidShare * 100, 0)}}%</div>
            </div>
            <div class="calc-sub">
              PN {{fmt(result.energy.pnKcal, 0)}} + 口服 {{fmt(result.energy.oralKcal, 0)}} =
              {{fmt(result.energy.totalKcal, 0)}} kcal = <b>{{fmt(result.energy.perKg, 0)}} kcal/kg</b>
            </div>

            <div class="calc-kv-line">
              <span>脂肪佔非蛋白熱量 <b :class="statusClass(result.checks.lipidShareStatus)">{{fmt(result.energy.lipidOfNonProtein * 100, 1)}}%</b></span>
              <span v-if="result.recommend.energy">熱量達成率 <b :class="statusClass(result.checks.energyStatus)">{{fmt(result.energy.perKg, 0)}} / {{fmt(result.recommend.energy.lo, 0)}}–{{fmt(result.recommend.energy.hi, 0)}}</b></span>
              <span>非蛋白熱量 : 氮 <b>{{result.energy.nonProteinToNitrogen ? fmt(result.energy.nonProteinToNitrogen, 0) + ' : 1' : '—'}}</b></span>
            </div>
            <template v-if="result.bmr.who !== null">
              <div class="calc-kv">
                <span>WHO REE</span>
                <b>{{perKgText(result.bmr.who)}} kcal/kg, TEE {{perKgText(result.bmr.tee)}}</b>
              </div>
              <div class="calc-kv">
                <span>Schofield BMR</span>
                <b>{{perKgText(result.bmr.schofield)}} kcal/kg, TEE {{perKgText(result.bmr.schofieldTee)}}</b>
              </div>
            </template>

            <div class="calc-block calc-block-top">
              <div class="calc-order-hd">
                <span class="calc-sub-title">開立</span>
                <span class="calc-order-stats">
                  PN Vol. <b>{{sheetValue(result.order.pnVolumeMl)}}</b> ml
                  · GIR <b :class="statusClass(result.checks.girStatus)">{{sheetValue(result.order.gir)}}</b>
                  · Osm <b :class="{'calc-central': result.checks.needsCentral}">{{sheetValue(result.order.osm)}}</b>
                </span>
                <button type="button" class="calc-order-open" @click="showOrder = true">■</button>
              </div>
              <div class="calc-sheet">
                <pn-order-grid
                  compact
                  :order="result.order"
                  :products="aminoAcidProducts"
                  v-model:product="form.aminoAcidProduct"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="calc-row calc-row-half">
        <div class="calc-card">
          <div class="calc-hd">
            <span class="calc-no">3</span>灌食與巨量營養
            <button type="button" class="calc-help-btn" :class="{active: showMacroHelp}" @click="showMacroHelp = !showMacroHelp">
              <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
                <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" stroke-width="1.4"/>
                <rect x="7.25" y="3.6" width="1.5" height="6" fill="currentColor"/>
                <circle cx="8" cy="11.8" r="0.95" fill="currentColor"/>
              </svg>
            </button>
          </div>
          <div class="calc-bd">
            <div class="calc-help" v-if="showMacroHelp">
              <p>巨量營養素建議量參考：</p>
              <ol>
                <li>糖：2018 ESPGHAN/ESPEN/ESPR/CSPEN guidelines on pediatric parenteral nutrition: Carbohydrates <a :href="espghanCarbUrl + '#undtbl2'" target="_blank" rel="noopener" class="calc-link">R 5.4</a>、<a :href="espghanCarbUrl + '#undtbl3'" target="_blank" rel="noopener" class="calc-link">R 5.6</a></li>
                <li>胺基酸：2018 ESPGHAN/ESPEN/ESPR/CSPEN guidelines on pediatric parenteral nutrition: Amino acids <a :href="espghanAaUrl + '#tbl3'" target="_blank" rel="noopener" class="calc-link">Table 3</a></li>
                <li>脂肪：2018 ESPGHAN/ESPEN/ESPR/CSPEN guidelines on pediatric parenteral nutrition: Lipids <a :href="espghanLipidUrl + '#undtbl2'" target="_blank" rel="noopener" class="calc-link">R 4.3</a>、<a :href="espghanLipidUrl + '#undtbl2'" target="_blank" rel="noopener" class="calc-link">R 4.4</a>，建議量 1–3 g/kg 沿用原 Excel 表格；Guideline 規定上限：嬰兒 ≤4、兒童 ≤3 g/kg。</li>
              </ol>
              <p>依據灌食種類與體積計算巨量/微量營養素，在帶入平均時會先扣除灌食所含的巨量營養素（所以灌食含營養超過建議量平均時會顯示 0），超過上限時輸入框顯示紅底，上限不一定等於建議量。</p>
              <p>其他檢查值：</p>
              <ol>
                <li>胺基酸濃度：周邊 ≤3%、中央 ≤4%</li>
                <li>糖濃度：周邊 ≤12.5%、中央 ≤20%</li>
                <li>GIR：2018 ESPGHAN/ESPEN/ESPR/CSPEN guidelines on pediatric parenteral nutrition: Carbohydrates <a :href="espghanCarbUrl + '#undtbl2'" target="_blank" rel="noopener" class="calc-link">R 5.4</a>、<a :href="espghanCarbUrl + '#undtbl3'" target="_blank" rel="noopener" class="calc-link">R 5.6</a></li>
                <li>Lipid infusion rate ≤0.15 g/kg/hr（以 20 hr 計算）</li>
              </ol>
            </div>
            <div class="calc-feed">
              <div class="calc-feed-item">
                <label class="calc-label">灌食種類</label>
                <select class="form-select form-select-sm" v-model="form.feedType">
                  <option value="">—</option>
                  <option v-for="row in feedOptions" :key="row.key" :value="row.label">{{row.label}}</option>
                </select>
              </div>
              <div class="calc-oral" v-if="result.oral.kcal > 0">
                口服 <b>{{fmt(result.oral.kcal, 0)}} kcal</b> · 蛋白 <b>{{fmt(result.oral.protein, 1)}} g</b>
              </div>
            </div>
            <div class="calc-hmf" v-if="showFortifier">
              <div class="calc-feed-item">
                <label class="calc-label">HMF 廠牌</label>
                <select class="form-select form-select-sm" v-model="form.fortifierBrand">
                  <option v-for="row in fortifierOptions" :key="row.key" :value="row.key">{{row.label}}</option>
                </select>
              </div>
              <div class="calc-feed-item">
                <label class="calc-label">HMF 量</label>
                <select class="form-select form-select-sm" v-model="form.fortifierLevel">
                  <option value="none">不加</option>
                  <option value="full">全量（25 ml／包）</option>
                  <option value="half">半量（50 ml／包）</option>
                </select>
              </div>
              <div class="calc-hmf-out">
                {{fmt(form.feedMl, 0)}} ml = {{fmt(result.oral.packs, 1)}} 包<br>
                HMF {{fmt(result.oral.fortifierKcal, 0)}} kcal · 蛋白 {{fmt(result.oral.fortifierProtein, 1)}} g
              </div>
            </div>
            <table class="table table-sm calc-table">
              <thead>
                <tr>
                  <th class="text-end calc-rec-col">建議 /kg/day</th>
                  <th class="calc-in-col">輸入 /kg</th>
                  <th class="calc-name-col"></th>
                  <th class="text-end">總量</th>
                  <th class="text-end">濃度</th>
                  <th class="text-end">需開立</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in macroRows" :key="row.key">
                  <td class="text-end">
                    <span v-if="row.recommend" class="calc-rec" @click="applyPerKg(row.key, row.fill)">{{row.recommend}}</span>
                    <span v-else class="calc-none">—</span>
                    <div class="calc-oral-note" v-if="row.oralNote">{{row.oralNote}}</div>
                  </td>
                  <td>
                    <div class="input-group input-group-sm">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        class="form-control"
                        :class="{'calc-error': row.alert}"
                        :title="row.warning || ''"
                        v-model.number="form.perKg[row.key]"
                      >
                      <span class="input-group-text">{{row.unit}}</span>
                    </div>
                  </td>
                  <td class="calc-name">
                    {{row.label}}
                    <div class="calc-tiny" :class="row.noteAlert ? 'calc-over' : 'calc-muted'">{{row.note}}</div>
                  </td>
                  <td class="text-end calc-num">{{row.total}}</td>
                  <td class="text-end calc-num" :class="{'calc-over': row.concAlert}">{{row.conc}}</td>
                  <td class="text-end calc-num">{{row.prescribe}}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="calc-card">
          <div class="calc-hd">
            <span class="calc-no">4</span>電解質
            <button type="button" class="calc-help-btn" :class="{active: showElectrolyteHelp}" @click="showElectrolyteHelp = !showElectrolyteHelp">
              <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
                <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" stroke-width="1.4"/>
                <rect x="7.25" y="3.6" width="1.5" height="6" fill="currentColor"/>
                <circle cx="8" cy="11.8" r="0.95" fill="currentColor"/>
              </svg>
            </button>
          </div>
          <div class="calc-bd">
            <div class="calc-help" v-if="showElectrolyteHelp">
              <p>所需電解質參考：</p>
              <ol>
                <li>2018 ESPGHAN/ESPEN/ESPR guidelines on pediatric parenteral nutrition: Fluid and electrolytes <a :href="espghanFluidUrl + '#tbl1'" target="_blank" rel="noopener" class="calc-link">Table 1</a>、<a :href="espghanFluidUrl + '#tbl2'" target="_blank" rel="noopener" class="calc-link">Table 2</a>、<a :href="espghanFluidUrl + '#tbl5'" target="_blank" rel="noopener" class="calc-link">Table 5</a></li>
                <li>2018 ESPGHAN/ESPEN/ESPR/CSPEN guidelines on pediatric parenteral nutrition: Calcium, phosphorus and magnesium <a :href="espghanCaPUrl + '#tbl1'" target="_blank" rel="noopener" class="calc-link">R 8.9</a></li>
              </ol>
              <p>帶入平均時會先扣除灌食所含的電解質；下列檢查超標時輸入框顯示紅底，滑鼠移到輸入框可看警示文字。</p>
              <p>檢查：</p>
              <ol>
                <li>Na 上限：早產兒 D1–D2 ≤3、D3 起 &lt;1500 g 則 ≤7 mEq/kg</li>
                <li>鈣磷沉積：
                  <ol type="a">
                    <li>北榮鈣/無機磷沉積檢查</li>
                    <li>鈣/有機磷沉積檢查：有機磷濃度 &lt;25 mmol/L，Ca &lt;50 mEq/L</li>
                    <li>Ca、P 同時開立時 AA 需 ≥1%</li>
                  </ol>
                </li>
                <li>無機磷/鉀比：P/K ≤3/4.4</li>
              </ol>
            </div>
            <table class="table table-sm calc-table">
              <thead>
                <tr>
                  <th class="text-end calc-rec-col">建議 /kg/day</th>
                  <th class="calc-in-col">輸入 /kg</th>
                  <th class="calc-name-col"></th>
                  <th class="text-end">總量</th>
                  <th class="text-end">濃度</th>
                  <th class="text-end">需開立</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in electrolyteRows" :key="row.key" :class="{'calc-held': row.disabled}">
                  <td class="text-end">
                    <span
                      v-if="row.recommend && !row.disabled"
                      class="calc-rec"
                      @click="applyPerKg(row.key, row.fill)"
                    >{{row.recommend}}</span>
                    <span v-else-if="row.recommend" class="calc-rec-flat">{{row.recommend}}</span>
                    <span v-else class="calc-none">—</span>
                    <div class="calc-oral-note" v-if="row.oralNote">{{row.oralNote}}</div>
                  </td>
                  <td>
                    <div class="input-group input-group-sm">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        class="form-control"
                        :class="{'calc-error': row.alert}"
                        :title="row.warning || ''"
                        v-model.number="form.perKg[row.key]"
                        :disabled="row.disabled"
                      >
                      <span class="input-group-text">{{row.unit}}</span>
                    </div>
                  </td>
                  <td class="calc-name" :title="row.warning || ''">{{row.label}}</td>
                  <td class="text-end calc-num">{{row.total}}</td>
                  <td
                    class="text-end calc-num"
                    :class="{'calc-over': row.concAlert}"
                    :title="row.warning || ''"
                  >{{row.conc}}</td>
                  <td class="text-end calc-num">{{row.prescribe}}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div class="calc-card">
        <div class="calc-hd">
          <span class="calc-no">5</span>微量元素與維生素
          <button type="button" class="calc-help-btn" :class="{active: showMicroHelp}" @click="showMicroHelp = !showMicroHelp">
            <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
              <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" stroke-width="1.4"/>
              <rect x="7.25" y="3.6" width="1.5" height="6" fill="currentColor"/>
              <circle cx="8" cy="11.8" r="0.95" fill="currentColor"/>
            </svg>
          </button>
        </div>
        <div class="calc-bd">
          <div class="calc-help" v-if="showMicroHelp">
            <p>維生素建議量參考：2018 ESPGHAN/ESPEN/ESPR/CSPEN guidelines on pediatric parenteral nutrition: Vitamins <a :href="espghanVitaminUrl + '#tbl1'" target="_blank" rel="noopener" class="calc-link">Table 1</a></p>
            <p>微量元素建議量參考：2018 ESPGHAN/ESPEN/ESPR/CSPEN guidelines on pediatric parenteral nutrition: Iron and trace minerals <a :href="espghanTraceUrl + '#tbl1'" target="_blank" rel="noopener" class="calc-link">Table 1</a></p>
            <p>病人 ≥18 y 或 &gt;40 kg 時微量元素使用 Addaven。</p>
            <p>仿單：</p>
            <ol>
              <li><a href="https://www.cscp.com.tw/zh-tw/product/30/59" target="_blank" rel="noopener" class="calc-link">Zinc Sulfate</a></li>
              <li><a href="https://www.cych.org.tw/pharm/drugnewsdetail.aspx?msg_id=3050" target="_blank" rel="noopener" class="calc-link">Lyo-povigent</a></li>
              <li><a href="https://apps.chimei.org.tw/glb1555/drugdata.aspx?imed=17P187&amp;iclass=OPD&amp;ihospital=14" target="_blank" rel="noopener" class="calc-link">Peditrace</a></li>
              <li><a href="https://www1.ndmctsgh.edu.tw/pharm/pic/medinsert/005ADD01.pdf" target="_blank" rel="noopener" class="calc-link">Addaven</a></li>
            </ol>
          </div>
          <table class="table table-sm calc-table">
            <thead>
              <tr>
                <th class="text-end calc-rec-col">建議 /kg/day</th>
                <th class="calc-in-col">輸入 /kg</th>
                <th class="calc-micro-name"></th>
                <th class="text-end calc-kg-col">總量</th>
                <th class="text-end calc-kg-col">需開立</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in microRows" :key="row.key">
                <td class="text-end">
                  <span v-if="row.recommend" class="calc-rec" @click="applyPerKg(row.key, row.fill)">{{row.recommend}}</span>
                  <span v-else class="calc-none">—</span>
                </td>
                <td>
                  <div class="input-group input-group-sm">
                    <input type="number" min="0" step="0.01" class="form-control" v-model.number="form.perKg[row.key]">
                    <span class="input-group-text">ml</span>
                  </div>
                </td>
                <td class="calc-name">{{row.label}}</td>
                <td class="text-end calc-num">{{row.total}}</td>
                <td class="text-end calc-num">{{row.prescribe}}</td>
              </tr>
            </tbody>
          </table>

          <div class="calc-row calc-row-half calc-detail">
            <div>
              <div class="calc-detail-title">維生素</div>
              <table class="table table-sm calc-table calc-micro">
                <thead>
                  <tr>
                    <th>成分</th>
                    <th class="text-end">PN</th>
                    <th class="text-end">{{feedColumnLabel}}</th>
                    <th class="text-end">建議</th>
                    <th class="text-end">達成下界</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="row in result.vitamins" :key="row.name">
                    <td>{{row.name}} <span class="calc-tiny calc-muted">{{row.unit}}{{row.per === 'day' ? '/day' : ''}}</span></td>
                    <td class="text-end calc-num">{{fmt(row.given, 2)}}</td>
                    <td class="text-end calc-num calc-muted">{{row.feed === null ? '—' : fmt(row.feed, 2)}}</td>
                    <td class="text-end calc-num calc-muted">{{rangeText(row.lo, row.hi)}}</td>
                    <td class="text-end calc-num" :class="reachClass(row.reach)">{{row.reach === null ? '—' : fmt(row.reach * 100, 0) + '%'}}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div>
              <div class="calc-detail-title">微量元素</div>
              <table class="table table-sm calc-table calc-micro">
                <thead>
                  <tr>
                    <th>成分</th>
                    <th class="text-end">PN</th>
                    <th class="text-end">{{feedColumnLabel}}</th>
                    <th class="text-end">建議</th>
                    <th class="text-end">達成下界</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="row in result.trace" :key="row.key">
                    <td>
                      {{row.label}} <span class="calc-tiny calc-muted">{{row.unit}}</span>
                      <div class="calc-tiny calc-muted" v-if="row.key === 'zn' && row.fromZinc > 0">
                        {{traceLabel}} {{fmt(row.fromProduct, 0)}} + Zinc {{fmt(row.fromZinc, 0)}}
                      </div>
                    </td>
                    <td class="text-end calc-num">{{fmt(row.given, 0)}}</td>
                    <td class="text-end calc-num calc-muted">{{row.feed === null ? '—' : fmt(row.feed, 1)}}</td>
                    <td class="text-end calc-num calc-muted">{{rangeText(row.lo, row.hi)}}</td>
                    <td class="text-end calc-num" :class="reachClass(row.reach)">{{row.reach === null ? '—' : fmt(row.reach * 100, 0) + '%'}}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      <div class="calc-actions">
        <button type="button" class="btn btn-sm calc-btn calc-btn-wide" :disabled="draftBusy" @click="saveDraft">
          暫存本頁到 VM 本機，七天後刪除資料
        </button>
        <span class="calc-draft-state" :class="{'calc-over': draftError}">{{draftError || (dirty ? "有未儲存的變更" : draftState)}}</span>
      </div>

      <div class="calc-legend">
        <span class="calc-sw calc-sw-rec"></span>綠色建議量可點擊帶入
        <span class="calc-sw calc-sw-req"></span>必填
        <span class="calc-sw calc-sw-err"></span>超出範圍
        <span class="calc-sw calc-sw-held"></span>保留欄位
      </div>
    </div>
    <pn-order-sheet
      v-if="showOrder"
      :order="result.order"
      :products="aminoAcidProducts"
      v-model:product="form.aminoAcidProduct"
      :context="orderContext"
      @close="showOrder = false"
    />
  </div>
</template>

<script>
import reference from "@shared/pnReference";
import calculator from "@shared/pnCalculator";
import PnOrderGrid from "./PnOrderGrid";
import PnOrderSheet from "./PnOrderSheet";
import { formulaTable, fortifierTable, acceptsFortifier, parenteral } from "@shared/nutrition";
import {
  fetchCalculatorDraft,
  fetchCalculatorPatient,
  saveCalculatorDraft
} from "@/services/calculatorService";

const MICRO_KEYS = ["lyopovigent", "trace", "zinc"];
const NO_PN_KEYS = ["glucose", "aminoAcid", "na", "k", "ca", "p", "orgp", "mg"];

function emptyPerKg() {
  return {
    lipid: 0, glucose: 0, aminoAcid: 0,
    na: 0, k: 0, cl: "", ca: 0, p: 0, orgp: 0, mg: 0,
    lyopovigent: 0, trace: 0, zinc: 0
  };
}

export default {
  name: "pnCalculator",
  components: { PnOrderGrid, PnOrderSheet },
  data: function() {
    return {
      lookup: null,
      lookupState: "",
      draft: null,
      draftBusy: false,
      draftState: "",
      draftError: "",
      draftId: "",
      showHelp: false,
      showFluidHelp: false,
      showSummaryHelp: false,
      showMacroHelp: false,
      showElectrolyteHelp: false,
      showMicroHelp: false,
      showOrder: false,
      espghanTraceUrl: "https://www.clinicalnutritionjournal.com/article/S0261-5614(18)31168-3/fulltext",
      espghanVitaminUrl: "https://www.clinicalnutritionjournal.com/article/S0261-5614(18)31170-1/fulltext",
      espghanCaPUrl: "https://www.clinicalnutritionjournal.com/article/S0261-5614(18)31169-5/fulltext",
      espghanAaUrl: "https://www.clinicalnutritionjournal.com/article/S0261-5614(18)31164-6/fulltext",
      espghanLipidUrl: "https://www.clinicalnutritionjournal.com/article/S0261-5614(18)31165-8/fulltext",
      espghanCarbUrl: "https://www.clinicalnutritionjournal.com/article/S0261-5614(18)31166-X/fulltext",
      espghanEnergyUrl: "https://www.clinicalnutritionjournal.com/article/S0261-5614(18)31163-4/fulltext",
      espghanFluidUrl: "https://www.clinicalnutritionjournal.com/article/S0261-5614(18)31167-1/fulltext",
      savedForm: "",
      totalPrimingBase: null,
      form: {
        hisid: "",
        fluidFromRecord: false,
        dayOfLife: "",
        weightGram: "",
        birthWeightGram: "",
        gaWeek: "",
        gaDay: "",
        phase: "",
        sex: "male",
        activity: "Sleeping",
        route: "peripheral",
        totalFluidMl: "",
        feedMl: 0,
        lineMl: 0,
        pnVolumeMl: "",
        aqueousMl: 0,
        primingMl: 30,
        feedType: "",
        fortifierBrand: "aptamil",
        fortifierLevel: "none",
        aminoAcidProduct: reference.DEFAULT_AMINO_ACID,
        perKg: emptyPerKg()
      }
    };
  },
  computed: {
    aminoAcidProducts: function() {
      return reference.AMINO_ACID_PRODUCTS;
    },
    orderContext: function() {
      const lookup = this.lookup || {};
      return {
        hisid: this.form.hisid,
        name: lookup.name || "",
        bedno: lookup.bedno || "",
        weightGram: Number(this.form.weightGram) || null
      };
    },
    formSnapshot: function() {
      return JSON.stringify(Object.assign({}, this.form, { hisid: "" }));
    },
    dirty: function() {
      return Boolean(this.savedForm) && this.formSnapshot !== this.savedForm;
    },
    phases: function() {
      return reference.PHASES;
    },
    routes: function() {
      return reference.ROUTES;
    },
    activityRows: function() {
      return reference.activityRows;
    },
    feedOptions: function() {
      return formulaTable().filter(function(row) {
        return !row.legacy;
      });
    },
    fortifierOptions: function() {
      return fortifierTable();
    },
    showFortifier: function() {
      return Boolean(this.form.feedType) && acceptsFortifier(this.form.feedType);
    },
    ageKey: function() {
      return reference.ageKeyFromDays(this.form.dayOfLife, this.form.birthWeightGram, this.form.gaWeek, this.form.gaDay);
    },
    groupWeightGram: function() {
      return Number(this.form.birthWeightGram) || Number(this.form.weightGram) || 0;
    },
    groupLabel: function() {
      if (!this.ageKey) return "";
      const label = reference.rowKey(this.ageKey, this.groupWeightGram);
      const byCurrent = reference.isPreterm(this.ageKey) &&
        !Number(this.form.birthWeightGram) && Number(this.form.weightGram) > 0;
      return byCurrent ? label + "（依當前體重）" : label;
    },
    weightKg: function() {
      return (Number(this.form.weightGram) || 0) / 1000;
    },
    ready: function() {
      return Boolean(this.ageKey) && this.weightKg > 0;
    },
    lipidMl: function() {
      return (Number(this.form.perKg.lipid) || 0) * this.weightKg * parenteral.lipidMlPerGram;
    },
    noPn: function() {
      return this.result.volume.aqueousMl <= 0;
    },
    oralPercent: function() {
      const feed = Number(this.form.feedMl) || 0;
      const total = feed + (Number(this.form.aqueousMl) || 0) + (Number(this.form.lineMl) || 0);
      return total > 0 ? calculator.round((feed / total) * 100, 1) : 0;
    },
    lookupHref: function() {
      const link = this.lookup && this.lookup.link;
      return link ? this.$router.resolve(link).href : "";
    },
    draftTime: function() {
      const value = this.draft && (this.draft.updatedAt || this.draft.createdAt);
      if (!value) return "";
      const date = new Date(value);
      return Number.isNaN(date.getTime())
        ? String(value).slice(0, 16)
        : date.toLocaleString("zh-TW", {
          month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit"
        });
    },
    applySources: function() {
      const vm = this;
      const sources = [];
      if (vm.lookup) {
        const date = vm.lookup.latestRecord ? vm.lookup.latestRecord.date : "";
        sources.push({
          key: "watermeter",
          label: "帶入水表紀錄" + (date ? "（" + date + "）" : ""),
          apply: vm.applyPatient
        });
      }
      if (vm.draft) {
        sources.push({
          key: "draft",
          label: "帶入計算器紀錄（" + vm.draftTime + "）",
          apply: vm.applyDraft
        });
      }
      return sources;
    },
    calcInput: function() {
      const form = this.form;
      return {
        ageKey: this.ageKey,
        weightKg: this.weightKg,
        weightGram: Number(this.form.weightGram) || 0,
        birthWeightGram: this.groupWeightGram,
        phase: form.phase,
        sex: form.sex,
        activity: form.activity,
        route: form.route,
        totalFluidMl: Number(form.totalFluidMl) || 0,
        feedMl: Number(form.feedMl) || 0,
        lineMl: Number(form.lineMl) || 0,
        pnVolumeMl: Number(form.pnVolumeMl) || 0,
        primingMl: Number(form.primingMl) || 0,
        oralPercent: this.oralPercent,
        feedType: form.feedType,
        fortifierBrand: form.fortifierBrand,
        fortifierLevel: form.fortifierLevel,
        aminoAcidProduct: form.aminoAcidProduct,
        perKg: form.perKg
      };
    },
    result: function() {
      return calculator.calculate(this.calcInput);
    },
    feedColumnLabel: function() {
      const ml = Number(this.form.feedMl) || 0;
      return ml > 0 && this.form.feedType ? "灌食 " + ml + " ml" : "灌食";
    },
    traceLabel: function() {
      return this.result.recommend.traceProduct.label;
    },
    fluidRows: function() {
      const result = this.result;
      const recommend = result.recommend;
      const bw = this.weightKg;
      const perKg = function(value) {
        return bw > 0 ? calculator.round(value / bw, 1) : "—";
      };
      const fluid = recommend.fluid;
      const others = (Number(this.form.feedMl) || 0) + (Number(this.form.lineMl) || 0) +
        (Number(this.form.primingMl) || 0);
      const pnLo = fluid && bw > 0 ? Math.max(0, fluid.lo * bw - others) : 0;
      const pnHi = fluid && bw > 0 ? fluid.hi * bw - others : 0;

      return [
        {
          key: "totalFluidMl",
          label: "每日總水分",
          unit: "ml",
          step: 5,
          recommend: fluid && bw > 0
            ? this.fmt(fluid.lo * bw, 0) + " – " + this.fmt(fluid.hi * bw, 0) + " ml"
            : "",
          fill: fluid && bw > 0 ? calculator.round(((fluid.lo + fluid.hi) / 2) * bw, 0) : 0,
          perKg: perKg(result.volume.totalFluidMl)
        },
        {
          key: "feedMl",
          label: "灌食預扣",
          unit: "ml",
          step: 1,
          recommend: "",
          perKg: perKg(result.volume.feedMl)
        },
        {
          key: "lineMl",
          label: "藥物管路預扣",
          unit: "ml",
          step: 0.01,
          recommend: "",
          perKg: perKg(result.volume.lineMl)
        },
        {
          key: "pnVolumeMl",
          label: "TPN 體積（含 lipid）",
          unit: "ml",
          step: 1,
          alert: Boolean(result.checks.pnVolumeWarning),
          warning: result.checks.pnVolumeWarning,
          recommend: pnHi > 0 ? this.fmt(pnLo, 0) + " – " + this.fmt(pnHi, 0) + " ml" : "",
          fill: pnHi > 0 ? calculator.round((pnLo + pnHi) / 2, 0) : 0,
          perKg: perKg(result.volume.pnVolumeMl)
        },
        {
          key: "primingMl",
          label: "Priming",
          unit: "ml",
          step: 0.01,
          recommend: "",
          perKg: "—",
          locked: result.volume.pnVolumeMl <= 0,
          lockedValue: 0
        },
        {
          key: "oralPercent",
          label: "口服比例",
          unit: "%",
          step: 1,
          recommend: "",
          perKg: "—",
          locked: true,
          lockedValue: this.oralPercent
        }
      ];
    },
    oralNotes: function() {
      const feedMl = Number(this.form.feedMl) || 0;
      const supply = this.result.oral.supplyPerKg || {};
      const vm = this;
      const note = function(key, unit) {
        if (feedMl <= 0 || !vm.form.feedType) return "";
        const value = supply[key];
        return value === null || value === undefined
          ? feedMl + " ml 無成分資料"
          : feedMl + " ml 已含 " + vm.fmt(value, 2) + " " + unit + "/kg";
      };
      return {
        lipid: note("lipid", "g"),
        glucose: note("glucose", "g"),
        aminoAcid: note("aminoAcid", "g"),
        na: note("na", "mEq"),
        k: note("k", "mEq"),
        cl: note("cl", "mEq"),
        ca: note("ca", "mEq"),
        p: note("p", "mmol"),
        mg: note("mg", "mEq")
      };
    },
    macroRows: function() {
      const result = this.result;
      const recommend = result.recommend;
      const items = result.items;
      const checks = result.checks;

      return [
        {
          key: "lipid",
          oralNote: this.oralNotes.lipid,
          label: "脂肪",
          unit: "g",
          note: this.fmt(checks.lipidRatePerKgHour, 2) + " g/kg/hr",
          recommend: this.rangeText(recommend.lipid && recommend.lipid.lo, recommend.lipid && recommend.lipid.hi, "g"),
          fill: calculator.midpoint(recommend.lipid),
          noteAlert: checks.lipidRateStatus === "over",
          total: this.fmt(items.lipid.total, 1) + " g",
          conc: "20%",
          prescribe: this.fmt(result.volume.lipidMl, 1) + " ml"
        },
        {
          key: "glucose",
          oralNote: this.oralNotes.glucose,
          label: "糖",
          unit: "g",
          note: "GIR " + this.fmt(checks.gir, 1),
          recommend: recommend.glucose
            ? this.rangeText(recommend.glucose.lo, recommend.glucose.hi, "g")
            : "",
          fill: recommend.glucose ? calculator.midpoint(recommend.glucose) : 0,
          alert: checks.girStatus === "over",
          noteAlert: checks.girStatus === "over",
          concAlert: checks.dextroseStatus === "over",
          total: this.fmt(items.glucose.total, 1) + " g",
          conc: this.fmt(items.glucose.conc, 1) + "%",
          prescribe: this.fmt(items.glucose.prescribe, 1) + " g"
        },
        {
          key: "aminoAcid",
          oralNote: this.oralNotes.aminoAcid,
          label: "胺基酸",
          unit: "g",
          note: this.routeNote,
          recommend: this.rangeText(
            recommend.aminoAcid && recommend.aminoAcid.lo,
            recommend.aminoAcid && recommend.aminoAcid.hi,
            "g"
          ),
          fill: calculator.midpoint(recommend.aminoAcid),
          alert: calculator.status(items.aminoAcid.perKg, recommend.aminoAcid) === "high",
          concAlert: checks.aminoAcidStatus === "over",
          noteAlert: checks.aminoAcidStatus === "over",
          total: this.fmt(items.aminoAcid.total, 1) + " g",
          conc: this.fmt(items.aminoAcid.conc, 1) + "%",
          prescribe: this.fmt(items.aminoAcid.prescribe, 1) + " g"
        }
      ].map(this.markNoPn);
    },
    routeNote: function() {
      const route = reference.routeFor(this.form.route);
      return route.label + " ≤" + route.maxAminoAcid + "%";
    },
    electrolyteRows: function() {
      const result = this.result;
      const recommend = result.recommend;
      const items = result.items;
      const vm = this;

      const build = function(key, label, unit, range, max) {
        const item = items[key];
        return {
          key: key,
          label: label,
          unit: unit,
          recommend: vm.rangeText(range && range.lo, range && range.hi, unit),
          fill: calculator.midpoint(range),
          oralNote: vm.oralNotes[key] || "",
          alert: calculator.status(item.perKg, range, max) === "over",
          concAlert: false,
          total: vm.fmt(item.total, 1) + " " + unit,
          conc: vm.fmt(item.conc, item.concDigits) + " " + item.concUnit,
          prescribe: vm.fmt(item.prescribe, 2) + " " + unit
        };
      };

      const rows = [
        build("na", "Na", "mEq", recommend.na, recommend.naMax),
        build("k", "K", "mEq", recommend.k),
        build("cl", "Cl", "mEq", recommend.cl),
        build("ca", "Ca", "mEq", recommend.ca),
        build("p", "P", "mmol", recommend.p),
        build("orgp", "Org_P", "ml", null),
        build("mg", "Mg", "mEq", recommend.mg)
      ];
      const checks = result.checks;

      rows[2].disabled = true;
      rows[2].alert = false;
      rows[2].total = "—";
      rows[2].conc = "—";
      rows[2].prescribe = "—";

      rows[3].alert = rows[3].alert || checks.calciumStatus === "over";
      rows[3].concAlert = checks.calciumStatus === "over";
      rows[3].warning = checks.caPWarning || "";

      rows[1].alert = rows[1].alert || checks.potassiumStatus === "over";
      rows[1].concAlert = checks.potassiumStatus === "over";
      rows[1].warning = checks.potassiumWarning
        ? checks.potassiumWarning + "（需 " + calculator.round(checks.potassiumNeeded, 1) + " mEq/L）"
        : "";

      rows[4].alert = rows[4].alert || checks.phosphorusStatus === "over";
      rows[4].concAlert = checks.phosphorusStatus === "over";
      rows[4].warning = checks.potassiumWarning || (checks.caPWarning && checks.phosphorusStatus === "over"
        ? checks.caPWarning
        : "");

      rows[5].alert = checks.organicPhosphorusStatus === "over";
      rows[5].concAlert = rows[5].alert;
      rows[5].warning = rows[5].alert ? checks.caPWarning : "";

      return rows.map(this.markNoPn);
    },
    microRows: function() {
      const result = this.result;
      const recommend = result.recommend;
      const vm = this;
      const labels = {
        lyopovigent: reference.products.lyopovigent.label,
        trace: recommend.traceProduct.label,
        zinc: reference.products.zincSulfate.label
      };
      const ranges = {
        lyopovigent: recommend.lyopovigent,
        trace: recommend.trace,
        zinc: result.zincRecommend
      };

      return MICRO_KEYS.map(function(key) {
        const item = result.items[key];
        const range = ranges[key];
        return {
          key: key,
          label: labels[key],
          recommend: vm.rangeText(range && range.lo, range && range.hi, "ml"),
          fill: calculator.midpoint(range),
          total: vm.fmt(item.total, 2) + " ml",
          prescribe: vm.fmt(item.prescribe, 2) + " ml"
        };
      });
    }
  },
  watch: {
    lipidMl: function() {
      this.syncFluid();
    }
  },
  mounted: function() {
    this.markClean();
  },
  methods: {
    markClean: function() {
      const vm = this;
      vm.$nextTick(function() {
        vm.savedForm = vm.formSnapshot;
      });
    },
    lookupPatient: function() {
      const vm = this;
      const hisid = vm.form.hisid;
      vm.lookup = null;
      vm.draft = null;
      vm.lookupState = "";
      vm.draftState = "";
      vm.draftError = "";
      if (!hisid) return;

      fetchCalculatorPatient(hisid)
        .then(function(patient) {
          vm.lookup = Object.assign({}, patient, { link: vm.patientLink(patient) });
          vm.lookupState = [patient.bedno, patient.name].filter(Boolean).join(" ") ||
            patient.hisid;
        })
        .catch(function() {
          vm.lookupState = "查無此病歷號";
        });

      fetchCalculatorDraft(hisid)
        .then(function(draft) {
          vm.draft = draft;
          vm.draftId = draft.id;
        })
        .catch(function() {
          vm.draft = null;
        });
    },
    applyPatient: function() {
      const patient = this.lookup;
      if (!patient) return;
      const days = reference.daysBetween(patient.birthdate);
      if (days !== null && days >= 0) {
        this.form.dayOfLife = days;
      }
      this.applyPrefill(patient.latestRecord && patient.latestRecord.prefill);
      const gender = String(patient.gender || "").toLowerCase();
      if (gender.indexOf("m") === 0) {
        this.form.sex = "male";
      } else if (gender.indexOf("f") === 0) {
        this.form.sex = "female";
      }
      const birthWeight = Number(patient.birthWeight) || 0;
      if (birthWeight > 0 && !patient.birthWeightUnknown) {
        this.form.birthWeightGram = birthWeight;
      }
      const osm = Number(patient.latestRecord && patient.latestRecord.osm) || 0;
      if (osm > 0) {
        this.form.route = osm >= 900 ? "central" : "peripheral";
      }
      const gaWeek = Number(patient.gaWeek) || 0;
      if (gaWeek > 0) {
        this.form.gaWeek = gaWeek;
        this.form.gaDay = Number(patient.gaDay) || 0;
      }
      this.draftState = "已帶入水表資料";
      this.markClean();
    },
    primingFor: function(pnMl) {
      return pnMl > 0 ? Number(this.form.primingMl) || 0 : 0;
    },
    syncFluid: function() {
      const form = this.form;
      const pn = calculator.round((Number(form.aqueousMl) || 0) + this.lipidMl, 2);
      form.pnVolumeMl = pn;
      form.totalFluidMl = calculator.round(
        (Number(form.feedMl) || 0) + (Number(form.lineMl) || 0) + pn + this.primingFor(pn), 2
      );
    },
    setTotalFluid: function(total, primingActive) {
      const form = this.form;
      const rest = (Number(total) || 0) - (Number(form.feedMl) || 0) - (Number(form.lineMl) || 0);
      const pn = Math.max(0, rest - (primingActive === false ? 0 : Number(form.primingMl) || 0));
      form.totalFluidMl = total;
      form.pnVolumeMl = calculator.round(pn, 2);
      form.aqueousMl = Math.max(0, pn - this.lipidMl);
    },
    setPnVolume: function(pn) {
      const form = this.form;
      form.pnVolumeMl = pn;
      form.aqueousMl = Math.max(0, (Number(pn) || 0) - this.lipidMl);
      const value = Number(pn) || 0;
      form.totalFluidMl = calculator.round(
        (Number(form.feedMl) || 0) + (Number(form.lineMl) || 0) + value + this.primingFor(value), 2
      );
    },
    onFluidFocus: function(key) {
      if (key === "totalFluidMl") {
        this.totalPrimingBase = (Number(this.form.pnVolumeMl) || 0) > 0;
      }
    },
    onFluidChange: function(key) {
      this.syncFluid();
      if (key === "totalFluidMl" && this.totalPrimingBase !== null) {
        this.totalPrimingBase = (Number(this.form.pnVolumeMl) || 0) > 0;
      }
    },
    onFluidBlur: function(key) {
      if (key === "totalFluidMl") {
        this.totalPrimingBase = null;
      }
    },
    onFluidInput: function(key) {
      if (key === "totalFluidMl") {
        this.form.fluidFromRecord = false;
        this.setTotalFluid(
          this.form.totalFluidMl,
          this.totalPrimingBase === null ? true : this.totalPrimingBase
        );
      } else if (key === "pnVolumeMl") {
        this.setPnVolume(this.form.pnVolumeMl);
      } else {
        this.syncFluid();
      }
    },
    applyPrefill: function(prefill) {
      if (!prefill) return;
      const form = this.form;
      const weightGram = prefill.weightGram > 0
        ? prefill.weightGram
        : (prefill.weightKg > 0 ? Math.round(prefill.weightKg * 1000) : 0);
      if (weightGram > 0) {
        form.weightGram = weightGram;
      }
      ["feedMl", "lineMl"].forEach(function(key) {
        form[key] = prefill[key] > 0 ? prefill[key] : 0;
      });
      form.fluidFromRecord = prefill.totalFluidMl > 0;
      if (prefill.feedType) {
        form.feedType = prefill.feedType;
        form.fortifierBrand = prefill.fortifierBrand || form.fortifierBrand;
        form.fortifierLevel = prefill.fortifierLevel || "none";
      }
      const perKg = prefill.perKg || {};
      Object.keys(form.perKg).forEach(function(key) {
        if (key !== "cl") {
          form.perKg[key] = perKg[key] > 0 ? perKg[key] : 0;
        }
      });
      form.aqueousMl = Math.max(0, (Number(prefill.pnVolumeMl) || 0) - this.lipidMl);
      if (form.aqueousMl <= 0) {
        NO_PN_KEYS.forEach(function(key) {
          form.perKg[key] = 0;
        });
      }
      this.syncFluid();
    },
    applyDraft: function() {
      if (!this.draft) return;
      const payload = this.draft.payload || {};
      Object.assign(this.form, { aminoAcidProduct: reference.DEFAULT_AMINO_ACID }, payload);
      if (payload.aqueousMl === undefined) {
        this.form.aqueousMl = Math.max(0, (Number(payload.pnVolumeMl) || 0) - this.lipidMl);
      }
      this.syncFluid();
      this.draftId = this.draft.id;
      this.draftState = "已帶入暫存";
      this.markClean();
    },
    patientLink: function(patient) {
      if (!patient || !patient.pkey) return "";
      const base = "/watermeter/pkey/" + patient.pkey;
      return patient.latestRecord
        ? base + "/dkey/" + patient.latestRecord.dkey
        : base;
    },
    saveDraft: function() {
      const vm = this;
      if (!vm.form.hisid) {
        vm.draftError = "沒有病歷號，不能暫存";
        return;
      }
      vm.draftBusy = true;
      vm.draftError = "";
      const snapshot = vm.formSnapshot;
      saveCalculatorDraft({
        id: vm.draftId || undefined,
        hisid: vm.form.hisid,
        payload: JSON.parse(JSON.stringify(vm.form))
      })
        .then(function(draft) {
          vm.draftId = draft.id;
          vm.draft = Object.assign({}, draft, { payload: JSON.parse(JSON.stringify(vm.form)) });
          vm.draftState = "已暫存";
          vm.savedForm = snapshot;
        })
        .catch(function(error) {
          vm.draftError = (error && error.message) || "暫存失敗";
        })
        .then(function() {
          vm.draftBusy = false;
        });
    },
    fmt: function(value, digits) {
      if (value === null || value === undefined || !Number.isFinite(Number(value))) {
        return "—";
      }
      const places = digits === undefined ? 1 : digits;
      return calculator.round(Number(value), places).toFixed(places);
    },
    rangeText: function(lo, hi, unit) {
      const suffix = unit ? " " + unit : "";
      if (lo === null || lo === undefined) {
        return hi === null || hi === undefined ? "" : "≤ " + this.trim(hi) + suffix;
      }
      if (hi === null || hi === undefined || hi === lo) {
        return this.trim(lo) + suffix;
      }
      return this.trim(lo) + " – " + this.trim(hi) + suffix;
    },
    trim: function(value) {
      const number = Number(value);
      if (!Number.isFinite(number)) {
        return "—";
      }
      return String(Math.round(number * 100) / 100);
    },
    pct: function(value) {
      const number = Number(value) || 0;
      return Math.max(0, Math.min(1, number)) * 100 + "%";
    },
    statusClass: function(state) {
      if (state === "over") return "calc-over";
      if (state === "high" || state === "low") return "calc-warn";
      return "";
    },
    sheetValue: function(value) {
      if (typeof value !== "number") return value;
      return value > 0 ? String(value) : "";
    },
    perKgText: function(value) {
      return this.weightKg > 0 ? this.fmt(value / this.weightKg, 0) : "—";
    },
    markNoPn: function(row) {
      if (!this.noPn || NO_PN_KEYS.indexOf(row.key) < 0 || !(Number(this.form.perKg[row.key]) > 0)) {
        return row;
      }
      return Object.assign({}, row, { alert: true, warning: "無PN" });
    },
    reachClass: function(reach) {
      return reach !== null && Math.round(reach * 100) < 100 ? "calc-warn" : "";
    },
    applyValue: function(key, value) {
      if (value === null || value === undefined) return;
      this.form[key] = value;
      this.onFluidInput(key);
    },
    applyPerKg: function(key, value) {
      if (value === null || value === undefined) return;
      const supplied = (this.result.oral.supplyPerKg || {})[key] || 0;
      this.form.perKg[key] = calculator.round(Math.max(0, value - supplied), 2);
    },
    applyVolumes: function() {
      if (!this.ready) return;
      const fluid = this.result.recommend.fluid;
      const bw = this.weightKg;
      this.form.primingMl = 30;
      if (fluid && bw > 0 && !this.form.fluidFromRecord) {
        this.setTotalFluid(calculator.round(((fluid.lo + fluid.hi) / 2) * bw, 0));
      }
      this.syncFluid();
    },
    applyDefaults: function() {
      if (!this.ready) return;
      this.applyVolumes();
      if (this.result.checks.pnVolumeWarning) return;
      const values = calculator.defaults(this.calcInput).perKg;
      const target = this.form.perKg;
      const noPn = this.noPn;
      Object.keys(target).forEach(function(key) {
        if (key !== "cl" && !(noPn && NO_PN_KEYS.indexOf(key) >= 0)) {
          target[key] = values[key];
        }
      });
      this.applyVolumes();
    }
  }
};
</script>

<style scoped>
.calculator-page {
  display: flex;
  flex-direction: column;
  min-height: 0;
  height: 100%;
}
.calculator {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  padding: 14px 16px 24px;
}
.calc-row {
  display: grid;
  gap: 12px;
  align-items: stretch;
}
.calc-row-top {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}
.calc-row-half {
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
}
.calc-card {
  background: var(--m-surface);
  border: 1px solid var(--m-border-soft);
  border-radius: 6px;
  margin-bottom: 12px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}
.calc-hd {
  background: var(--m-surface-alt);
  border-bottom: 1px solid var(--m-border);
  padding: 6px 12px;
  font-size: 13px;
  font-weight: 500;
  display: flex;
  align-items: center;
  gap: 8px;
}
.calc-no {
  width: 19px;
  height: 19px;
  border-radius: 50%;
  background: var(--m-clay);
  color: #fff;
  font-size: 11px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
}
.calc-help-btn {
  margin-left: auto;
  border: 0;
  background: none;
  padding: 0 2px;
  color: var(--m-ink-soft);
  line-height: 0;
  cursor: pointer;
}
.calc-help-btn.active { color: var(--m-clay); }
.calc-help {
  font-size: 12px;
  line-height: 1.6;
  color: var(--m-ink-soft);
  border-bottom: 1px dashed var(--m-border);
  padding-bottom: 8px;
  margin-bottom: 10px;
}
.calc-help p { margin: 0 0 6px; }
.calc-help ol { margin: 0 0 6px; padding-left: 18px; }
.calc-help ol ol { margin: 0; }
.calc-help > :last-child { margin-bottom: 0; }
.calc-bd {
  padding: 10px 12px;
}
.calc-bd-fill {
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
}
.calc-pin {
  margin-top: auto;
  padding-top: 10px;
  display: flex;
  gap: 6px;
}
.calc-pin .btn {
  flex: 1 1 0;
}
.calc-fields {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 9px;
}
.calc-span2 {
  grid-column: 1 / 3;
}
.calc-label {
  display: block;
  font-size: 11px;
  color: var(--m-ink-soft);
  margin-bottom: 2px;
}
.calc-btn {
  width: 100%;
  background: var(--m-clay);
  border-color: var(--m-clay);
  color: #fff;
}
.calc-btn-plain {
  background: var(--m-surface-alt);
  border-color: var(--m-border);
  color: var(--m-ink);
}
.calc-table {
  margin-bottom: 0;
}
.calc-table th {
  font-size: 11px;
  font-weight: 500;
  color: var(--m-ink-soft);
  white-space: nowrap;
  padding: 3px 5px;
}
.calc-table td {
  padding: 4px 5px;
  vertical-align: middle;
  font-size: 13px;
}
.calc-rec-col { width: 158px; }
.calc-in-col { width: 116px; }
.calc-kg-col { width: 80px; }
.calc-fluid .calc-rec-col { width: 110px; }
.calc-fluid .calc-in-col { width: 164px; }
.calc-name-col { width: 62px; }
.calc-micro-name { width: 120px; }
.calc-rec {
  color: var(--m-sage-deep);
  font-weight: 500;
  cursor: pointer;
  border-bottom: 1px dotted var(--m-sage-deep);
}
.calc-rec-flat {
  color: var(--m-sage-deep);
  font-weight: 500;
}
.calc-none {
  color: var(--m-ink-faint);
}
.calc-name {
  font-size: 12px;
  color: var(--m-ink-soft);
}
.calc-num {
  font-variant-numeric: tabular-nums;
}
.calc-muted { color: var(--m-ink-soft); }
.calc-tiny { font-size: 11px; }
.calc-over { color: var(--alert-red-ink); }
.calc-warn { color: var(--m-clay); }
.calc-central { color: var(--m-blue-ink); }
.calc-error {
  background: var(--alert-red-bg);
  border-color: var(--alert-red);
  color: var(--alert-red-ink);
}
.calc-held { background: var(--m-sand-pale); }
.calc-foot {
  display: flex;
  gap: 14px;
  align-items: center;
  flex-wrap: wrap;
  padding: 7px 12px;
  margin: auto -12px -10px;
  background: var(--m-surface-alt);
  border-top: 1px solid var(--m-border-soft);
  font-size: 12px;
}
.calc-feed,
.calc-hmf {
  display: flex;
  gap: 9px;
  align-items: flex-end;
  margin-bottom: 8px;
}
.calc-hmf {
  padding: 7px 9px;
  background: var(--m-sage-pale);
  border-radius: 5px;
  margin-bottom: 10px;
}
.calc-feed-item { width: 158px; }
.calc-hmf-out {
  font-size: 11px;
  color: var(--m-ink-soft);
  line-height: 1.4;
  padding-bottom: 4px;
}
.calc-stack {
  display: flex;
  height: 24px;
  border-radius: 4px;
  overflow: hidden;
  font-size: 11px;
  color: #fff;
  text-align: center;
  line-height: 24px;
}
.calc-seg { overflow: hidden; }
.calc-seg-cho { background: var(--m-blue-deep); }
.calc-seg-aa { background: var(--m-sage-deep); }
.calc-seg-lipid { background: var(--m-clay); }
.calc-sub {
  font-size: 11px;
  color: var(--m-ink-soft);
  margin-top: 4px;
}
.calc-sub-title {
  font-size: 11px;
  color: var(--m-ink-soft);
  margin-bottom: 6px;
}
.calc-block { margin-top: 10px; }
.calc-block-top {
  border-top: 1px solid var(--m-border);
  padding-top: 8px;
}
.calc-kv {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  padding: 3px 0;
}
.calc-kv-top {
  margin-top: 9px;
  border-top: 1px solid var(--m-border-soft);
  padding-top: 6px;
}
.calc-pn-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}
.calc-pn-box {
  background: var(--m-surface-alt);
  border-radius: 5px;
  padding: 5px 8px;
}
.calc-pn-t {
  font-size: 10.5px;
  color: var(--m-ink-soft);
}
.calc-pn-v {
  font-size: 19px;
  font-variant-numeric: tabular-nums;
  line-height: 1.3;
}
.calc-order-hd {
  display: flex;
  align-items: center;
  margin-bottom: 6px;
}
.calc-order-hd .calc-sub-title { margin-bottom: 0; }
.calc-order-open {
  margin-left: auto;
  border: 0;
  border-radius: 3px;
  padding: 4px 7px;
  background: var(--m-blue-ink);
  color: #fff;
  font-size: 12px;
  line-height: 1;
  cursor: pointer;
}
.calc-sheet {
  margin: 0 -4px;
  padding: 7px 4px 8px;
  background: var(--m-rose-pale);
  border-radius: 5px;
}
.calc-order-stats {
  margin-left: 10px;
  font-size: 11px;
  color: var(--m-ink-soft);
}
.calc-order-stats b,
.calc-kv-line b {
  color: var(--m-ink);
  font-weight: 600;
}
.calc-order-stats b.calc-central { color: var(--m-blue-ink); }
.calc-order-stats b.calc-over,
.calc-kv-line b.calc-over { color: var(--alert-red-ink); }
.calc-order-stats b.calc-warn,
.calc-kv-line b.calc-warn { color: var(--m-clay); }
.calc-kv-line {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 2px 10px;
  padding: 4px 0 3px;
  font-size: 11px;
  color: var(--m-ink-soft);
}
.calc-detail { margin-top: 12px; }
.calc-detail-title {
  font-size: 12px;
  font-weight: 500;
  margin-bottom: 4px;
}
.calc-micro td { font-size: 12px; padding: 2px 5px; }
.calc-micro th { padding: 2px 5px; }
.calc-group {
  font-size: 12px;
  color: var(--m-blue-ink);
  margin-top: -4px;
}
.calc-apply {
  margin-top: -3px;
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
.calc-apply .btn { height: auto; }
.calc-lookup {
  font-size: 12px;
  color: var(--m-ink-soft);
  margin-top: -3px;
}
.calc-link {
  color: var(--m-blue-ink);
}
.calc-oral-note {
  font-size: 10px;
  color: var(--m-ink-faint);
  line-height: 1.2;
}
.calc-oral {
  font-size: 12px;
  color: var(--m-ink-soft);
  padding-bottom: 6px;
}
.calc-actions {
  display: flex;
  gap: 10px;
  align-items: center;
  margin-bottom: 8px;
}
.calc-btn-wide {
  width: auto;
  padding-left: 18px;
  padding-right: 18px;
}
.calc-draft-state {
  font-size: 12px;
  color: var(--m-ink-soft);
}
.calc-legend {
  font-size: 11px;
  color: var(--m-ink-soft);
  padding: 2px 2px 0;
}
.calc-sw {
  display: inline-block;
  width: 11px;
  height: 9px;
  border-radius: 2px;
  vertical-align: -1px;
  margin: 0 3px 0 12px;
}
.calc-sw-rec { background: var(--m-sage); }
.calc-sw-req { background: #fff; border: 1px solid var(--m-clay); }
.calc-sw-err { background: var(--alert-red-bg); border: 1px solid var(--alert-red); }
.calc-sw-held { background: #f0f0f0; border: 1px dashed #dcdcdc; }
</style>
