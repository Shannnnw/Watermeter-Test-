<template>
  <div class="root">
    <div class="container flex">
      <div class="row">
        <div class="col flex py-2 m-1 border text-center">
          <div class="flex-non-grow">
            <div class="text-light bg-info fw-bold">Water Meter - 水表</div>
            <table class="table table-sm summary table-info table-borderless volume-summary">
              <thead>
                <tr>
                  <th
                    class="py-0"
                    scope="col"
                  >Total Vol.
                    <span class="text-sm text-muted">(ml)</span>
                  </th>
                  <th
                    class="py-0"
                    scope="col"
                  >GIR
                    <span class="text-sm text-muted">(mg/kg/min)</span>
                  </th>
                  <th
                    class="py-0"
                    scope="col"
                  >Na
                    <span class="text-sm text-muted">(mEq/kg/D)</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td class="text-xl">{{wm.wm_summary_volume}}</td>
                  <td
                    class="text-xl"
                    :class="{'text-warn':wm.wm_summary_gir>15}"
                  >{{wm.wm_summary_gir}}</td>
                  <td class="text-xl">{{wm.wm_summary_na}}</td>
                </tr>
              </tbody>
            </table>

            <table class="table table-sm summary table-info table-borderless nutrition-summary">
              <thead>
                <tr>
                  <th
                    class="py-0"
                    scope="col"
                    v-for="row in summaryRows"
                    :key="row.key"
                  >{{row.label}}
                    <span class="text-sm text-muted">{{row.unit}}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td
                    v-for="row in summaryRows"
                    :key="row.key"
                  >
                    <div class="tsplit">
                      <div
                        class="tsplit-total"
                        :class="{'text-warn':row.key==='fluid'&&(nutrition.fluid_total>160||nutrition.fluid_total<60)}"
                      >{{nutritionDisplay(nutrition[row.key+'_total'])}}</div>
                      <div class="tsplit-parts">
                        <div class="tsplit-part">
                          <div class="tsplit-label">Enteral</div>
                          <div>{{nutritionDisplay(nutrition[row.key+'_ent'])}}</div>
                        </div>
                        <div class="tsplit-part">
                          <div class="tsplit-label">Parenteral</div>
                          <div>{{nutritionDisplay(nutrition[row.key+'_par'])}}</div>
                        </div>
                      </div>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
            <div
              class="text-xs text-warn"
              v-show="feedFormulaUnknown"
            >奶種 [{{feedFormulaUnknown}}] 未對應成分表，以 [HA1與其他] 成份計算水表營養合計欄位</div>
          </div>
          <div class="scrollable flex-grow">
            <div class="text-light bg-info text-sm">
              <span class="ps-2 fw-bold">Feeding</span>
              <div class="add-btn float-end">
                <div
                  class="relative px-2"
                  @click="addFeed($event)"
                > +</div>
              </div>
              <div
                class="add-btn float-end px-2"
                @click="clearFeed"
              >
                <span>&times;</span>
              </div>
            </div>

            <datalist id="feed_type">
            <option value="BM"></option>
            <option value="PreNAN1"></option>
            <option value="PreNAN2"></option>
            <option value="Illuma LBW"></option>
            <option value="Alfare"></option>
            <option value="Nutramigen"></option>
            <option value="Pregestimil"></option>
            <option value="HA1及其他"></option>
            </datalist>

            <div
              class="composition-pop"
              v-if="hoverComposition"
              :style="hoverStyle"
            >
              <div class="composition-title">{{hoverComposition.label}}
                <span class="composition-basis">{{hoverBasis}}</span>
              </div>
              <div
                class="composition-calc"
                v-if="hoverCalcNote"
              >{{hoverCalcNote}}</div>
              <div class="composition-body">
                <template
                  v-for="group in compositionGroups"
                  :key="group.category"
                >
                  <div class="composition-group">{{group.label}}</div>
                  <div
                    class="composition-row"
                    v-for="row in group.rows"
                    :key="row.key"
                  >
                    <span class="composition-name">{{row.nameEn}}</span>
                    <span class="composition-value">{{compositionValue(row)}}
                      <span class="composition-unit">{{row.unit}}</span>
                    </span>
                  </div>
                </template>
              </div>
            </div>

            <table
              class="table table-sm feed-table"
              v-show="feedVol.length>0"
            >
              <thead>
                <tr>
                  <th
                    class="py-0"
                    scope="col"
                  >種類</th>
                  <th
                    class="py-0"
                    scope="col"
                  >濃度
                    <span class="text-xs text-muted">(kcal/ml)</span>
                  </th>
                  <th
                    class="py-0"
                    scope="col"
                  >每日
                    <span class="text-xs text-muted">(餐)</span>
                  </th>
                  <th
                    class="py-0"
                    scope="col"
                  >每餐
                    <span class="text-xs text-muted">(ml)</span>
                  </th>
                  <th class="feed-remove-col"></th>
                </tr>
              </thead>
              <tbody>
                <template
                  v-for="(e,i) in feedVol"
                  :key="i"
                >
                <tr :class="{'feed-row-open':isBreastMilk(e)}">
                  <td>
                    <input
                      list="feed_type"
                      type="text"
                      :class="{'input-ok':e.item!=''}"
                      class="form-control form-control-sm py-0"
                      v-model="e.item"
                      @mouseenter="showFeedComposition(e.item, $event)"
                      @mouseleave="hideComposition"
                    >
                  </td>
                  <td>
                    <select
                      class="form-select form-select-sm py-0"
                      :class="{'input-ok':e.concentration>0}"
                      :disabled="isBreastMilk(e)"
                      v-model.number="e.concentration"
                    >
                      <option :value="0">預設 {{feedDefaultKcal(e.item)}}</option>
                      <option
                        v-for="option in concentrationOptions"
                        :key="option"
                        :value="option"
                      >{{option}}</option>
                    </select>
                  </td>
                  <td>
                    <input
                      type="number"
                      min="1"
                      max="24"
                      form="novalidatedform"
                      :class="{'input-ok':e.freq>0}"
                      class="form-control form-control-sm py-0 text-center"
                      v-model="e.freq"
                    >
                  </td>
                  <td>
                    <div class="tooltip-container relative">
                      <input
                        type="number"
                        min="0"
                        form="novalidatedform"
                        :class="{'input-ok':e.amount>0}"
                        class="form-control form-control-sm py-0 text-center"
                        v-model="e.amount"
                      >
                      <span
                        class="tooltiptext offset-40 no-arrow"
                        v-if="wm.bw>0&&e.amount>0&&e.freq>0"
                      >{{Math.round((e.amount*e.freq)/wm.bw*1000)}}
                        <span class="text-xs">ml/kg/day</span>
                      </span>
                    </div>
                  </td>
                  <td>
                    <button
                      type="button"
                      tabindex="-1"
                      class="btn-close"
                      aria-label="移除"
                      @click="removeFeed(i)"
                    ></button>
                  </td>
                </tr>
                <tr
                  v-if="isBreastMilk(e)"
                  class="feed-bm-row"
                >
                  <td colspan="5">
                    <div class="feed-bm-fields">
                      <div class="input-group input-group-sm">
                        <span class="input-group-text py-0 bg-input-tag px-1">HMF</span>
                        <select
                          class="form-select"
                          :class="{'input-ok':e.fortifierLevel&&e.fortifierLevel!=='none'}"
                          :value="e.fortifierLevel || 'none'"
                          @change="e.fortifierLevel = $event.target.value"
                        >
                          <option value="none">無</option>
                          <option value="half">半量</option>
                          <option value="full">全量</option>
                          <option value="custom">自訂</option>
                        </select>
                      </div>
                      <div class="input-group input-group-sm">
                        <span class="input-group-text py-0 bg-input-tag px-1">包數</span>
                        <input
                          type="number"
                          min="0"
                          step="0.5"
                          form="novalidatedform"
                          class="form-control text-center"
                          :disabled="!e.fortifierLevel||e.fortifierLevel==='none'"
                          v-model.number="e.fortifierPacks"
                        >
                        <span class="input-group-text py-0 bg-input-tag px-1">包/餐</span>
                      </div>
                      <div class="input-group input-group-sm">
                        <span class="input-group-text py-0 bg-input-tag px-1">廠牌</span>
                        <select
                          class="form-select"
                          v-model="fortifierBrand"
                          @mouseenter="showFortifierComposition($event)"
                          @mouseleave="hideComposition"
                        >
                          <option
                            v-for="(item, key) in fortifiers"
                            :key="key"
                            :value="key"
                          >{{item.label}}</option>
                        </select>
                      </div>
                    </div>
                  </td>
                </tr>
                </template>
              </tbody>
            </table>

            <div class="container mt-0">
              <div class="row">
                <div class="col-6 px-0 pe-1">
                  <div class="input-group input-group-sm mb-3">
                    <span class="input-group-text py-0 bg-input-tag px-1">總餐數</span>
                    <input
                      type="number"
                      min="1"
                      max="24"
                      step="1"
                      form="novalidatedform"
                      class="form-control text-center"
                      :placeholder="feedMealsDefault"
                      v-model="wm.feed_freq_total"
                    >
                    <span class="input-group-text py-0 bg-input-tag px-1">餐</span>
                  </div>
                </div>
                <div class="col-6 px-0">
                  <div class="input-group input-group-sm mb-3">
                    <span class="input-group-text py-0 bg-input-tag px-1">總量</span>
                    <input
                      type="number"
                      readonly
                      tabindex="-1"
                      class="form-control text-center"
                      v-model="wm.feed_total"
                    >
                    <span class="input-group-text py-0 bg-input-tag px-1">ml</span>
                  </div>
                </div>
              </div>
            </div>

            <div class="text-light bg-info text-sm fw-bold">Lipid
              <div
                class="add-btn float-end px-2"
                @click="clearLipid"
              >
                <span>&times;</span>
              </div>
            </div>
            <div class="container mt-1">
              <div class="row">
                <div class="col-4 px-0 tooltip-container">
                  <div class="input-group input-group-sm mb-3">
                    <span class="input-group-text py-0 bg-input-tag px-1">目標</span>
                    <input
                      :class="{'input-error':wm.lipid_perKg>3.5,'input-warn':wm.lipid_perKg>3,'input-ok':wm.lipid_perKg>0}"
                      type="number"
                      step="0.1"
                      min="0"
                      max="4"
                      form="novalidatedform"
                      class="form-control text-center"
                      v-model="wm.lipid_perKg"
                    >
                    <span class="tooltiptext">
                      <div class="mx-1">建議 0.5-3 g/kg/day</div>
                    </span>
                    <span class="input-group-text py-0 bg-input-tag px-1">g/kg</span>
                  </div>
                </div>
                <div class="col-4 px-0">
                  <div class="input-group input-group-sm mb-3">
                    <span class="input-group-text py-0 bg-input-tag px-1">in 20hr
                    </span>
                    <input
                      type="number"
                      readonly
                      tabindex="-1"
                      class="form-control text-center"
                      v-model="wm.lipid_perHour"
                    >
                    <span class="input-group-text py-0 bg-input-tag px-1">ml/hr
                    </span>
                  </div>
                </div>
                <div class="col-4 px-0 px-1">
                  <div class="input-group input-group-sm mb-3">
                    <span class="input-group-text py-0 bg-input-tag px-1">總量</span>
                    <input
                      type="number"
                      step="1"
                      min="0"
                      form="novalidatedform"
                      readonly
                      tabindex="-1"
                      class="form-control text-center"
                      v-model="wm.lipid_perDay"
                    >
                    <span class="input-group-text py-0 bg-input-tag px-1">ml</span>
                  </div>
                </div>
              </div>
            </div>

            <div class="text-light bg-info text-sm mt-2">
              <span class="ps-2 fw-bold">Bolus Infusion</span>
              <div class="add-btn float-end">
                <div
                  class="relative px-2 tooltip-container"
                  v-on:click="addBolusVol($event)"
                > +
                  <span class="tooltiptext snap-button px-1 width-80px text-start">
                    <div
                      class="mx-1 add-hover"
                      v-on:click="addBolusVol_transfusion($event)"
                    >血品(15ml/kg)</div>
                  </span>
                </div>
              </div>

            </div>

            <datalist id="infusion_item">
              <option
                v-for="item in bolusItems"
                :key="item"
                :value="item"
              ></option>
            </datalist>
            <div
              class="text-muted mb-3"
              v-show="bolusVol.length==0"
            >no data</div>
            <table
              class="table table-sm"
              v-show="bolusVol.length>0"
            >
              <thead>
                <tr>
                  <th
                    class="py-0"
                    scope="col"
                  >Item</th>
                  <th
                    class="py-0 route-col"
                    scope="col"
                  >Route</th>
                  <th
                    class="py-0 w100p"
                    scope="col"
                  >ml/day</th>
                  <th
                    class="py-0 w100p"
                    scope="col"
                  >Na(mEq/L)</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="(e,i) in bolusVol"
                  :key="i"
                >
                  <td>
                    <div class="bolus-item-cell">
                      <input
                        type="text"
                        :class="{'input-ok':e.item!=''}"
                        class="form-control form-control-sm item py-0"
                        list="infusion_item"
                        v-model="e.item"
                        @input="readBolusItem(e)"
                        v-on:keydown="completeBolusItem(e, $event)"
                      >
                      <span
                        class="bolus-hint"
                        v-if="infusionSuggestion(e.item)"
                      >{{infusionSuggestion(e.item)}}<span class="bolus-hint-key">Tab</span></span>
                    </div>
                  </td>
                  <td>
                    <select
                      class="form-select form-select-sm py-0 route-select"
                      :class="{'input-ok':bolusRoute(e)==='PO'}"
                      :value="bolusRoute(e)"
                      @change="chooseRoute(e, $event.target.value)"
                    >
                      <option
                        v-for="route in bolusRoutes"
                        :key="route"
                        :value="route"
                      >{{route}}</option>
                    </select>
                  </td>
                  <td>
                    <div class="tooltip-container relative">
                      <input
                        type="number"
                        :class="{'input-ok':e.perDay>0&&e.perDay/wm.bw*1000<=150,'input-error':e.perDay/wm.bw*1000>150}"
                        min="0"
                        step="1"
                        class="form-control form-control-sm value py-0 text-center w100"
                        v-model="e.perDay"
                      >
                      <span
                        class="tooltiptext offset-40 no-arrow"
                        v-if="wm.bw>0"
                      ><span
                          class="text-xs me-1"
                          v-if="bolusParse(e)&&bolusParse(e).dosesPerDay"
                        >{{bolusParse(e).perDose}}×{{roundTo(bolusParse(e).dosesPerDay,2)}} ·</span>{{Math.round(e.perDay/wm.bw*1000)}}
                        <span class="text-xs">ml/kg/day</span>
                      </span>
                    </div>
                  </td>
                  <td>
                    <div class="tooltip-container relative">
                      <input
                        type="number"
                        :class="{'input-ok':e.perDay*e.na/wm.bw>0&&e.perDay*e.na/wm.bw<4,'input-warn':e.perDay*e.na/wm.bw>=4&&e.perDay*e.na/wm.bw<6,'input-error':e.perDay*e.na/wm.bw>=6}"
                        min="0"
                        step="5"
                        class="form-control form-control-sm value py-0 text-center w100"
                        v-model="e.na"
                      >
                      <span
                        class="tooltiptext offset-40 no-arrow"
                        v-if="wm.bw>0&&e.perDay>0&&e.na>0"
                      >{{roundTo(e.perDay*e.na/wm.bw,1)}}
                        <span class="text-xs">mEq/kg/day</span>
                      </span>
                    </div>
                  </td>
                  <td>
                    <button
                      type="button"
                      tabindex="-1"
                      class="btn-close"
                      aria-label="移除"
                      @click="removeBolusVol(i)"
                    ></button>
                  </td>
                </tr>
              </tbody>
            </table>

            <div class="text-light bg-info text-sm ps-3 fw-bold">Continous Infusion
              <div class="add-btn float-end">
                <div
                  class="relative px-2 tooltip-container"
                  v-on:click="addContVol($event)"
                > +
                  <span class="tooltiptext snap-button px-1 width-80px text-start">
                    <div
                      class="mx-1 add-hover"
                      v-on:click="addContVol_Aline_S($event)"
                    >A-line S</div>
                    <div
                      class="mx-1 add-hover"
                      v-on:click="addContVol_Aline_HS($event)"
                    >A-line 1/2S</div>
                    <div
                      class="mx-1 add-hover"
                      v-on:click="addContVol_D10W($event)"
                    >D10W</div>
                    <div
                      class="mx-1 add-hover"
                      v-on:click="addContVol_Taita5($event)"
                    >Taita5</div>
                    <div
                      class="mx-1 add-hover"
                      v-on:click="addContVol_PN($event)"
                    >PN</div>
                    <div
                      class="mx-1 add-hover"
                      v-on:click="addContVol_Numeta($event)"
                    >Numeta G13E</div>
                  </span>
                </div>
              </div>
            </div>
            <div
              class="text-muted mb-3"
              v-show="continousVol.length==0"
            >no data</div>
            <table
              class="table table-sm"
              v-show="continousVol.length>0"
            >
              <thead>
                <tr>
                  <th
                    class="py-0 "
                    scope="col"
                  >Item</th>
                  <th
                    class="py-0"
                    scope="col"
                  >ml/hr</th>
                  <th
                    class="py-0"
                    scope="col"
                  >ml/day</th>
                  <th
                    class="py-0"
                    scope="col"
                  >Dex.(%)</th>
                  <th
                    class="py-0"
                    scope="col"
                  >Na(mEq/L)</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="(e,i) in continousVol"
                  :key="i"
                >
                  <td>
                    <div class="tooltip-container relative bolus-item-cell">
                      <input
                        type="text"
                        :class="{'input-ok':e.item!=''&&e.item.toString().toLowerCase().trim()!='pn','input-selected':e.item.toString().toLowerCase().trim()=='pn'}"
                        class="form-control form-control-sm item py-0 text-center"
                        list="infusion_item"
                        v-model="e.item"
                        v-on:keydown="completeInfusionItem(e, $event)"
                      >
                      <span
                        class="bolus-hint"
                        v-if="infusionSuggestion(e.item)"
                      >{{infusionSuggestion(e.item)}}<span class="bolus-hint-key">Tab</span></span>
                      <span
                        class="tooltiptext p-0 px-1 offset-40 no-arrow"
                        v-if="e.item.toString().toLowerCase().trim()=='pn'"
                      >
                        <span class="text-xs">(連結PN表格)</span>
                      </span>
                    </div>
                  </td>
                  <td>
                    <div class="tooltip-container relative">
                      <input
                        type="number"
                        :readonly="e.item.toString().toLowerCase().trim()=='pn'"
                        :class="{'input-grey':e.item.toString().toLowerCase().trim()=='pn','input-ok':e.perDay>0&&e.perDay/wm.bw*1000<=120,'input-warn':e.perDay>0&&e.perDay/wm.bw*1000>120&&e.perDay/wm.bw*1000<=150,'input-error':e.perDay/wm.bw*1000>150}"
                        min="0"
                        step="0.1"
                        form="novalidatedform"
                        class="form-control form-control-sm value py-0 text-center"
                        v-model="e.perHour"
                        @input="markRateBasis(e, 'hour')"
                      >
                      <span
                        class="tooltiptext offset-40 no-arrow"
                        v-if="wm.bw>0"
                      >{{Math.round(e.perDay/wm.bw*1000)}}
                        <span class="text-xs">ml/kg/day</span>
                      </span>
                    </div>
                  </td>
                  <td><input
                      type="number"
                      :readonly="!isNumetaRow(e)"
                      :tabindex="isNumetaRow(e)?0:-1"
                      :class="{'input-ok':isNumetaRow(e)&&e.perDay>0}"
                      min="0"
                      step="0.1"
                      form="novalidatedform"
                      class="form-control form-control-sm value py-0 text-center"
                      v-model="e.perDay"
                      @input="markRateBasis(e, 'day')"
                    ></td>
                  <td>
                    <div class="tooltip-container relative">
                      <input
                        type="number"
                        :readonly="isLockedInfusion(e)"
                        :class="{'input-grey':isLockedInfusion(e),'input-ok':e.dex>0&&e.dex<=20,'input-warn':e.dex>20&&e.dex<=25,'input-error':e.dex>25}"
                        min="0"
                        step="1"
                        form="novalidatedform"
                        class="form-control form-control-sm value py-0 text-center"
                        v-model="e.dex"
                      >
                      <span
                        class="tooltiptext offset-40 no-arrow"
                        v-if="wm.bw>0&&e.perDay*e.dex>0"
                      >GIR {{roundTo(e.perDay*e.dex*10/wm.bw*1000/24/60,1)}}</span>
                    </div>
                  </td>
                  <td>
                    <div class="tooltip-container relative">
                      <input
                        type="number"
                        :readonly="isLockedInfusion(e)"
                        :class="{'input-grey':isLockedInfusion(e),'input-ok':e.na>0&&e.perDay*e.na/wm.bw<4,'input-error':e.perDay*e.na/wm.bw>=6,'input-warn':e.perDay*e.na/wm.bw>=4}"
                        min="0"
                        step="5"
                        form="novalidatedform"
                        class="form-control form-control-sm value py-0 text-center"
                        v-model="e.na"
                      >
                      <span
                        class="tooltiptext offset-40 no-arrow"
                        v-if="wm.bw>0&&e.perDay>0&&e.na>0"
                      >{{roundTo(e.perDay*e.na/wm.bw,1)}}
                        <span class="text-xs">mEq/kg/D</span>
                      </span>
                    </div>
                  </td>
                  <td>
                    <button
                      type="button"
                      tabindex="-1"
                      class="btn-close"
                      aria-label="移除"
                      v-on:click="removeContVol(i)"
                    ></button>
                  </td>
                </tr>
              </tbody>
            </table>

          </div>
        </div>
        <div class="col flex py-2 m-1 border text-center">
          <div class="flex-non-grow">
            <div class="text-light bg-info">
              <span class="ps-2 fw-bold">PN Summary</span>
              <div
                class="add-btn float-end px-2"
                @click="()=>toggleExpress=!toggleExpress"
              >
                ■</div>
            </div>
            <table class="table table-sm summary table-info table-borderless">
              <thead>
                <tr>
                  <th
                    class="py-0"
                    scope="col"
                  >PN Vol.
                    <span class="text-sm text-muted">(ml)</span>
                  </th>
                  <th
                    class="py-0"
                    scope="col"
                  >Inf. Rate
                    <span class="text-sm text-muted">(ml/hr)</span>
                  </th>
                  <th
                    class="py-0"
                    scope="col"
                  >GIR
                    <span class="text-sm text-muted">(mg/kg/min)</span>
                  </th>
                  <th
                    class="py-0"
                    scope="col"
                  >Osm
                    <span class="text-sm text-muted">(mOsm/L)</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td class="text-xl py-0">{{pn.pn_summary_volume}}</td>
                  <td class="text-xl py-0">{{pn.pn_summary_rate}}</td>
                  <td
                    class="text-xl py-0"
                    :class="{'text-warn':pn.pn_summary_gir>15}"
                  >{{pn.pn_summary_gir}}</td>
                  <td
                    class="text-xl py-0"
                    :class="{'text-central':pn.pn_summary_osm>=900}"
                  >{{pn.pn_summary_osm}}
                    <span
                      class="centraltooltip"
                      v-show="pn.pn_summary_osm>=900"
                    >
                      <div class="mx-1">需central line</div>
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <div class="scrollable flex-grow">
            <div class="text-light bg-info text-sm fw-bold">Parental Nutrition Volume</div>
            <div class="container">
              <div class="row ">
                <div class="col-4 px-0">
                  <div class="input-group input-group-sm mb-3 mt-1 tooltip-container">
                    <span class="input-group-text py-0 px-1">Desired</span>
                    <input
                      type="number"
                      :class="{'input-error':pn_perKg>150&&pn.bw,'input-warn':pn_perKg>120&&pn.bw,'input-ok':pn_perKg>0}"
                      min="0"
                      step="2"
                      class="form-control text-center"
                      v-model="pn.pn_desired"
                    >
                    <span
                      class="tooltiptext no-arrow offset-20"
                      v-show="pn_perKg&&pn.bw"
                    >
                      <div class="mx-1">{{pn_perKg}}
                        <span class="text-xs"> ml/kg/day</span>
                      </div>
                    </span>
                    <span class="input-group-text py-0 px-1">ml</span>
                  </div>
                </div>
                <div class="col-4 px-0">
                  <div class="input-group input-group-sm mb-3 mt-1 px-1 tooltip-container">
                    <span class="input-group-text py-0 px-1">Priming</span>
                    <input
                      type="number"
                      :class="{'input-error':pn.pn_priming>50,'input-warn':pn.pn_priming>0&&(pn.pn_priming>30||pn.pn_priming<30),'input-ok':pn.pn_priming==30}"
                      min="0"
                      step="1"
                      class="form-control text-center"
                      v-model="pn.pn_priming"
                    >
                    <span class="tooltiptext offset-40">
                      <div class="mx-1">預設30ml</div>
                    </span>
                    <span class="input-group-text py-0 px-1">ml</span>
                  </div>
                </div>
                <div class="col-4 px-0">
                  <div class="input-group input-group-sm mb-3 mt-1 tooltip-container">
                    <span class="input-group-text py-0 px-1">Prescribe</span>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      readonly
                      tabindex="-1"
                      class="form-control text-center"
                      v-model="pn.pn_prescribe"
                    >
                    <span
                      class="tooltiptext offset-40"
                      :class="{'showtooltip':pn.pn_prescribe>0&&pn.pn_prescribe<50}"
                    >開立量需大於50ml</span>
                    <span class="input-group-text py-0 px-1">ml</span>
                  </div>
                </div>
              </div>
            </div>

            <div class="text-light bg-info text-sm fw-bold">Macro Nutrition</div>
            <table class="table table-sm">
              <thead>
                <tr>
                  <th
                    class="py-0"
                    scope="col"
                  >Item</th>
                  <th
                    class="py-0"
                    scope="col"
                  >Target</th>
                  <th
                    class="py-0"
                    scope="col"
                  >Concentrate</th>
                  <th
                    class="py-0"
                    scope="col"
                  >Prescribe</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td
                    class="text-sm pointer"
                    @click="()=>{if(pn.aa_perKg==0){pn.aa_perKg=3}else{pn.aa_perKg=''};clampNumetaFloor('aa')}"
                  >AA</td>
                  <td>
                    <div class="input-group input-group-sm tooltip-container">
                      <input
                        type="number"
                        :class="{'input-grey':numetaAuto('aa'),'input-error':pn.aa_perKg>4,'input-warn':pn.aa_perKg>3.5&&pn.aa_perKg<=4,'input-ok':pn.aa_perKg>0&&pn.aa_perKg<=3.5}"
                        min="0"
                        step="0.1"
                        max="5"
                        class="form-control form-control-sm text-center py-0"
                        v-model="pn.aa_perKg"
                        @change="clampNumetaFloor('aa')"
                      >
                      <span class="tooltiptext">建議 2-3 g/kg/day</span>
                      <span class="input-group-text py-0 text-xs">g/kg</span>
                    </div>
                  </td>
                  <td>
                    <div class="input-group input-group-sm tooltip-container">
                      <input
                        type="number"
                        min="0"
                        step="0.1"
                        readonly
                        tabindex="-1"
                        :class="{'input-error':pn.aa_conc>5}"
                        class="form-control form-control-sm text-center py-0"
                        v-model="pn.aa_conc"
                      >
                      <span
                        class="tooltiptext"
                        :class="{'showtooltip':pn.aa_conc>5}"
                      >AA濃度需小於5%</span>
                      <span class="input-group-text py-0 text-xs">%</span>
                    </div>
                  </td>
                  <td>
                    <div class="input-group input-group-sm">
                      <input
                        type="number"
                        min="0"
                        step="0.1"
                        readonly
                        tabindex="-1"
                        class="form-control form-control-sm py-0 text-center"
                        v-model="pn.aa_prescribe"
                      >
                      <span class="input-group-text py-0 text-xs">g</span>
                    </div>
                  </td>
                </tr>
                <tr>
                  <td class="text-sm">Glu</td>
                  <td>
                    <div class="input-group input-group-sm">
                      <input
                        type="number"
                        min="0"
                        step="0.1"
                        readonly
                        tabindex="-1"
                        :class="{'input-grey':numetaGlucosePerKg>0}"
                        class="form-control form-control-sm py-0 text-center"
                        :value="gluTargetDisplay"
                      >
                      <span class="input-group-text py-0 text-xs">g/kg</span>
                    </div>
                  </td>
                  <td>
                    <div class="input-group input-group-sm">
                      <input
                        type="number"
                        :class="{'input-ok':pn.glu_conc>0&&pn.glu_conc<=20,'input-warn':pn.glu_conc>20&&pn.glu_conc<=25,'input-error':pn.glu_conc>25}"
                        min="0"
                        max="25"
                        step="1"
                        class="form-control form-control-sm py-0 text-center"
                        v-model="pn.glu_conc"
                      >
                      <span class="input-group-text py-0 text-xs">%</span>
                    </div>
                  </td>
                  <td>
                    <div class="input-group input-group-sm">
                      <input
                        type="number"
                        min="0"
                        step="0.1"
                        readonly
                        tabindex="-1"
                        class="form-control form-control-sm py-0 text-center"
                        v-model="pn.glu_prescribe"
                      >
                      <span class="input-group-text py-0 text-xs">g</span>
                    </div>

                  </td>
                </tr>
              </tbody>
            </table>

            <div class="text-light bg-info text-sm fw-bold">Electrolyte</div>
            <table class="table table-sm">
              <thead>
                <tr>
                  <th
                    class="py-0"
                    scope="col"
                  >Item</th>
                  <th
                    class="py-0 w160p"
                    scope="col"
                  >Target/Day</th>
                  <th
                    class="py-0"
                    scope="col"
                  >Concentrate</th>
                  <th
                    class="py-0"
                    scope="col"
                  >Prescribe</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td
                    class="text-sm pointer"
                    @click="()=>{if(pn.na_perKg==0){pn.na_perKg=2}else{pn.na_perKg=''};clampNumetaFloor('na')}"
                  >Na</td>
                  <td>
                    <div class="input-group input-group-sm tooltip-container">
                      <input
                        type="number"
                        :class="{'input-grey':numetaAuto('na'),'input-error':pn.na_perKg>6,'input-warn':pn.na_perKg>4&&pn.na_perKg<=6,'input-ok':pn.na_perKg>0&&pn.na_perKg<=4}"
                        min="0"
                        max="8"
                        step="0.1"
                        class="form-control form-control-sm py-0 text-center"
                        v-model="pn.na_perKg"
                        @change="clampNumetaFloor('na')"
                      >
                      <span class="tooltiptext offset-80">建議 2-4 mEq/kg/day</span>

                      <span class="input-group-text py-0 text-xs">mEq/kg</span>
                    </div>
                  </td>
                  <td>
                    <div class="input-group input-group-sm tooltip-container">
                      <input
                        type="number"
                        min="0"
                        step="0.1"
                        class="form-control form-control-sm py-0 text-center"
                        :class="{'input-error':pn.orgp_conc&&(pn.na_conc<2*pn.orgp_conc)}"
                        readonly
                        tabindex="-1"
                        v-model="pn.na_conc"
                      >
                      <span
                        class="tooltiptext-notshow"
                        :class="{'showtooltip':pn.orgp_conc&&(pn.na_conc<2*pn.orgp_conc)}"
                      >Na:有機磷 需>2</span>
                      <span class="input-group-text py-0 text-xs">mEq/L</span>

                    </div>
                  </td>
                  <td>
                    <div class="input-group input-group-sm">
                      <input
                        type="number"
                        min="0"
                        step="0.1"
                        class="form-control form-control-sm py-0 text-center"
                        readonly
                        tabindex="-1"
                        v-model="pn.na_prescribe"
                      >
                      <span class="input-group-text py-0 text-xs">mEq</span>
                    </div>

                  </td>
                </tr>
                <tr>
                  <td
                    class="text-sm pointer"
                    @click="()=>{if(pn.k_perKg==0){pn.k_perKg=2}else{pn.k_perKg=''};clampNumetaFloor('k')}"
                  >K</td>
                  <td>
                    <div class="input-group input-group-sm tooltip-container">
                      <input
                        :class="{'input-grey':numetaAuto('k'),'input-error':pn.k_perKg>4,'input-warn':pn.k_perKg>3&&pn.k_perKg<=4,'input-ok':pn.k_perKg>0&&pn.k_perKg<=3}"
                        type="number"
                        min="0"
                        max="4"
                        step="0.1"
                        class="form-control form-control-sm py-0 text-center"
                        v-model="pn.k_perKg"
                        @change="clampNumetaFloor('k')"
                      >
                      <span class="tooltiptext offset-80">建議 2-3 mEq/kg/day</span>
                      <span class="input-group-text py-0 text-xs">mEq/kg</span>
                    </div>
                  </td>
                  <td>
                    <div class="input-group input-group-sm">
                      <input
                        type="number"
                        min="0"
                        step="0.1"
                        class="form-control form-control-sm py-0 text-center"
                        readonly
                        tabindex="-1"
                        v-model="pn.k_conc"
                      >
                      <span class="input-group-text py-0 text-xs">mEq/L</span>
                    </div>
                  </td>
                  <td>
                    <div class="input-group input-group-sm">
                      <input
                        type="number"
                        min="0"
                        step="0.1"
                        class="form-control form-control-sm py-0 text-center"
                        readonly
                        tabindex="-1"
                        v-model="pn.k_prescribe"
                      >
                      <span class="input-group-text py-0 text-xs">mEq</span>
                    </div>
                  </td>
                </tr>
                <tr>
                  <td
                    class="text-sm pointer"
                    @click="()=>{if(pn.ca_perKg==0){pn.ca_perKg=2}else{pn.ca_perKg=''};clampNumetaFloor('ca')}"
                  >Ca</td>
                  <td>
                    <div class="input-group input-group-sm tooltip-container">
                      <input
                        type="number"
                        :class="{'input-grey':numetaAuto('ca'),'input-error':pn.ca_perKg>3,'input-warn':pn.ca_perKg>2&&pn.ca_perKg<=3,'input-ok':pn.ca_perKg>0&&pn.ca_perKg<=2}"
                        min="0"
                        max="3"
                        step="0.1"
                        class="form-control form-control-sm py-0 text-center"
                        v-model="pn.ca_perKg"
                        @change="clampNumetaFloor('ca')"
                      >
                      <span class="tooltiptext offset-80">建議 2-3 mEq/kg/day 需中央靜脈</span>
                      <span class="input-group-text py-0 text-xs">mEq/kg</span>
                    </div>
                  </td>
                  <td>
                    <div class="input-group input-group-sm tooltip-container">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        :class="{'input-error':checkCaP}"
                        class="form-control form-control-sm py-0 text-center"
                        readonly
                        tabindex="-1"
                        v-model="pn.ca_conc"
                      >
                      <span
                        class="tooltiptext-notshow"
                        :class="{'showtooltip':checkCaP}"
                      >{{checkCaP}}</span>
                      <span class="input-group-text py-0 text-xs">mEq/L</span>
                    </div>
                  </td>
                  <td>
                    <div class="input-group input-group-sm">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        class="form-control form-control-sm py-0 text-center"
                        readonly
                        tabindex="-1"
                        v-model="pn.ca_prescribe"
                      >
                      <span class="input-group-text py-0 text-xs">mEq</span>
                    </div>
                  </td>
                </tr>
                <tr>
                  <td
                    class="text-sm pointer"
                    @click="()=>{if(pn.p_perKg==0){pn.p_perKg=1;pn.orgp_perKg=''}else{pn.p_perKg=''};clampNumetaFloor('orgp')}"
                  >I.P</td>
                  <td>
                    <div class="input-group input-group-sm tooltip-container">
                      <input
                        type="number"
                        :class="{'input-error':(pn.p_perKg>3)||(pn.p_perKg>0&&pnExtra('orgp')>0),'input-warn':pn.p_perKg>2&&pn.p_perKg<=3,'input-ok':pn.p_perKg>0&&pn.p_perKg<=2}"
                        min="0"
                        max="3"
                        step="0.1"
                        class="form-control form-control-sm py-0 text-center"
                        v-model="pn.p_perKg"
                      >

                      <span
                        class="tooltiptext offset-80"
                        v-show="!(pn.p_perKg>0&&pnExtra('orgp')>0)"
                      >建議 1-1.5 mmol/kg/day</span>
                      <span
                        class="tooltiptext-notshow"
                        :class="{'showtooltip':(pn.p_perKg>0&&pnExtra('orgp')>0)}"
                      >不可同時開立有機/無機磷</span>
                      <span class="input-group-text py-0 text-xs">mmol/kg</span>
                    </div>
                  </td>
                  <td>
                    <div class="input-group input-group-sm tooltip-container">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        :class="{'input-error':pn.p_conc / pn.k_conc >= 3/4.4}"
                        class="form-control form-control-sm py-0 text-center"
                        readonly
                        tabindex="-1"
                        v-model="pn.p_conc"
                      >
                      <span
                        class="tooltiptext-notshow"
                        :class="{'showtooltip':(pn.p_conc / pn.k_conc >= 3/4.4)}"
                      >鉀:無機磷需大於4.4:3</span>
                      <span class="input-group-text py-0 text-xs">mmol/L</span>
                    </div>
                  </td>
                  <td>
                    <div class="input-group input-group-sm">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        class="form-control form-control-sm py-0 text-center"
                        readonly
                        tabindex="-1"
                        v-model="pn.p_prescribe"
                      >
                      <span class="input-group-text py-0 text-xs">mmol</span>
                    </div>
                  </td>
                </tr>
                <tr>
                  <td
                    class="text-sm pointer"
                    @click="()=>{if(pn.orgp_perKg==0){pn.orgp_perKg=1;pn.p_perKg=''}else{pn.orgp_perKg=''};clampNumetaFloor('orgp')}"
                  >Org.P</td>
                  <td>
                    <div class="input-group input-group-sm tooltip-container">
                      <input
                        type="number"
                        :class="{'input-grey':numetaAuto('orgp'),'input-error':pn.orgp_perKg>3,'input-warn':pn.orgp_perKg>2&&pn.orgp_perKg<=3,'input-ok':pn.orgp_perKg>0&&pn.orgp_perKg<=2}"
                        min="0"
                        max="3"
                        step="0.1"
                        class="form-control form-control-sm py-0 text-center"
                        v-model="pn.orgp_perKg"
                        @change="clampNumetaFloor('orgp')"
                      >
                      <span class="tooltiptext offset-80">建議 1-1.5 mmol/kg/day</span>
                      <span class="input-group-text py-0 text-xs">mmol/kg</span>
                    </div>
                  </td>
                  <td>
                    <div class="input-group input-group-sm">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        class="form-control form-control-sm py-0 text-center"
                        :class="{'input-error':pn.orgp_conc>=25 && checkCaP}"
                        readonly
                        tabindex="-1"
                        v-model="pn.orgp_conc"
                      >
                      <span class="input-group-text py-0 text-xs">mmol/L</span>
                    </div>
                  </td>
                  <td>
                    <div class="input-group input-group-sm">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        class="form-control form-control-sm py-0 text-center"
                        readonly
                        tabindex="-1"
                        v-model="pn.orgp_prescribe"
                      >
                      <span class="input-group-text py-0 text-xs">mmol</span>
                    </div>
                  </td>
                </tr>

                <tr>
                  <td
                    class="text-sm pointer"
                    @click="()=>{if(pn.mg_perKg==0){pn.mg_perKg=0.25}else{pn.mg_perKg=''};clampNumetaFloor('mg')}"
                  >Mg</td>
                  <td>
                    <div class="input-group input-group-sm tooltip-container">
                      <input
                        type="number"
                        :class="{'input-grey':numetaAuto('mg'),'input-error':pn.mg_perKg>1,'input-warn':pn.mg_perKg>0.5&&pn.mg_perKg<=1,'input-ok':pn.mg_perKg>0&&pn.mg_perKg<=0.5}"
                        min="0"
                        max="1"
                        step="0.05"
                        class="form-control form-control-sm py-0 text-center"
                        v-model="pn.mg_perKg"
                        @change="clampNumetaFloor('mg')"
                      >
                      <span class="tooltiptext offset-80">建議 0.25-0.5 mEq/kg/day</span>
                      <span class="input-group-text py-0 text-xs">mEq/kg</span>
                    </div>
                  </td>
                  <td>
                    <div class="input-group input-group-sm">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        class="form-control form-control-sm py-0 text-center"
                        readonly
                        tabindex="-1"
                        v-model="pn.mg_conc"
                      >
                      <span class="input-group-text py-0 text-xs">mEq/L</span>
                    </div>
                  </td>
                  <td>
                    <div class="input-group input-group-sm">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        class="form-control form-control-sm py-0 text-center"
                        readonly
                        tabindex="-1"
                        v-model="pn.mg_prescribe"
                      >
                      <span class="input-group-text py-0 text-xs">mEq</span>
                    </div>
                  </td>
                </tr>

              </tbody>
            </table>

            <div v-if="caPReference" class="cap-ref text-xs mb-1">{{caPReference}}</div>

            <div class="ref-wrap mb-2">
              <a
                class="ref-tag"
                href="https://www.pediatr-neonatol.com/action/showPdf?pii=S1875-9572%2820%2930022-X"
                target="_blank"
                rel="noopener noreferrer"
              >[鈣/有機磷沉積警示參考文獻連結]</a>
              <span class="ref-pop">
                Click to view the reference!
              </span>
            </div>

            <div class="text-light bg-info text-sm fw-bold">Micro Nutrition & Others</div>
            <table class="table table-sm">
              <thead>
                <tr>
                  <th
                    class="py-0"
                    scope="col micro-row-name"
                  >Item</th>
                  <th
                    class="py-0"
                    scope="col"
                  >Target</th>
                  <th
                    class="py-0"
                    scope="col"
                  >Prescribe</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td
                    class="text-sm micro-row-name pointer"
                    @click="()=>{if(pn.lyop_perKg==0){pn.lyop_perKg=0.25}else{pn.lyop_perKg=''}}"
                  >Lyo-P K</td>
                  <td>
                    <div class="input-group input-group-sm tooltip-container">
                      <input
                        type="number"
                        min="0"
                        step="0.05"
                        max="1.5"
                        :class="{'input-error':pn.lyop_perKg>1,'input-warn':pn.lyop_perKg>0.5&&pn.lyop_perKg<=1,'input-ok':pn.lyop_perKg>0&&pn.lyop_perKg<=0.5}"
                        class="form-control form-control-sm py-0 text-center"
                        v-model="pn.lyop_perKg"
                      >
                      <span class="tooltiptext offset-80">建議 0.25 ml/kg/day</span>
                      <span class="input-group-text py-0 text-xs">ml/kg</span>
                    </div>
                  </td>

                  <td>
                    <div class="input-group input-group-sm">
                      <input
                        type="number"
                        min="0"
                        step="0.1"
                        class="form-control form-control-sm py-0 text-center"
                        readonly
                        tabindex="-1"
                        v-model="pn.lyop_prescribe"
                      >
                      <span class="input-group-text py-0 text-xs">ml</span>
                    </div>
                  </td>
                </tr>
                <tr>
                  <td
                    class="text-sm micro-row-name pointer"
                    @click="()=>{if(pn.te_perKg==0){pn.te_perKg=0.5}else{pn.te_perKg=''}}"
                  >Peditrace</td>
                  <td>
                    <div class="input-group input-group-sm tooltip-container">
                      <input
                        type="number"
                        min="0"
                        step="0.05"
                        :class="{'input-error':pn.te_perKg>1.5,'input-warn':pn.te_perKg>1&&pn.te_perKg<=1.5,'input-ok':pn.te_perKg>0&&pn.te_perKg<=1}"
                        class="form-control form-control-sm py-0 text-center"
                        v-model="pn.te_perKg"
                      >
                      <span class="tooltiptext offset-80">建議 0.5 ml/kg/day</span>
                      <span class="input-group-text py-0 text-xs">ml/kg</span>
                    </div>
                  </td>
                  <td>
                    <div class="input-group input-group-sm">
                      <input
                        type="number"
                        min="0"
                        step="0.1"
                        class="form-control form-control-sm py-0 text-center"
                        readonly
                        tabindex="-1"
                        v-model="pn.te_prescribe"
                      >
                      <span class="input-group-text py-0 text-xs">ml</span>
                    </div>
                  </td>
                </tr>
                <tr>
                  <td
                    class="text-sm micro-row-name pointer"
                    @click="()=>{if(pn.zinc_perKg==0){pn.zinc_perKg=0.2}else{pn.zinc_perKg=''}}"
                  >Zinc sulfate</td>
                  <td>
                    <div class="input-group input-group-sm">
                      <input
                        type="number"
                        min="0"
                        step="0.05"
                        :class="{'input-ok':pn.zinc_perKg>0}"
                        class="form-control form-control-sm py-0 text-center"
                        v-model="pn.zinc_perKg"
                      >
                      <span class="input-group-text py-0 text-xs">ml/kg</span>
                    </div>
                  </td>
                  <td>
                    <div class="input-group input-group-sm">
                      <input
                        type="number"
                        min="0"
                        step="0.1"
                        class="form-control form-control-sm py-0 text-center"
                        readonly
                        tabindex="-1"
                        v-model="pn.zinc_prescribe"
                      >
                      <span class="input-group-text py-0 text-xs">ml</span>
                    </div>
                  </td>
                </tr>


                <tr>
                  <td
                    class="text-sm micro-row-name pointer"
                    @click="()=>{if(pn.heparin_perML==0){pn.heparin_perML=0.25}else{pn.heparin_perML=''}}"
                  >Heparin(1:40)</td>
                  <td>
                    <div class="input-group input-group-sm tooltip-container">
                      <input
                        type="number"
                        min="0"
                        step="0.25"
                        :class="{'input-error':pn.heparin_perML>0.5,'input-ok':pn.heparin_perML>0&&pn.heparin_perML<=0.5}"
                        class="form-control form-control-sm py-0 text-center"
                        v-model="pn.heparin_perML"
                      >
                      <span class="tooltiptext offset-80">bbw&lt;1500g: 0.25U/ml; bbw&gt;1500g: 0.5U/ml</span>
                      <span class="input-group-text py-0 text-xs">U / ml PN</span>
                    </div>
                  </td>
                  <td>
                    <div class="input-group input-group-sm">
                      <input
                        type="number"
                        min="0"
                        step="0.1"
                        class="form-control form-control-sm py-0 text-center"
                        readonly
                        tabindex="-1"
                        v-model="pn.heparin_prescribe"
                      >
                      <span class="input-group-text py-0 text-xs">ml</span>
                    </div>
                  </td>
                </tr>


              </tbody>
            </table>

          </div>

        </div>

      </div>

    </div>
    <div
      class="express-modal"
      v-show="toggleExpress"
      @click="()=>toggleExpress=!toggleExpress"
    >
      <div
        class='express'
        @click.stop
      >
        <div class="express-banner">非正式醫囑，請覆核再於北榮系統開立</div>
        <div
          class="ps-4 flex-row cell-size"
          style="color:black;font-size:1.2rem;"
          v-if="numetaVolumeMl>0"
        >
          <div class="field flex-grow">
            1. <span class="fw-bold">{{numetaLabel}}</span> 2-chamber,
            <span class="fw-bold"> {{roundTo(numetaVolumeMl,1)}}</span>
            ml/day @
            <span class="fw-bold">{{numetaRateMlPerHour}}</span>
            ml/hr
          </div>
        </div>
        <div
          class="ps-4 flex-row cell-size"
          style="color:black;font-size:1.2rem;"
        >
          <div class="field flex-grow">
            <span v-if="numetaVolumeMl>0">2. 額外</span>
            <span class="fw-bold"> TPN P-{{pn.p_type}}</span>
            , 總體積:
            <span class="fw-bold"> {{pn.pn_prescribe}}</span>
            ml
          </div>
        </div>

        <div class="ps-4 flex-row cell-size" />
        <div class="flex">
          <div class="flex-grow">

            <div class="ps-4 flex-row cell-size">
              <div class="field flex-grow">Admin Route</div>
              <div class="fake-input flex-grow">{{pn.pn_summary_osm>=900?"Central":(pn.ca_conc>0?"Central(for Ca)":"Peripheral")}}</div>
              <div class="unit flex-non-grow"></div>
            </div>
            <div class="ps-4 flex-row  cell-size" />
            <div class="ps-4 flex-row  cell-size">
              <div class="field flex-grow">50%Dextrose</div>
              <div class="fake-input flex-grow">{{pn.glu_prescribe}}</div>
              <div class="unit flex-non-grow">gm</div>
            </div>
            <div class="ps-4 flex-row  cell-size">
              <div class="field flex-grow">Na</div>
              <div class="fake-input flex-grow">{{pn.na_prescribe}}</div>
              <div class="unit flex-non-grow">mEq</div>
            </div>
            <div class="ps-4 flex-row  cell-size">
              <div class="field flex-grow">K</div>
              <div class="fake-input flex-grow">{{pn.k_prescribe}}</div>
              <div class="unit flex-non-grow">mEq</div>
            </div>
            <div class="ps-4 flex-row  cell-size" />
            <div class="ps-4 flex-row  cell-size">
              <div class="field flex-grow">5)PED ONLY</div>
            </div>
            <div class="ps-4 flex-row cell-size">
              <div class="field flex-grow">Light-Protection</div>
              <div class="fake-input flex-grow">{{pn.p_type>6?"N":"Y"}}</div>
              <div class="unit flex-non-grow"></div>
            </div>
            <div class="ps-4 flex-row   cell-size">
              <div class="field flex-grow">10%Amino-infant</div>
              <div class="fake-input flex-grow">{{pn.aa_prescribe}}</div>
              <div class="unit flex-non-grow">gm</div>
            </div>
            <div class="ps-4 flex-row  cell-size">
              <div class="field flex-grow">Peditrace</div>
              <div class="fake-input flex-grow">{{pn.te_prescribe}}</div>
              <div class="unit flex-non-grow">ml</div>
            </div>

          </div>
          <div class="flex-grow">
            <div class="ps-4 flex-row cell-size">
              <div class="field flex-grow"></div>
              <div class="unit flex-non-grow"></div>
            </div>
            <div class="ps-4 flex-row cell-size">
              <div class="field flex-grow">Ca</div>
              <div class="fake-input flex-grow">{{pn.ca_prescribe}}</div>
              <div class="unit flex-non-grow">mEq</div>
            </div>
            <div class="ps-4 flex-row cell-size">
              <div class="field flex-grow">Mg</div>
              <div class="fake-input flex-grow">{{pn.mg_prescribe}}</div>
              <div class="unit flex-non-grow">mEq</div>
            </div>
            <div class="ps-4 flex-row cell-size">
              <div class="field flex-grow">P</div>
              <div class="fake-input flex-grow">{{pn.p_prescribe+pn.orgp_prescribe}}</div>
              <div class="unit flex-non-grow">mmol</div>
            </div>
            <div class="ps-4 flex-row cell-size" />
            <div class="ps-4 flex-row  cell-size">
              <div class="field flex-grow">Lyopovigent-VK</div>
              <div class="fake-input flex-grow">{{pn.lyop_prescribe}}</div>
              <div class="unit flex-non-grow">ml</div>
            </div>
            <div class="ps-4 flex-row cell-size" />
            <div class="ps-4 flex-row  cell-size">
              <div class="field flex-grow">Glycophos</div>
              <div class="fake-input flex-grow">{{pn.orgp_prescribe}}</div>
              <div class="unit flex-non-grow">ml</div>
            </div>
            <div class="ps-4 flex-row  cell-size">
              <div class="field flex-grow">Zinc. Sulfate</div>
              <div class="fake-input flex-grow">{{pn.zinc_prescribe}}</div>
              <div class="unit flex-non-grow">ml</div>
            </div>
             <div class="ps-4 flex-row  cell-size">
              <div class="field flex-grow">1/40 Agglutex</div>
              <div class="fake-input flex-grow">{{pn.heparin_prescribe}}</div>
              <div class="unit flex-non-grow">ml</div>
            </div>
          </div>
        </div>

        <div
          class="express-warnings"
          v-if="orderWarnings.length"
        >
          <div
            v-for="(warning, index) in orderWarnings"
            :key="index"
            :class="{'is-error': warning.severity === 'error'}"
          >{{warning.severity === 'error' ? '✗' : '！'}} {{warning.message}}</div>
        </div>

        <div class="express-actions">
          <button
            type="button"
            class="btn btn-sm btn-primary"
            @click="copyOrder"
          >複製醫囑</button>
          <span class="express-status">{{copyStatus}}</span>
        </div>
      </div>
    </div>
  </div>
