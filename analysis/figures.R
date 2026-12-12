#!/usr/bin/env Rscript

# Figure01-05統計段落，前端Chart.js畫算完的數字。
#
# 輸入  1)var/figures/analysis.csv  逐日紀錄（node server/scripts/exportFigureData.js）
#       2)var/figures/monthly.csv   已聚合的月計數，同一支腳本產生<-同母群體
# 輸出  1)var/figures/figures.json
#
# 用法：Rscript analysis/figures.R [輸出目錄]

suppressWarnings(suppressMessages({
  library(splines)
}))

options(scipen = 999)

args <- commandArgs(trailingOnly = TRUE)
OUT <- if (length(args) >= 1) args[1] else file.path("var", "figures")
CSV <- file.path(OUT, "analysis.csv")
MONTHLY <- file.path(OUT, "monthly.csv")
if (!file.exists(CSV)) stop("找不到 ", CSV, "，請先跑 node server/scripts/exportFigureData.js")


COL <- list(
  par   = "#2b6ca3",   # PN
  ent   = "#c0392b",   # Enteral
  warn  = "#b5622f",
  total = "#474747",   # Total
  ink   = "#474747"
)

PRETERM_GA_MAX <- 37

steps_start <- function (d, label) {
  list(data = d, rows = list(list(label = label, remain = nrow(d), excluded = NA)))
}
steps_keep <- function (s, label, keep) {
  before <- nrow(s$data)
  s$data <- s$data[keep %in% TRUE, ]
  s$rows[[length(s$rows) + 1]] <- list(label = label, remain = nrow(s$data),
                                       excluded = before - nrow(s$data))
  s
}
steps_resume <- function (d) {
  list(data = d, rows = attr(d, "steps"))
}

preterm_label <- function () {
  sprintf("出生GA<%dw", PRETERM_GA_MAX)
}
preterm_keep <- function (d) {
  !is.na(d$ga_week_birth) & d$ga_week_birth < PRETERM_GA_MAX
}

DOL_RANGE <- c(1, 400)
BW_RANGE <- c(300, 8000)


read_analysis <- function () {
  d <- utils::read.csv(CSV, stringsAsFactors = FALSE)
  n0 <- nrow(d)

  s <- steps_start(d, "All daily records")
  s <- steps_keep(s, "Day of life, body weight欄位存在",
                  !is.na(d$day_of_life) & !is.na(d$bw_g))
  s <- steps_keep(s, sprintf("Day of life %d-%d, BW %d-%dg",
                             DOL_RANGE[1], DOL_RANGE[2], BW_RANGE[1], BW_RANGE[2]),
                  s$data$day_of_life >= DOL_RANGE[1] & s$data$day_of_life <= DOL_RANGE[2] &
                    s$data$bw_g >= BW_RANGE[1] & s$data$bw_g <= BW_RANGE[2])
  d <- s$data

  d$kcal_total[!is.na(d$kcal_total) & (d$kcal_total < 0 | d$kcal_total > 200)] <- NA
  d$pro_total[!is.na(d$pro_total) & (d$pro_total < 0 | d$pro_total > 8)] <- NA
  d$osm[!is.na(d$osm) & (d$osm < 200 | d$osm > 2000)] <- NA

  attr(d, "dropped") <- n0 - nrow(d)
  attr(d, "raw_rows") <- n0
  attr(d, "steps") <- s$rows
  d
}

by_day <- function (d, value, days) {
  sapply(days, function (k) {
    v <- d[[value]][d$day_of_life == k]
    v <- v[!is.na(v)]
    if (!length(v)) return(c(NA, NA, NA, NA, 0))
    c(stats::quantile(v, 0.25), stats::median(v), stats::quantile(v, 0.75),
      mean(v), length(v))
  })
}

BANDS <- c(500, 700, 900, 1200, 1500, 1800, 2200)
BAND_XAT <- c(500, 900, 1200, 1500, 1800, 2200)
BAND_LABELS <- paste0(BANDS[-length(BANDS)], "-", BANDS[-1], " g")