</template>
<script>
import { getCurrentUserId } from "@/services/authService";
import {
  buildProposal,
  summarizeProposal,
  copyToClipboard,
} from "@/services/orderService";
import { roundTo } from "@shared/round";
import { checkCaP, caPReference } from "@shared/caP";
import bolusItems from "@/data/bolusItems";
import {
  fortifierPacks,
  resolveFormulaKey,
  compositionForFeed,
  compositionForFortifier,
  compositionRows,
  concentrationOptions,
  enteralNutritionTotal,
  fortifiers,
  fortifierFor,
  DEFAULT_FORTIFIER,
  lookupFormula,
  resolveFormula,
  parenteral,
  isBreastMilk,
  feedRowItem,
  BOLUS_ROUTES,
  bolusRoute,
  bolusFluidByRoute,
  parseBolusItem,
} from "@shared/nutrition";
import { guessBolusRoute } from "@shared/drugs";
import {
  NUMETA,
  FLOOR_FIELDS,
  DEXTROSE_PERCENT,
  SODIUM_MEQ_PER_L,
  isNumeta,
  numetaVolume,
  numetaSupply,
  numetaFloors,
} from "@shared/numeta";

const PN_DEFAULT_AA = 3;
const PN_DEFAULT_GLU_CONC = 10;