REFERENCE <- list(
  kcal    = list(par = c(89, 92, 101, 108, 109, 111),
                 ent = c(105, 108, 119, 127, 128, 131)),
  protein = list(par = c(3.5, 3.5, 3.5, 3.4, 3.2, 3.0),
                 ent = c(4.0, 4.0, 4.0, 3.9, 3.6, 3.4)),
  ratio   = list(par = c(3.9, 4.1, 3.5, 3.1, 2.9, 2.7),
                 ent = c(3.8, 3.7, 3.4, 3.1, 2.8, 2.6))
)

BAND_VARIANTS <- list(
  list(key = "energy", label = "Energy",
       par = "kcal_par", ent = "kcal_ent", tot = "kcal_total",
       ylab = "kcal/kg/day", ylim = c(0, 90), yat = c(0, 25, 50, 75), digits = 1,
       lead = "Mean energy delivered",
       note = "Each point = days in that band, not patients."),
  list(key = "protein", label = "Protein",
       par = "pro_par", ent = "pro_ent", tot = "pro_total",
       ylab = "g/kg/day", ylim = c(0, 3.2), yat = c(0, 1, 2, 3), digits = 2,
       lead = "Mean protein delivered",
       note = "Each point = days in that band, not patients."),
  list(key = "ratio", label = "Protein / energy",
       par = c("pro_par", "kcal_par"), ent = c("pro_ent", "kcal_ent"),
       tot = c("pro_total", "kcal_total"), ref = REFERENCE$ratio,
       ylab = "g protein / 100 kcal",
       ylim = c(0, 5.5), yat = c(0, 1, 2, 3, 4, 5), digits = 2,
       lead = "Protein-to-energy ratio",
       note = "Dashed = recommended (PN and enteral are alternatives).")
)

fig01 <- function (d) {
  s <- steps_resume(d)
  s <- steps_keep(s, preterm_label(), preterm_keep(s$data))
  s <- steps_keep(s, sprintf("BW %d-%dg", BANDS[1], BANDS[length(BANDS)]),
                  !is.na(s$data$bw_g) & s$data$bw_g >= BANDS[1] &
                    s$data$bw_g < BANDS[length(BANDS)])
  d <- s$data
  mids <- (BANDS[-length(BANDS)] + BANDS[-1]) / 2
  idx <- as.integer(cut(d$bw_g, BANDS, right = FALSE))

  mean_by <- function (value) {
    vapply(seq_along(mids), function (k) {
      v <- d[[value]][idx == k]
      v <- v[!is.na(v)]
      if (!length(v)) NA_real_ else mean(v)
    }, numeric(1))
  }
  ratio_by <- function (protein, energy) {
    vapply(seq_along(mids), function (k) {
      keep <- idx == k & !is.na(d[[protein]]) & !is.na(d[[energy]]) & d[[energy]] > 5
      if (sum(keep) < 20) NA_real_ else 100 * sum(d[[protein]][keep]) / sum(d[[energy]][keep])
    }, numeric(1))
  }
  series_of <- function (cols) {
    if (length(cols) == 2) ratio_by(cols[1], cols[2]) else mean_by(cols)
  }

  out <- list()
  for (v in BAND_VARIANTS) {
    out[[v$key]] <- list(total = series_of(v$tot), par = series_of(v$par),
                         ent = series_of(v$ent))
  }
  list(mids = mids, variants = out, steps = s$rows,
       n_records = nrow(d), n_patients = length(unique(d$pid)))
}

DAILY_VARIANTS <- list(
  list(key = "energy", label = "Energy",
       par = "kcal_par", ent = "kcal_ent", tot = "kcal_total",
       ylab = "kcal/kg/day", ylim = c(0, 110), yat = c(0, 25, 50, 75, 100), digits = 1),
  list(key = "protein", label = "Protein",
       par = "pro_par", ent = "pro_ent", tot = "pro_total",
       ylab = "g/kg/day", ylim = c(0, 3.6), yat = c(0, 1, 2, 3), digits = 2)
)