export default {
  name: "watermeter-table",
  props: ["wm", "pn", "temp", "patient", "record", "patientKey", "recordKey"],
  data: function () {
    return {
      continousVol: [],
      bolusVol: [],
      feedVol: [],
      hoverComposition: null,
      hoverFormula: null,
      hoverStyle: {},
      bolusItems: bolusItems,
      bolusRoutes: BOLUS_ROUTES,
      fortifiers: fortifiers,
      concentrationOptions: concentrationOptions,
      toggleExpress: false,
      copyStatus: "",
      numetaLabel: NUMETA.label,
    };
  },
  created() {
    this.resetNumetaBase();
    this.$watch(
      () => [this.continousVol, this.pn, this.wm, this.recordKey],
      () => this.resetNumetaBase()
    );
  },
  methods: {
    roundTo(number, digit) {
      return roundTo(number, digit);
    },
    normalizeInfusionItem(text) {
      return String(text || "")
        .trim()
        .toLowerCase()
        .replace(/[\s,./()／，（）-]+/g, "");
    },
    infusionSuggestion(text) {
      let typed = String(text || "").trim();
      if (typed.length < 2) {
        return "";
      }
      let needle = this.normalizeInfusionItem(typed);
      if (!needle) {
        return "";
      }
      let match = this.bolusItems.find(item => this.normalizeInfusionItem(item).indexOf(needle) !== -1);
      if (!match || this.normalizeInfusionItem(match) === needle) {
        return "";
      }
      return match;
    },
    completeInfusionItem(row, event) {
      if (event.key !== "Tab" || event.shiftKey) {
        return;
      }
      let suggestion = this.infusionSuggestion(row.item);
      if (!suggestion) {
        return;
      }
      event.preventDefault();
      row.item = suggestion;
      return true;
    },
    completeBolusItem(row, event) {
      if (this.completeInfusionItem(row, event)) {
        this.readBolusItem(row);
      }
    },
    readBolusItem(row) {
      if (!row.route || row.routeAuto) {
        row.route = guessBolusRoute(row.item);
        row.routeAuto = true;
      }
      let parsed = this.bolusParse(row);
      if (parsed) {
        row.perDay = parsed.perDay;
      }
    },
    bolusParse(row) {
      return parseBolusItem(row.item, this.wm.bw);
    },
    chooseRoute(row, route) {
      row.route = route;
      delete row.routeAuto;
    },
    async copyOrder() {
      let vm = this;
      let proposal = buildProposal(vm.proposalContext);
      let copied = await copyToClipboard(proposal.text);

      vm.copyStatus = copied
        ? "已複製"
        : "複製失敗，請手動選取內容";
      setTimeout(function () {
        vm.copyStatus = "";
      }, 4000);
    },
    clearFeed() {
      this.feedVol = [this.blankFeedRow()];
      this.wm.feed_freq_total = "";
    },
    addFeed(e) {
      this.feedVol.push(this.blankFeedRow());
      e.stopPropagation(e);
    },
    removeFeed(i) {
      this.feedVol.splice(i, 1);
    },
    blankFeedRow() {
      return {
        item: "",
        concentration: 0,
        freq: "",
        amount: "",
        stage: "",
        fortifierLevel: "none",
        fortifierPacks: 0,
      };
    },
    showFeedComposition(item, event) {
      this.openComposition(compositionForFeed(item), event, lookupFormula(item));
    },
    showFortifierComposition(event) {
      this.openComposition(
        compositionForFortifier(this.fortifierBrand),
        event,
        fortifierFor(this.fortifierBrand)
      );
    },
    openComposition(product, event, formula) {
      if (!product) {
        this.hoverComposition = null;
        this.hoverFormula = null;
        return;
      }
      let width = 330;
      let margin = 8;
      let box = event && event.currentTarget
        ? event.currentTarget.getBoundingClientRect()
        : { top: 100, right: 100, left: 100 };
      let left = box.right + margin;
      if (left + width > window.innerWidth) {
        left = Math.max(margin, box.left - width - margin);
      }
      let top = Math.min(box.top, Math.max(margin, window.innerHeight * 0.3 - 20));
      this.hoverStyle = { top: top + "px", left: left + "px" };
      this.hoverComposition = product;
      this.hoverFormula = formula || null;
    },
    compositionValue(row) {
      if (row.min !== undefined && row.min !== null && row.min !== row.max) {
        return row.min + "-" + row.max;
      }
      return (row.qualifier === "max" ? "≤" : "") + row.value;
    },
    hideComposition() {
      this.hoverComposition = null;
      this.hoverFormula = null;
    },
    isBreastMilk(row) {
      return isBreastMilk(row);
    },
    feedRowVolume(row) {
      return (Number((row || {}).amount) || 0) * (Number((row || {}).freq) || 0);
    },
    feedRowPacks(row) {
      if (!isBreastMilk(row)) {
        return 0;
      }
      let level = (row || {}).fortifierLevel;
      if (!level || level === "none") {
        return 0;
      }
      return (Number(row.fortifierPacks) || 0) * (Number(row.freq) || 0);
    },
    syncFortifierPacks() {
      let vm = this;
      for (const row of vm.feedVol) {
        if (!isBreastMilk(row)) {
          continue;
        }
        let level = row.fortifierLevel;
        if (level !== "half" && level !== "full") {
          continue;
        }
        let freq = Number(row.freq) || 0;
        let perDay = fortifierPacks({
          level: level,
          breastMilkVolume: vm.feedRowVolume(row),
          breastMilkFreq: freq,
        });
        let target = freq > 0 ? Math.round((perDay / freq) * 100) / 100 : 0;
        if (row.autoPacks !== target) {
          row.autoPacks = target;
          row.fortifierPacks = target;
        }
      }
    },
    feedDefaultKcal(item) {
      if (!String(item || "").trim()) {
        return "";
      }
      return resolveFormula(item).formula.kcalPerMl;
    },
    normaliseFeedRows(rows) {
      let vm = this;
      let list = rows.map(function (row) {
        let next = Object.assign(vm.blankFeedRow(), row);
        let key = resolveFormulaKey(next.item);
        if (key === "bm+f" || key === "bm+1/2f") {
          next.item = "BM";
          if (!next.fortifierLevel || next.fortifierLevel === "none") {
            next.fortifierLevel = key === "bm+f" ? "full" : "half";
          }
        } else if (key === "bm") {
          next.item = "BM";
        }
        next.stage = "";
        return next;
      });

      let wm = vm.wm;
      if (wm.bm_type) {
        let stage = wm.bm_type === "early" ? "7-28d" : wm.bm_type === "mature" ? ">28d" : wm.bm_type;
        list.push(Object.assign(vm.blankFeedRow(), {
          item: "BM(" + stage + ")",
          freq: wm.bm_freq,
          amount: wm.bm_amount,
          fortifierLevel: wm.feed_fortifier_level || "none",
          fortifierPacks: wm.feed_fortifier_packs || 0,
        }));
        wm.bm_type = "";
        wm.bm_freq = "";
        wm.bm_amount = "";
      }
      return list;
    },
    ensureOneRow() {
      if (!this.feedVol.length) {
        this.feedVol = [this.blankFeedRow()];
      }
    },
    renderFeed() {
      let vm = this;
      let wm = vm.wm;
      if (!wm.feed_fortifier_level) {
        wm.feed_fortifier_level = "none";
      }
      if (wm.feedVolume) {
        try {
          let parsed = JSON.parse(wm.feedVolume);
          vm.feedVol = vm.normaliseFeedRows(Array.isArray(parsed) ? parsed : []);
        } catch (error) {
          vm.feedVol = [];
        }
        vm.ensureOneRow();
        return;
      }
      if (wm.feed_type || wm.feed_amount || wm.feed_freq) {
        vm.feedVol = vm.normaliseFeedRows([
          {
            item: wm.feed_type || "",
            concentration: Number(wm.feed_concentration) || 0,
            freq: wm.feed_freq || "",
            amount: wm.feed_amount || "",
          },
        ]);
        vm.ensureOneRow();
        return;
      }
      vm.feedVol = vm.normaliseFeedRows([]);
      vm.ensureOneRow();
    },
    clearLipid() {
      let wm = this.wm;
      wm.lipid_perKg = "";
    },
    addContVol(e) {
      let vm = this;
      let continousVol = vm.continousVol;
      continousVol.push({
        item: "",
        perHour: "",
        perDay: "",
        dex: "",
        na: "",
      });
      e.stopPropagation(e);
    },
    addContVol_Aline_S(e) {
      let vm = this;
      let continousVol = vm.continousVol;
      continousVol.push({
        item: "A-line(Saline)",
        perHour: "0.3",
        perDay: "",
        dex: "",
        na: 154,
      });
      e.stopPropagation(e);
    },
    addContVol_Aline_HS(e) {
      let vm = this;
      let continousVol = vm.continousVol;
      continousVol.push({
        item: "A-line(1/2S)",
        perHour: "0.3",
        perDay: "",
        dex: "",
        na: 77,
      });
      e.stopPropagation(e);
    },
    addContVol_D10W(e) {
      let vm = this;
      let continousVol = vm.continousVol;
      continousVol.push({
        item: "D10W",
        perHour: "",
        perDay: "",
        dex: "10",
        na: "",
      });
      e.stopPropagation(e);
    },
    addContVol_Taita5(e) {
      let vm = this;
      let continousVol = vm.continousVol;
      continousVol.push({
        item: "Taita 5",
        perHour: "",
        perDay: "",
        dex: "10",
        na: "36",
      });
      e.stopPropagation(e);
    },
    addContVol_PN(e) {
      let vm = this;
      let continousVol = vm.continousVol;
      continousVol.push({
        item: "PN",
        perHour: vm.pn.pn_summary_rate == "-" ? 0 : vm.pn.pn_summary_rate,
        perDay: "",
        dex: vm.pn.glu_conc || 10,
        na: vm.pn.na_conc,
      });
      e.stopPropagation(e);
    },
    addContVol_Numeta(e) {
      this.continousVol.push({
        item: NUMETA.label,
        perHour: "",
        perDay: "",
        dex: DEXTROSE_PERCENT,
        na: SODIUM_MEQ_PER_L,
        basis: "hour",
      });
      e.stopPropagation(e);
    },
    isNumetaRow(row) {
      return isNumeta(row && row.item);
    },
    numetaAuto(key) {
      let floor = this.numetaFloorMap[key] || 0;
      let value = this.pn[key + "_perKg"];
      return floor > 0 && value !== "" && Math.abs(Number(value) - floor) < 0.006;
    },
    clampNumetaFloor(key) {
      let floor = this.numetaFloorMap[key] || 0;
      let field = key + "_perKg";
      let value = this.pn[field];
      if (floor > 0 && (value === "" || value === null || value === undefined || Number(value) < floor - 0.005)) {
        this.pn[field] = floor;
      }
    },
    pnExtra(key) {
      let floor = this.numetaFloorMap[key] || 0;
      let target = Number(this.pn[key + "_perKg"]) || 0;
      return Math.max(0, Math.round((target - floor) * 1000) / 1000);
    },
    applyNumetaFloors(next, previous) {
      let vm = this;
      let appearing = !(previous.aa > 0) && next.aa > 0;
      let leaving = previous.aa > 0 && !(next.aa > 0);
      FLOOR_FIELDS.forEach(function (key) {
        let field = key + "_perKg";
        let value = vm.pn[field];
        let empty = value === "" || value === null || value === undefined;
        let was = previous[key] || 0;
        let now = next[key] || 0;
        let wasAuto = was > 0 && !empty && Math.abs(Number(value) - was) < 0.006;
        let atDefault = appearing && key === "aa" && !empty && Number(value) === PN_DEFAULT_AA;
        if (now > 0) {
          if (empty || wasAuto || atDefault || Number(value) < now - 0.005) {
            vm.pn[field] = now;
          }
        } else if (wasAuto) {
          vm.pn[field] = key === "aa" ? PN_DEFAULT_AA : "";
        }
      });
      let glu = vm.pn.glu_conc;
      let gluEmpty = glu === "" || glu === null || glu === undefined;
      if (appearing && !gluEmpty && Number(glu) === PN_DEFAULT_GLU_CONC) {
        vm.pn.glu_conc = "";
      } else if (leaving && (gluEmpty || Number(glu) === 0)) {
        vm.pn.glu_conc = PN_DEFAULT_GLU_CONC;
      }
    },
    resetNumetaBase() {
      this.numetaBase = {
        rows: this.continousVol,
        pn: this.pn,
        wm: this.wm,
        record: this.recordKey,
        floors: this.numetaFloorMap,
      };
    },
    userChangedNumetaFloors(next) {
      let base = this.numetaBase;
      return (
        !!base &&
        base.floors !== next &&
        base.rows === this.continousVol &&
        base.pn === this.pn &&
        base.wm === this.wm &&
        base.record === this.recordKey
      );
    },
    isLockedInfusion(row) {
      let item = String((row && row.item) || "").toLowerCase().trim();
      return item == "pn" || isNumeta(item);
    },
    markRateBasis(row, basis) {
      if (isNumeta(row.item)) {
        row.basis = basis;
      }
    },

    removeContVol(i) {
      let vm = this;
      let continousVol = vm.continousVol;
      continousVol.splice(i, 1);
    },
    renderContVol() {
      let vm = this;
      let continuousVolume = vm.wm.continuousVolume;
      vm.continousVol = [];
      if (!continuousVolume) {
        return;
      }
      vm.continousVol = JSON.parse(continuousVolume);
    },
    addBolusVol(e) {
      let vm = this;
      let bolusVol = vm.bolusVol;
      bolusVol.push({
        item: "",
        route: "IV",
        routeAuto: true,
        perDay: "",
        na: "",
      });
      e.stopPropagation(e);
    },
    addBolusVol_transfusion(e) {
      let vm = this;
      let bolusVol = vm.bolusVol;
      bolusVol.push({
        item: "血品:",
        route: "IV",
        perDay: roundTo((15 * vm.wm.bw) / 1000, 0),
        na: 154,
      });
      e.stopPropagation();
    },
    bolusRoute(row) {
      return bolusRoute(row);
    },
    removeBolusVol(i) {
      let vm = this;
      let bolusVol = vm.bolusVol;
      bolusVol.splice(i, 1);
    },
    renderBolusVol() {
      let vm = this;
      let bolusVolume = vm.wm.bolusVolume;
      vm.bolusVol = [];
      if (!bolusVolume) {
        return;
      }
      vm.bolusVol = JSON.parse(bolusVolume);
    },
    nutritionSummary() {
      let vm = this;
      let wm = vm.wm;
      let pn = vm.pn || {};
      let bw = Number(wm.bw) || 0;

      let perKg = function (value) {
        if (value === null || bw <= 0) {
          return null;
        }
        return Math.round((value / bw) * 1000 * 10) / 10;
      };

      let rows = vm.feedVol.map(function (row) {
        return Object.assign({}, row, { item: feedRowItem(row) });
      });
      let ent = enteralNutritionTotal({
        rows: rows,
        packsPerDay: vm.fortifierPacksPerDay,
        fortifierBrand: wm.feed_fortifier_brand,
      });

      let glucoseGram = 0;
      let parenteralFluid = 0;
      let pnVolume = 0;
      vm.continousVol.forEach(function (e) {
        let perDay = Number(e.perDay) || 0;
        parenteralFluid += perDay;
        if (isNumeta(e.item)) {
          return;
        }
        glucoseGram += (perDay * (Number(e.dex) || 0)) / 100;
        if (String(e.item).toLowerCase().trim() == "pn") {
          pnVolume += perDay;
        }
      });
      let numeta = numetaSupply(numetaVolume(vm.continousVol));

      let bolus = bolusFluidByRoute(vm.bolusVol);
      parenteralFluid += bolus.iv;
      parenteralFluid += Number(wm.lipid_perDay) || 0;

      let lipidGram = (bw * (Number(wm.lipid_perKg) || 0)) / 1000;

      let aaGram = (pnVolume * (Number(pn.aa_conc) || 0)) / 100;

      wm.nutr_cal_ent = perKg(ent.kcal);
      wm.nutr_pro_ent = perKg(ent.protein);
      wm.nutr_feed_matched = ent.matched;
      wm.nutr_fluid_ent = perKg((Number(wm.feed_total) || 0) + bolus.oral);

      wm.nutr_cal_par = perKg(
        glucoseGram * parenteral.dextroseKcalPerGram +
          aaGram * parenteral.aminoAcidKcalPerGram +
          lipidGram * parenteral.lipidKcalPerGram +
          numeta.kcal
      );
      wm.nutr_pro_par = perKg(aaGram + numeta.aminoAcidG);
      wm.nutr_fluid_par = perKg(parenteralFluid);
    },
    nutritionEffective(key) {
      let wm = this.wm || {};
      let override = wm.nutr_override || {};
      let manual = override[key];
      if (manual !== undefined && manual !== null && manual !== "") {
        return Number(manual);
      }
      let auto = wm["nutr_" + key];
      return auto === undefined || auto === null || auto === ""
        ? null
        : Number(auto);
    },
    nutritionDisplay(value) {
      return value === null || value === undefined ? "—" : value;
    },
    nutritionAutoTotal(row) {
      let ent = this.nutritionEffective(row + "_ent");
      let par = this.nutritionEffective(row + "_par");
      if (ent === null || par === null) {
        return null;
      }
      return Math.round((ent + par) * 10) / 10;
    },
    waterMeterSummary() {
      let vm = this;
      let wm = vm.wm;

      let wm_summary_volume = 0;
      let glucose_mg = 0;
      let sodium_mEq = 0;
      let feedTotal = 0;
      let feedTypes = [];
      vm.feedVol.forEach(function (e) {
        feedTotal += vm.feedRowVolume(e);
        if (String(e.item || "").trim()) {
          feedTypes.push(feedRowItem(e));
        }
      });

      let meals = vm.feedMeals;
      wm.feed_total = roundTo(feedTotal, 1);
      wm.feed_freq = meals || "";
      wm.feed_amount = meals > 0 ? roundTo(feedTotal / meals, 1) : "";
      wm.feed_type = feedTypes.join("+");
      wm_summary_volume += Number(wm.feed_total);

      vm.continousVol.forEach((e) => {
        if (isNumeta(e.item)) {
          e.dex = DEXTROSE_PERCENT;
          e.na = SODIUM_MEQ_PER_L;
        }
        if (isNumeta(e.item) && e.basis === "day") {
          e.perHour = roundTo(Number(e.perDay) / 24, 2);
        } else {
          e.perDay = roundTo(e.perHour * 24, 1);
        }
        wm_summary_volume += Number(e.perDay);
        glucose_mg += ((e.perDay * e.dex) / 100) * 1000;
        sodium_mEq += (e.perDay * e.na) / 1000;
      });

      vm.bolusVol.forEach((e) => {
        wm_summary_volume += Number(roundTo(e.perDay, 1));
        sodium_mEq += (e.perDay * e.na) / 1000;
      });

      if (wm.bw) {
        wm.lipid_perDay = roundTo(
          ((wm.bw * wm.lipid_perKg) / 1000) * parenteral.lipidMlPerGram,
          1
        );
        wm_summary_volume += wm.lipid_perDay;
        wm.lipid_perHour = roundTo(wm.lipid_perDay / 20, 1);
      }

      if (wm_summary_volume == 0) {
        wm.wm_summary_volume = "-";
      } else {
        wm.wm_summary_volume = roundTo(wm_summary_volume, 1);
      }

      if (wm.bw > 0 && wm_summary_volume > 0) {
        wm.wm_summary_daily = roundTo(
          (wm_summary_volume / wm.bw) * 1000,
          1
        );
      } else {
        wm.wm_summary_daily = "-";
      }

      if (wm.bw > 0 && glucose_mg > 0) {
        wm.wm_summary_gir = roundTo(
          ((glucose_mg / 24 / wm.bw) * 1000) / 60,
          1
        );
      } else {
        wm.wm_summary_gir = "-";
      }

      if (wm.bw > 0 && sodium_mEq > 0) {
        wm.wm_summary_na = roundTo((sodium_mEq / wm.bw) * 1000, 1);
      } else {
        wm.wm_summary_na = "-";
      }

      vm.nutritionSummary();
    },
    pnSummary() {
      let vm = this;
      let pn = vm.pn;
      if (pn.pn_desired > 0 && pn.bw > 0) {
        pn.pn_prescribe =
          Math.round(
            roundTo(Number(pn.pn_desired) + Number(pn.pn_priming), 1) / 5
          ) * 5;

        pn.p_type = Math.min(Math.floor(pn.pn_prescribe / 100) + 1, 12);

        pn.aa_conc = roundTo(
          ((vm.pnExtra("aa") * pn.bw) / 1000 / pn.pn_desired) * 100,
          1
        );
        pn.aa_prescribe = roundTo((pn.aa_conc * pn.pn_prescribe) / 100, 1);

        pn.glu_perKg = roundTo(
          (((pn.glu_conc / 100) * pn.pn_desired) / pn.bw) * 1000,
          1
        );
        pn.glu_prescribe = roundTo(
          (pn.glu_conc * pn.pn_prescribe) / 100,
          1
        );

        pn.na_conc = roundTo((vm.pnExtra("na") * pn.bw) / pn.pn_desired, 0);
        pn.na_prescribe = roundTo(
          (pn.na_conc * pn.pn_prescribe) / 1000,
          1
        );

        pn.k_conc = roundTo((vm.pnExtra("k") * pn.bw) / pn.pn_desired, 0);
        pn.k_prescribe = roundTo((pn.k_conc * pn.pn_prescribe) / 1000, 1);

        pn.ca_conc = roundTo((vm.pnExtra("ca") * pn.bw) / pn.pn_desired, 2);
        pn.ca_prescribe = roundTo(
          (pn.ca_conc * pn.pn_prescribe) / 1000,
          2
        );

        pn.p_conc = roundTo((pn.p_perKg * pn.bw) / pn.pn_desired, 2);
        pn.p_prescribe = roundTo((pn.p_conc * pn.pn_prescribe) / 1000, 2);

        pn.orgp_conc = roundTo((vm.pnExtra("orgp") * pn.bw) / pn.pn_desired, 2);
        pn.orgp_prescribe = roundTo(
          (pn.orgp_conc * pn.pn_prescribe) / 1000,
          2
        );

        pn.mg_conc = roundTo((vm.pnExtra("mg") * pn.bw) / pn.pn_desired, 2);
        pn.mg_prescribe = roundTo(
          (pn.mg_conc * pn.pn_prescribe) / 1000,
          2
        );

        pn.te_prescribe = roundTo(
          ((pn.te_perKg * pn.bw) / 1000 / pn.pn_desired) * pn.pn_prescribe,
          2
        );

        pn.lyop_prescribe = roundTo(
          ((pn.lyop_perKg * pn.bw) / 1000 / pn.pn_desired) * pn.pn_prescribe,
          2
        );

        pn.zinc_prescribe = roundTo(
          ((pn.zinc_perKg * pn.bw) / 1000 / pn.pn_desired) * pn.pn_prescribe,
          2
        );

        pn.heparin_prescribe = roundTo(
          pn.heparin_perML * pn.pn_prescribe / 25,
          2
        );

      } else {
        pn.p_type = "";
        pn.pn_prescribe = "";
        pn.aa_conc = "";
        pn.aa_prescribe = "";
        pn.glu_perKg = "";
        pn.glu_prescribe = "";
        pn.na_conc = "";
        pn.na_prescribe = "";
        pn.k_conc = "";
        pn.k_prescribe = "";
        pn.ca_conc = "";
        pn.ca_prescribe = "";
        pn.mg_conc = "";
        pn.mg_prescribe = "";
        pn.p_conc = "";
        pn.p_prescribe = "";
        pn.orgp_conc = "";
        pn.orgp_prescribe = "";
        pn.te_prescribe = "";
        pn.lyop_prescribe = "";
        pn.zinc_prescribe = "";
        pn.heparin_prescribe = "";
      }
      if (pn.pn_desired > 0) {
        pn.pn_summary_volume = roundTo(pn.pn_desired, 1);
      } else {
        pn.pn_summary_volume = "-";
      }

      let rate = roundTo(pn.pn_desired / 24, 1);
      if (rate > 0) {
        pn.pn_summary_rate = rate;
      } else {
        pn.pn_summary_rate = "-";
      }

      let GIR = roundTo((pn.glu_perKg * 1000) / 60 / 24, 1);
      if (GIR > 0) {
        pn.pn_summary_gir = GIR;
      } else {
        pn.pn_summary_gir = "-";
      }

      let OSM = Math.round(
        pn.glu_conc * 50 +
          pn.aa_conc * 100 +
          pn.na_conc * 2 +
          pn.k_conc * 2 +
          (pn.ca_conc * 1.4) / 2 +
          pn.p_conc * 2 +
          pn.orgp_conc * 2 +
          pn.mg_conc / 2
      );
      if (OSM > 0) {
        pn.pn_summary_osm = OSM;
      } else {
        pn.pn_summary_osm = "-";
      }

      let PNinWM = vm.continousVol.find(
        (e) => e.item.toString().toLowerCase().trim() == "pn"
      );

      if (PNinWM) {
        PNinWM.perHour = roundTo(pn.pn_desired / 24, 1);
        PNinWM.dex = roundTo(pn.glu_conc, 0);
        PNinWM.na = roundTo(pn.na_conc, 0);
      }

      vm.nutritionSummary();
    },
  },
  watch: {
    $route() {
      this.renderContVol();
      this.renderBolusVol();
      this.renderFeed();
      this.waterMeterSummary();
      this.pnSummary();
    },
    "wm.continuousVolume": function () {
      this.renderContVol();
    },
    continousVol: {
      handler: function () {
        let vm = this;
        vm.waterMeterSummary();
        let stringify = JSON.stringify(vm.continousVol);
        vm.temp.continuousVolume = stringify;
      },
      deep: true,
    },
    "wm.bolusVolume": function () {
      this.renderBolusVol();
    },
    "wm.feedVolume": function () {
      this.renderFeed();
    },
    feedVol: {
      handler: function () {
        let vm = this;
        vm.syncFortifierPacks();
        vm.waterMeterSummary();
        vm.temp.feedVolume = JSON.stringify(vm.feedVol);
      },
      deep: true,
    },
    bolusVol: {
      handler: function () {
        let vm = this;
        vm.waterMeterSummary();
        vm.temp.bolusVolume = JSON.stringify(vm.bolusVol);
      },
      deep: true,
    },
    wm: {
      handler: function (next, previous) {
        if (next !== previous) {
          this.renderFeed();
        }
        this.waterMeterSummary();
      },
      deep: true,
    },
    pn: {
      handler: function () {
        this.pnSummary();
      },
      deep: true,
    },
    numetaFloorMap: {
      handler: function (next) {
        if (this.userChangedNumetaFloors(next)) {
          this.applyNumetaFloors(next, this.numetaBase.floors);
        }
        this.resetNumetaBase();
        this.pnSummary();
      },
      deep: true,
    },
  },
  computed: {
    numetaVolumeMl() {
      return numetaVolume(this.continousVol);
    },
    numetaFloorMap() {
      return numetaFloors(this.numetaVolumeMl, this.pn.bw || this.wm.bw);
    },
    numetaGlucosePerKg() {
      let kg = (Number(this.pn.bw || this.wm.bw) || 0) / 1000;
      if (!(kg > 0) || !(this.numetaVolumeMl > 0)) {
        return 0;
      }
      return Math.round((numetaSupply(this.numetaVolumeMl).glucoseG / kg) * 10) / 10;
    },
    gluTargetDisplay() {
      if (!(this.numetaGlucosePerKg > 0)) {
        return this.pn.glu_perKg;
      }
      return Math.round(((Number(this.pn.glu_perKg) || 0) + this.numetaGlucosePerKg) * 10) / 10;
    },
    numetaRateMlPerHour() {
      return this.numetaVolumeMl > 0 ? roundTo(this.numetaVolumeMl / 24, 2) : "";
    },
    proposalContext() {
      return {
        patient: this.patient || {},
        record: this.record || {},
        pn: this.pn,
        wm: this.wm,
        continuous: this.continousVol,
        bolus: this.bolusVol,
        patientKey: this.patientKey,
        recordKey: this.recordKey,
        author: getCurrentUserId(),
        extraWarnings: [this.checkCaP],
      };
    },
    orderWarnings() {
      if (!this.toggleExpress) {
        return [];
      }
      return summarizeProposal(this.proposalContext).warnings;
    },
    summaryRows() {
      return [
        { key: "fluid", label: "Daily", unit: "(ml/kg/D)" },
        { key: "pro", label: "Protein", unit: "(g/kg/D)" },
        { key: "cal", label: "Calorie", unit: "(Kcal/kg/D)" },
      ];
    },
    nutrition() {
      let vm = this;
      let result = {};
      ["cal", "pro", "fluid"].forEach(function (row) {
        let ent = vm.nutritionEffective(row + "_ent");
        let par = vm.nutritionEffective(row + "_par");
        result[row + "_ent"] = ent;
        result[row + "_par"] = par;
        let manual = vm.nutritionEffective(row + "_total");
        result[row + "_total"] =
          manual !== null ? manual : vm.nutritionAutoTotal(row);
      });
      return result;
    },
    fortifierBrand: {
      get() {
        return (this.wm || {}).feed_fortifier_brand || DEFAULT_FORTIFIER;
      },
      set(value) {
        this.wm.feed_fortifier_brand = value;
      },
    },
    hoverBasis() {
      if (!this.hoverComposition) {
        return "";
      }
      return this.hoverComposition.type === "fortifier"
        ? "per 1 g sachet"
        : "per 100 mL";
    },
    hoverCalcNote() {
      const formula = this.hoverFormula;
      if (!formula) {
        return "";
      }
      if (this.hoverComposition && this.hoverComposition.type === "fortifier") {
        return (
          "目前用 Energy " + formula.kcalPerPack + " kcal/pack, Protein " +
          formula.proteinPerPack + " g/pack 計算"
        );
      }
      const packs = formula.fortifierPacksPer100ml
        ? " ＋HMF " + formula.fortifierPacksPer100ml + " pack/100ml"
        : "";
      return (
        "目前用 Energy " + formula.kcalPerMl*100 + " kcal, Protein " +
        formula.proteinPer100ml + " g" + packs + " 計算"
      );
    },
    compositionGroups() {
      const labels = {
        energy: "Energy",
        macronutrient: "Macronutrients",
        protein_detail: "Protein detail",
        fat_detail: "Fat detail",
        carbohydrate_detail: "Carbohydrate detail",
        mineral: "Minerals",
        vitamin: "Vitamins",
        other_nutrient: "Other nutrients",
        physical: "Physical properties",
      };
      const groups = [];
      const index = {};
      for (const row of compositionRows(this.hoverComposition)) {
        if (!index[row.category]) {
          index[row.category] = { category: row.category, label: labels[row.category] || row.category, rows: [] };
          groups.push(index[row.category]);
        }
        index[row.category].rows.push(row);
      }
      return groups;
    },
    fortifierPacksPerDay() {
      let vm = this;
      return vm.feedVol.reduce(function (total, row) {
        return total + vm.feedRowPacks(row);
      }, 0);
    },
    feedMealsDefault() {
      return this.feedVol.reduce(function (total, e) {
        return total + (Number(e.freq) || 0);
      }, 0);
    },
    feedMeals() {
      let manual = Number((this.wm || {}).feed_freq_total) || 0;
      return manual > 0 ? manual : this.feedMealsDefault;
    },

    feedFormulaUnknown() {
      return this.feedVol
        .map(function (e) {
          return String(e.item || "").trim();
        })
        .filter(function (item) {
          return item && !lookupFormula(item);
        })
        .join("、");
    },
    pn_perKg() {
      let pn = this.pn;
      return roundTo((pn.pn_desired / pn.bw) * 1000, 0);
    },
    checkCaP() {
      return checkCaP(this.pn);
    },
    caPReference() {
      return caPReference(this.pn);
    },
  },
};
</script>

<style scoped>
.container {
  max-width: none;
}
.root {
  position: relative;
}
.btn-toggle {
  text-align: center;
}
.scrollable {
  display: flex;
  flex-direction: column;
  overflow-y: scroll;
  overflow-x: hidden;
}
.flex {
  display: flex;
  flex-direction: column;
}
.flex-row {
  display: flex;
  flex-direction: row;
}
.flex-non-grow {
  flex: 0 0;
}
.bg-input-tag {
  background-color: var(--m-surface);
}
.flex-grow {
  flex: 1 0;
}

.float-left {
  float: right;
  position: absolute;
}
.pointer {
  cursor: pointer;
}
.pointer:hover {
  cursor: pointer;
  color: #66a;
}
.add-btn {
  cursor: pointer;
  background-color: var(--m-blue-ink);
}
.add-btn:hover {
  background-color: var(--m-blue-ink);
}
.add-btn-transfusion {
  cursor: pointer;
  background-color: var(--m-blue-deep);
}
.add-btn-transfusion:hover {
  background-color: var(--m-blue-ink);
}
.value {
  width: 60px;
  margin-left: auto;
  margin-right: auto;
}
.micro-row-name {
  width: 180px;
}

thead {
  text-align: center;
  font-size: 0.8em;
}
tbody {
  text-align: center;
}
td {
  vertical-align: middle;
}
.summary {
  text-align: center;
}
.feed-row-open > td {
  border-bottom-width: 0;
}
.feed-bm-row > td {
  border-top: 0;
  padding-top: 0;
}
.feed-bm-fields {
  display: flex;
  flex-wrap: nowrap;
  gap: 3px;
}
.feed-bm-fields .input-group {
  flex: 1 1 0;
  min-width: 0;
}
.feed-bm-fields .input-group-text {
  white-space: nowrap;
}
.feed-bm-fields .form-select,
.feed-bm-fields .form-control {
  min-width: 0;
}
.feed-table {
  table-layout: fixed;
}
.feed-table .feed-remove-col {
  width: 2.4rem;
}
.feed-table th:nth-child(1),
.feed-table th:nth-child(2) {
  width: calc((100% - 2.4rem) * 0.3);
}
.feed-table th:nth-child(3),
.feed-table th:nth-child(4) {
  width: calc((100% - 2.4rem) * 0.2);
}