fig02 <- function (d) {
  days <- 1:28
  s <- steps_resume(d)
  s <- steps_keep(s, preterm_label(), preterm_keep(s$data))
  s <- steps_keep(s, "Day of life 1-28", s$data$day_of_life <= 28)
  d <- s$data
  out <- list()
  for (v in DAILY_VARIANTS) {
    tot <- by_day(d, v$tot, days)
    pn <- by_day(d, v$par, days)[4, ]
    en <- by_day(d, v$ent, days)[4, ]

    crossover <- which(en > pn)
    out[[v$key]] <- list(
      total = tot[4, ], q25 = tot[1, ], q75 = tot[3, ], par = pn, ent = en,
      crossover = if (length(crossover)) crossover[1] else NA_integer_
    )
  }
  list(days = days, variants = out, steps = s$rows,
       n_records = nrow(d), n_patients = length(unique(d$pid)))
}

patient_summary <- function (d) {
  sp <- split(d, d$pid)
  rows <- vector("list", length(sp))
  stage <- integer(length(sp))
  for (i in seq_along(sp)) {
    x <- sp[[i]]
    x <- x[order(x$day_of_life), ]
    w <- x[!is.na(x$bw_g), ]
    start <- w[w$day_of_life >= 7, ][1, ]
    end <- w[nrow(w), ]
    if (nrow(w) < 2 || is.na(start$bw_g) ||
        (end$day_of_life - start$day_of_life) < 14) {
      stage[i] <- 1
      next
    }
    early <- x[x$day_of_life <= 14 & !is.na(x$pro_total), ]
    if (nrow(early) < 5) {
      stage[i] <- 2
      next
    }
    velocity <- 1000 * log(end$bw_g / start$bw_g) / (end$day_of_life - start$day_of_life)
    if (!is.finite(velocity) || velocity <= -5 || velocity >= 40) {
      stage[i] <- 3
      next
    }
    rows[[i]] <- data.frame(
      pid = x$pid[1],
      protein14 = mean(early$pro_total),
      kcal14 = mean(x$kcal_total[x$day_of_life <= 14], na.rm = TRUE),
      ga = x$ga_week_birth[1],
      velocity = velocity
    )
  }
  out <- do.call(rbind, rows[!vapply(rows, is.null, logical(1))])

  if (is.null(out)) {
    out <- data.frame(pid = numeric(0), protein14 = numeric(0), kcal14 = numeric(0),
                      ga = numeric(0), velocity = numeric(0))
  }

  n0 <- length(sp)
  n1 <- sum(stage == 0 | stage >= 2)
  n2 <- sum(stage == 0 | stage >= 3)
  n3 <- sum(stage == 0)
  attr(out, "steps") <- list(
    list(label = "All patients with plausible daily records", remain = n0, excluded = NA),
    list(label = ">= 2 weighed days, >= 14 d apart (first from d7)", remain = n1, excluded = n0 - n1),
    list(label = ">= 5 days with protein recorded in d1-14", remain = n2, excluded = n1 - n2),
    list(label = "Growth velocity -5 to 40 g/kg/day", remain = n3, excluded = n2 - n3)
  )
  out
}

FIG03_MIN_ROWS <- 5
FIG03_MIN_DISTINCT_X <- 4

fig03 <- function (s) {
  steps <- attr(s, "steps")

  if (nrow(s) < FIG03_MIN_ROWS ||
      length(unique(s$protein14)) < FIG03_MIN_DISTINCT_X) {
    cat("  fig03: 只有", nrow(s), "位病人通過條件，配不出 3 df 雲形，這一張跳過\n")
    return(NULL)
  }

  fit <- stats::lm(velocity ~ splines::ns(protein14, df = 3), data = s)
  grid <- data.frame(protein14 = seq(min(s$protein14), max(s$protein14), length.out = 120))
  pr <- stats::predict(fit, newdata = grid, se.fit = TRUE)
  p_overall <- stats::anova(stats::lm(velocity ~ 1, data = s), fit)[2, "Pr(>F)"]

  ymin <- min(0, min(s$velocity))
  ymax <- max(s$velocity) * 1.02
  yat <- pretty(c(ymin, ymax))
  list(px = s$protein14, py = s$velocity, steps = steps,
       fx = grid$protein14, fy = pr$fit,
       lo = pr$fit - 1.96 * pr$se.fit, hi = pr$fit + 1.96 * pr$se.fit,
       ymin = ymin, ymax = ymax, yat = yat[yat >= ymin & yat <= ymax],
       n = nrow(s), p = signif(p_overall, 3),
       r = round(stats::cor(s$protein14, s$velocity), 3))
}