.composition-pop {
  position: fixed;
  z-index: 1100;
  width: 330px;
  max-height: 70vh;
  overflow: hidden;
  padding: 6px 8px;
  font-size: 0.8em;
  text-align: left;
  color: var(--m-ink);
  background-color: var(--m-surface);
  border: 1px solid var(--m-border);
  border-radius: 4px;
  box-shadow: 2px 2px 6px rgba(0, 0, 0, 0.15);
  pointer-events: none;
}
.composition-title {
  font-weight: 600;
  color: var(--m-blue-ink);
  margin-bottom: 2px;
}
.composition-basis {
  font-weight: 400;
  color: var(--m-ink-soft);
}
.composition-calc {
  color: var(--m-ink-soft);
  line-height: 1.3;
  padding-bottom: 3px;
  margin-bottom: 3px;
  border-bottom: 1px solid var(--m-border-soft);
}
.composition-body {
  column-count: 2;
  column-gap: 10px;
}
.composition-group {
  font-weight: 600;
  color: var(--m-blue-deep);
  border-bottom: 1px solid var(--m-border-soft);
  break-after: avoid;
  margin-top: 2px;
}
.composition-row {
  display: flex;
  justify-content: space-between;
  gap: 4px;
  line-height: 1.35;
}
.composition-name {
  color: var(--m-ink-soft);
}
.composition-unit {
  color: var(--m-ink-faint);
}

.feed-table {
  margin-bottom: 0.25rem;
}
.nutrition {
  table-layout: fixed;
}
.nutrition .sigma-col {
  width: 2.4rem;
}
.nutrition th:not(.sigma-col) {
  width: calc((100% - 2.4rem) / 4);
}
.volume-summary {
  margin-bottom: 0;
}
.nutrition-summary {
  margin-bottom: 16px;
}
.volume-summary,
.nutrition-summary {
  table-layout: fixed;
}
.summary thead {
  font-size: 14px;
}
.volume-summary tbody td {
  padding-top: 0;
  padding-bottom: 4px;
}
.nutrition-summary tbody td {
  vertical-align: middle;
  padding-top: 0;
  padding-bottom: 4px;
}
.tsplit {
  line-height: 1.15;
  --tsplit-line: var(--m-blue-ink);
}
.tsplit-total {
  font-size: 1.3em;
  font-weight: 600;
  width: 81%;
  margin: 0 auto;
  border-bottom: 1px solid var(--tsplit-line);
  padding-bottom: 2pt;
}
.tsplit-parts {
  display: flex;
  width: 100%;
}
.tsplit-part {
  flex: 1 1 0;
  min-width: 0;
  padding-top: 2pt;
}
.tsplit-part:first-child {
  border-right: 1px solid var(--tsplit-line);
}
.tsplit-label {
  font-size: 14px;
  font-weight: 500;
  line-height: 1.1;
  color: var(--m-blue-ink);
}
.nutrition .nutrition-label {
  white-space: nowrap;
  vertical-align: middle;
}
.nutrition td {
  vertical-align: middle;
}
.nutrition .calc-btn {
  line-height: 1.5;
  width: 1.9rem;
  padding-left: 0 !important;
  padding-right: 0 !important;
}
.nutrition td input::placeholder {
  color: var(--m-ink-soft, #8a8a8a);
  opacity: 1;
}

.text-sm {
  font-size: 0.9em !important;
}
.text-xs {
  font-size: 0.8em !important;
}
.text-xl {
  font-size: 1.3em !important;
  font-weight: 600;
}
.text-center {
  text-align: center;
}

input[type="date"]::-webkit-clear-button,
input[type="date"]::-webkit-inner-spin-button,
input[type="date"]::-webkit-outer-spin-button {
  display: none;
}
input[type="date"],
input[type="number"] {
  padding-right: 0px;
}

.input-selected {
  background-color: var(--m-blue-pale);
}
.input-selected:focus {
  border-color: var(--m-blue-pale);
  box-shadow: inset 0 1px 1px rgba(0, 0, 0, 0.075),
    0 0 8px rgba(78, 99, 115, 0.55);
  outline: 0 none;
}
.input-ok {
  background-color: var(--m-sage-pale) !important;
}
.input-ok:focus {
  border-color: var(--m-sage) !important;
  box-shadow: inset 0 1px 1px rgba(0, 0, 0, 0.075),
    0 0 8px rgba(143, 160, 136, 0.55) !important;
  outline: 0 none !important;
}

.input-warn {
  background-color: rgb(255, 255, 220) !important;
}
.input-warn:focus {
  border-color: rgb(200, 200, 160) !important;
  box-shadow: inset 0 1px 1px rgba(0, 0, 0, 0.075),
    0 0 8px rgba(255, 255, 0, 0.6) !important;
  outline: 0 none !important;
}
.input-error {
  background-color: rgb(255, 230, 230) !important;
  color: rgb(200, 0, 0) !important;
}
.input-error:focus {
  border-color: pink !important;
  box-shadow: inset 0 1px 1px rgba(0, 0, 0, 0.075), 0 0 8px rgba(255, 0, 0, 0.6) !important;
  outline: 0 none !important;
}
.bolus-item-cell {
  position: relative;
}
.bolus-hint {
  position: absolute;
  right: 4px;
  top: 50%;
  transform: translateY(-50%);
  max-width: 75%;
  padding: 1px 3px;
  background-color: var(--m-surface-alt);
  color: var(--m-ink-soft);
  font-size: 0.7rem;
  line-height: 1.2;
  border-radius: 3px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  pointer-events: none;
}
.bolus-hint-key {
  margin-left: 4px;
  padding: 0 3px;
  border: 1px solid var(--m-border);
  border-radius: 2px;
  font-size: 0.6rem;
}
.input-grey {
  background-color: #e9ecef !important;
  color: #495057 !important;
}

.text-warn {
  color: rgb(200, 0, 0) !important;
}
.text-central {
  color: var(--m-blue-ink) !important;
}

.relative {
  position: relative;
}
.centraltooltip {
  background-color: var(--m-blue-ink);
  color: #fff;
  padding-left: 3px;
  padding-right: 3px;
  padding-top: 0px;
  padding-bottom: 0px;
  border-radius: 6px;
  font-size: 0.4em;
  white-space: nowrap;
  position: absolute;
  z-index: 1000;
  font-weight: 400;
  margin-left: 5px;
  margin-top: 5px;
}
.text-central {
  color: var(--m-ink);
}
/* Tooltip text */
.tooltip-container .tooltiptext,
.tooltip-container .tooltiptext-notshow {
  visibility: hidden;
  background-color: rgba(44, 138, 0, 0.9);
  color: #fff;
  text-align: left;
  padding-left: 3px;
  padding-right: 3px;
  padding-top: 0px;
  padding-bottom: 0px;
  border-radius: 6px !important;
  font-size: 0.8em;
  white-space: nowrap;
  /* Position the tooltip text */
  position: absolute;
  z-index: 1000;
  bottom: 95%;
  left: 50%;
  /* Fade in tooltip */
  opacity: 0;
  transition: opacity 0.3s;
  pointer-events: none;
}

.tooltip-container .tooltiptext:not([class*="offset-"]),
.tooltip-container .tooltiptext-notshow:not([class*="offset-"]) {
  margin-left: -60px !important;
}
.snap-button {
  background-color: var(--m-blue-ink) !important;
  pointer-events: all !important;
  color: #fff !important;
  bottom: 100% !important;
}
.no-arrow {
  bottom: -75% !important;
  background-color: #555 !important;
  color: #fff !important;
}
.showtooltip {
  background-color: rgba(187, 28, 28, 0.9) !important;
}

/* Tooltip arrow */
.tooltip-container :not(.snap-button):not(.no-arrow).tooltiptext::after,
.tooltip-container
  :not(.snap-button):not(.no-arrow).tooltiptext-notshow::after {
  content: "";
  position: absolute;
  top: 100%;
  left: 50%;
  margin-left: -5px;
  border-width: 5px;
  border-style: solid;
  border-color: rgba(44, 138, 0.9) transparent transparent transparent;
}
.tooltip-container
  :not(.snap-button):not(.no-arrow).tooltiptext.showtooltip::after,
.tooltip-container
  :not(.snap-button):not(.no-arrow).tooltiptext-notshow.showtooltip::after {
  border-color: rgba(187, 28, 28, 0.9) transparent transparent transparent !important;
}
/* Show the tooltip text when you mouse over the tooltip container */
.tooltip-container:hover .tooltiptext,
input:focus ~ .tooltiptext,
.showtooltip.tooltiptext,
.showtooltip.tooltiptext-notshow {
  visibility: visible;
  opacity: 1;
}
.w100 {
  width: 100%;
}
.w100p {
  width: 100px;
}
.w160p {
  width: 160px;
}
.route-col {
  width: 76px;
}
.route-select {
  min-width: 68px;
}
.fixed {
  position: fixed;
}
.offset-0 {
  margin-left: 0px !important;
}
.offset-30 {
  margin-left: -30px !important;
}
.offset-40 {
  margin-left: -40px !important;
}
.offset-20 {
  margin-left: -20px !important;
}
.offset-80 {
  margin-left: -80px !important;
}
.add-hover:hover {
  color: #ccc;
}
.width-80px {
  width: 80px;
}
.express-modal {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background-color: rgba(0, 0, 0, 0.3);
  z-index: 9999999;
}
.express {
  position: relative;
  margin: auto;
  top: 20%;
  width: 80%;
  max-width: 720px;
  padding: 24px;
  background-color: var(--m-rose-pale);
  color: var(--m-ink);
  text-align: left;
  font-size: 0.9em;
  border-radius: 8px;
}
.express .flex {
  display: flex;
  flex-direction: row;
}
.express .fake-input {
  background-color: white;
  border-radius: 3px;
  border: grey solid 1px;
  text-align: left;
  padding-left: 5px;
  height: 24px;
}
.express .unit {
  min-width: 40px;
}
.express .cell-size {
  height: 32px;
  padding-top: 6px;
  padding-bottom: 6px;
}
.express-banner {
  margin-bottom: 8px;
  padding: 4px 10px;
  border-radius: 4px;
  background-color: rgb(139, 44, 44);
  color: #fff;
  font-size: 0.85em;
  letter-spacing: 0.5px;
}
.express-warnings {
  margin-top: 12px;
  padding: 6px 10px;
  border-radius: 4px;
  background-color: rgba(255, 255, 255, 0.75);
  color: var(--m-clay);
  font-size: 0.85em;
}
.express-warnings .is-error {
  color: rgb(187, 28, 28);
  font-weight: bold;
}
.express-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid rgba(0, 0, 0, 0.15);
}
.express-status {
  color: var(--m-sage-deep);
  font-size: 0.85em;
}
::-webkit-scrollbar {
  width: 0.5em;
  height: 0.5em;
}