fig04 <- function (d) {
  s <- steps_resume(d)
  s <- steps_keep(s, "Osmolarity recorded and within 200-2000 mOsm/L", !is.na(s$data$osm))
  s <- steps_keep(s, "PN actually running (volume > 0)",
                  !is.na(s$data$pn_volume) & s$data$pn_volume > 0)
  v <- s$data$osm
  above <- mean(v > 900) * 100
  h <- hist(v, breaks = 40, plot = FALSE)

  list(breaks = h$breaks, counts = h$counts, steps = s$rows,
       n = length(v), above_limit_pct = round(above, 1),
       median = round(stats::median(v)))
}


fig05 <- function () {
  if (!file.exists(MONTHLY)) {
    cat("  fig05: 找不到", MONTHLY, "，這一張跳過\n")
    return(NULL)
  }
  m <- utils::read.csv(MONTHLY, stringsAsFactors = FALSE)
  m <- m[!is.na(m$year) & !is.na(m$month) & m$month >= 1 & m$month <= 12 &
           !is.na(m$patients), ]
  if (!nrow(m)) return(NULL)

  years <- sort(unique(as.character(m$year)), decreasing = TRUE)
  total <- sum(as.integer(m$patients))
  lapply(years, function (y) {
    counts <- integer(12)
    rows <- m[as.character(m$year) == y, ]
    counts[rows$month] <- as.integer(rows$patients)
    steps <- list(
      list(label = "All patient-months", remain = total, excluded = NA),
      list(label = sprintf("Year %s", y),
           remain = sum(counts), excluded = total - sum(counts))
    )
    list(year = y, counts = counts, steps = steps)
  })
}

# ---- JSON------------------------------
jstr <- function (x) {
  x <- gsub('\\\\', '\\\\\\\\', x)
  x <- gsub('"', '\\\\"', x)
  x <- gsub('\n', '\\\\n', x)
  x <- gsub('\r', '\\\\r', x)
  x <- gsub('\t', '\\\\t', x)
  paste0('"', x, '"')
}

jnums <- function (x) {
  v <- vapply(x, function (n) {
    if (is.na(n) || is.nan(n) || is.infinite(n)) "null" else format(n, trim = TRUE)
  }, character(1))
  paste0("[", paste(v, collapse = ", "), "]")
}
jstrs <- function (x) {
  paste0("[", paste(vapply(x, jstr, character(1)), collapse = ", "), "]")
}
jnum <- function (x) {
  if (is.na(x) || is.nan(x) || is.infinite(x)) "null" else format(x, trim = TRUE)
}

jseries <- function (label, color, y, digits = 3) {
  sprintf('{"label": %s, "color": %s, "data": %s}',
          jstr(label), jstr(color), jnums(round(y, digits)))
}

jfig_chart <- function (id, title, caption, chart, extra = NULL) {
  sprintf('    {"id": %s, "title": %s, "caption": %s, "chart": %s%s}',
          jstr(id), jstr(title), jstr(caption), chart,
          if (is.null(extra)) "" else paste0(", ", extra))
}
jfig_chart_variants <- function (id, title, variants, extra = NULL) {
  vextra <- function (v) {
    paste0(if (is.null(v$filters)) "" else paste0(", ", jfilters(v$filters)),
           if (is.null(v$filterNote)) "" else paste0(", ", jfilternote(v$filterNote)))
  }
  body <- vapply(variants, function (v) {
    sprintf('{"key": %s, "label": %s, "caption": %s, "chart": %s%s}',
            jstr(v$key), jstr(v$label), jstr(v$caption), v$chart, vextra(v))
  }, character(1))
  sprintf('    {"id": %s, "title": %s, "caption": %s%s, "chart": %s%s, "variants": [%s]}',
          jstr(id), jstr(title), jstr(variants[[1]]$caption),
          vextra(variants[[1]]),
          variants[[1]]$chart,
          if (is.null(extra)) "" else paste0(", ", extra),
          paste(body, collapse = ", "))
}

jroutes <- function (r) {
  sprintf('{"par": %s, "ent": %s}', jnums(r$par), jnums(r$ent))
}
jreference <- function () {
  sprintf('"reference": {"bands": %s, "protein": %s, "kcal": %s, "ratio": %s}',
          jnums(BANDS), jroutes(REFERENCE$protein), jroutes(REFERENCE$kcal),
          jroutes(REFERENCE$ratio))
}

jfilters <- function (steps) {
  body <- vapply(steps, function (one) {
    sprintf('{"label": %s, "remain": %s%s}',
            jstr(one$label), jnum(one$remain),
            if (is.null(one$excluded) || is.na(one$excluded)) ""
            else paste0(', "excluded": ', jnum(one$excluded)))
  }, character(1))
  sprintf('"filters": [%s]', paste(body, collapse = ", "))
}
jfilternote <- function (text) {
  sprintf('"filterNote": %s', jstr(text))
}

d <- read_analysis()
s <- patient_summary(d)

m1 <- fig01(d)
m2 <- fig02(d)
m3 <- fig03(s)
m4 <- fig04(d)
m5 <- fig05()

fig03_json <- if (is.null(m3)) character(0) else
  jfig_chart("fig03", "[03 Protein Intake vs Weight Gain]",
    sprintf("Patel exponential model of Weight Gain Velocity vs Mean Protein Intake in 14 days. \n(Natural cubic spline, 3 df, unadjusted. n=%d, r=%.2f, p=%s.)",
            m3$n, m3$r, format(m3$p)),
    sprintf('{"kind": "scatter", "xLabel": "Mean protein intake, first 14 days (g/kg/day)", "yLabel": "Weight gain velocity (g/kg/day)", "color": %s, "yMin": %s, "yMax": %s, "yTicks": %s, "digits": 1, "px": %s, "py": %s, "fx": %s, "fy": %s, "lo": %s, "hi": %s, "note": %s}',
            jstr(COL$par), jnum(round(m3$ymin, 2)), jnum(round(m3$ymax, 2)), jnums(m3$yat),
            jnums(round(m3$px, 3)), jnums(round(m3$py, 3)),
            jnums(round(m3$fx, 3)), jnums(round(m3$fy, 3)),
            jnums(round(m3$lo, 3)), jnums(round(m3$hi, 3)),
            jstr(sprintf("n = %d   3 df natural spline   p = %.3f\nunadjusted", m3$n, m3$p))),
    extra = jfilters(m3$steps))

figs <- c(
  jfig_chart_variants("fig01", "[01 Intake by Body Weight]",
    extra = paste(jreference(), jfilters(m1$steps), sep = ", "),
    variants = lapply(BAND_VARIANTS, function (v) {
      y <- m1$variants[[v$key]]
      dashed <- if (is.null(v$ref)) "[]" else sprintf('[%s, %s]',
        jseries("PN recommended", COL$par, v$ref$par),
        jseries("Enteral recommended", COL$ent, v$ref$ent))
      list(key = v$key, label = v$label,
           caption = sprintf("%s by body weight, %d-%dg. \n%s %d records, n=%d.",
                             v$lead, BANDS[1], BANDS[length(BANDS)], v$note,
                             m1$n_records, m1$n_patients),
           chart = sprintf('{"kind": "lines", "xLabel": "Body weight (g)", "yLabel": %s, "x": %s, "xLabels": %s, "xMin": %d, "xMax": %d, "xTicks": %s, "yMin": %s, "yMax": %s, "yTicks": %s, "digits": %d, "showPoints": true, "series": [%s, %s, %s], "dashed": %s}',
                           jstr(v$ylab), jnums(m1$mids), jstrs(BAND_LABELS),
                           BANDS[1], BANDS[length(BANDS)],
                           jnums(BAND_XAT), jnum(v$ylim[1]), jnum(v$ylim[2]), jnums(v$yat),
                           v$digits,
                           jseries("Total", COL$total, y$total),
                           jseries("PN", COL$par, y$par),
                           jseries("Enteral", COL$ent, y$ent),
                           dashed))
    })),
  jfig_chart_variants("fig02", "[02 Daily Intake]",
    extra = jfilters(m2$steps),
    variants = lapply(DAILY_VARIANTS, function (v) {
      y <- m2$variants[[v$key]]
      list(key = v$key, label = v$label,
           caption = sprintf("Mean daily %s by route, d1-28. \nShaded band = IQR of total. Enteral overtakes PN on d%s. %d records, n=%d.",
                             tolower(v$label),
                             if (is.na(y$crossover)) "-" else as.character(y$crossover),
                             m2$n_records, m2$n_patients),
           chart = sprintf('{"kind": "lines", "xLabel": "Day of life", "yLabel": %s, "x": %s, "xLabels": %s, "xMin": 1, "xMax": 28, "xTicks": %s, "yMin": %s, "yMax": %s, "yTicks": %s, "digits": %d, "showPoints": false, "band": {"label": "IQR of total", "color": %s, "lo": %s, "hi": %s}, "series": [%s, %s, %s], "dashed": []}',
                           jstr(v$ylab), jnums(m2$days),
                           jstrs(paste("Day", m2$days)), jnums(c(1, 7, 14, 21, 28)),
                           jnum(v$ylim[1]), jnum(v$ylim[2]), jnums(v$yat), v$digits,
                           jstr(COL$total), jnums(round(y$q25, 3)), jnums(round(y$q75, 3)),
                           jseries("PN", COL$par, y$par),
                           jseries("Enteral", COL$ent, y$ent),
                           jseries("Total", COL$total, y$total)))
    })),
  fig03_json,
  jfig_chart("fig04", "[04 PN Osmolarity]",
    sprintf("Osmolarity on days with PN actually running (n = %2$d). Median %1$d mOsm/L; \n%3$.0f%% exceed 900 mOsm/L -> central access.",
            m4$median, m4$n, m4$above_limit_pct),
    sprintf('{"kind": "histogram", "xLabel": "Osmolarity (mOsm/L)", "yLabel": "Prescriptions", "breaks": %s, "counts": %s, "threshold": {"value": 900, "label": "900 mOsm/L peripheral limit"}, "colors": {"below": %s, "above": %s}}',
            jnums(m4$breaks), jnums(m4$counts), jstr(COL$par), jstr(COL$warn)),
    extra = jfilters(m4$steps))
)