::-webkit-scrollbar-thumb {
  border-radius: 5px;
  background-color: var(--m-blue);
}

::-webkit-scrollbar-thumb:hover {
  background-color: var(--m-blue-deep);
}

::-webkit-scrollbar-track {
  border-radius: 5px;
  background-color: var(--m-surface-alt);
}
input::-webkit-calendar-picker-indicator {
  display: none;
}

.cap-ref {
  color: var(--m-ink-soft);
  text-align: left;
}

.ref-wrap {
  position: relative;
  display: inline-block;
  align-self: flex-start;
  margin-right: auto;
}
.ref-tag {
  display: inline-block;
  font-size: 0.7rem;
  line-height: 1.5;
  padding: 0 6px;
  border: 1px solid var(--m-border-soft);
  border-radius: 3px;
  color: var(--m-ink-soft);
  background-color: var(--m-surface);
  text-decoration: none;
}
.ref-wrap:hover .ref-tag,
.ref-wrap:focus-within .ref-tag {
  color: var(--m-blue-ink);
  border-color: var(--m-blue-ink);
}
.ref-pop {
  visibility: hidden;
  opacity: 0;
  transition: opacity 0.15s;
  position: absolute;
  top: 100%;
  left: 0;
  z-index: 1050;
  width: max-content;
  max-width: 100%;
  padding: 6px 8px;
  font-size: 0.72rem;
  line-height: 1.4;
  color: var(--m-ink-soft);
  background-color: var(--m-surface);
  border: 1px solid var(--m-border-soft);
  border-radius: 4px;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.12);
}
.ref-wrap:hover .ref-pop,
.ref-wrap:focus-within .ref-pop {
  visibility: visible;
  opacity: 1;
}
</style>