if (!is.null(m5)) {
  figs <- c(figs, jfig_chart_variants("fig05", "[05 Monthly WM usage]",
    lapply(m5, function (y) {
      list(key = y$year, label = y$year,
           caption = sprintf("Distinct patients with water meter records by month, %s (%d patient-months). \nRe-admission within the same month counts once; a stay spanning two months counts in both, so the twelve months sum to more than the year's patients.",
                             y$year, sum(y$counts)),
           filters = y$steps,
           chart = sprintf('{"kind": "monthly", "xLabel": "Month", "yLabel": "Patients", "labels": %s, "counts": %s}',
                           jstrs(as.character(1:12)), jnums(y$counts)))
    })))
}

writeLines(c(
  "{",
  sprintf('  "generatedAt": %s,', jstr(format(Sys.time(), "%Y-%m-%dT%H:%M:%S%z"))),
  sprintf('  "rowsRead": %d,', attr(d, "raw_rows")),
  sprintf('  "rowsDropped": %d,', attr(d, "dropped")),
  sprintf('  "patients": %d,', length(unique(d$pid))),
  '  "figures": [',
  paste(figs, collapse = ",\n"),
  "  ]",
  "}"
), file.path(OUT, "figures.json"))


stale <- list.files(OUT, pattern = "\\.svg$")
if (length(stale)) {
  unlink(file.path(OUT, stale))
  cat("removed", length(stale), "stale SVG from an older version\n")
}

cat("wrote", length(figs), "figures to", file.path(OUT, "figures.json"), "\n")
cat("  fig01:", m1$n_records, "records /", m1$n_patients, "patients\n")
cat("  fig02:", m2$n_records, "records, 交叉日 energy/protein =",
    m2$variants$energy$crossover, "/", m2$variants$protein$crossover, "\n")
if (!is.null(m3)) {
  cat("  fig03: n =", m3$n, " r =", m3$r, " p =", m3$p, "\n")
}
cat("  fig04: n =", m4$n, " ", m4$above_limit_pct, "% above 900,", length(m4$counts), "bins\n")
if (!is.null(m5)) {
  cat("  fig05:", length(m5), "年（", paste(vapply(m5, function (y) y$year, character(1)),
      collapse = " "), "）\n")
}
cat("  dropped", attr(d, "dropped"), "of", attr(d, "raw_rows"), "rows on plausibility filters\n")
