# Quantitative Study: Mike Webster's "7%+ Over 3 Days Under Both 50 & 200 SMA" Signal (1974–2026)

**As-of Date:** Friday, December 18, 2026  
**Verified Index:** Nasdaq Composite (`^IXIC`)  
**Primary Data Sources:** Yahoo Finance v8 Chart API (`^IXIC` daily OHLC, 1971-02-05 to 2026-12-18, 14,086 trading days; `^VIX` daily close, 1990-01-02 to 2026-12-18, 9,310 trading days; fetched 2026-12-19T04:09Z). Source table: Mike Webster (`@mwebster1971`) X post `2134127232062980109` (posted 2026-12-19T03:22:36Z), image `/workspace/x-media/HZ3xWsFbkAASm57.png`.

---

## Executive Conclusion

1. **Exact Index & Rule Replication (47/47 Match):** Mike Webster's 47-date table is an **exact 100% set match** (0 missing dates, 0 extra dates, 47/47 up-days match) to a full-history 1971–2026 scan of the **Nasdaq Composite (`^IXIC`)** satisfying:
   - `(Close[t] / Close[t-3] - 1) >= 7.0%` AND `Close[t] < SMA50[t]` AND `Close[t] < SMA200[t]`.
2. **Not an Automatic Bottom:** Historically, this thrust is a **high-variance volatility event**, not a high-probability bottom signal on its own. Across all **46 historical signals**, median forward returns are modest near-term (**+1.12%** at +21d, 52.2% hit rate; **+5.30%** at +63d, 56.5%) and strongly bimodal at 1 year (**+19.41%** median, 60.9% hit rate, IQR **-23.48% to +42.98%**). **65.2%** undercut their 3-day pre-signal low within 1 year (median 18.5 trading days), and **80.4%** undercut the signal-day low (median 3.0 trading days).
3. **Deduplicating Bear-Market Clusters Does Not Rescue the Base Rate:** Using a 20-trading-day cooldown collapses the 46 historical signals into **23 independent episodes** (42d cooldown: 19; 63d cooldown: 14). Only **7 of 23 episodes (30.4%)** were Major Bottoms; **16 of 23 (69.6%)** were Bear-Market Rallies or Rollovers/Chop. Deduplicated median returns are **+0.68%** (+21d, 52.2% hit), **+6.20%** (+63d, 60.9%), **+1.03%** (+126d, 52.2%), and **+18.07%** (+252d, 60.9%), with **60.9%** undercutting the 3-day low.
4. **What Separates Major Bottoms from Rollovers:** Pre-signal **implied volatility (VIX)** and **post-signal price defense** are the clearest discriminators:
   - **Pre-signal VIX (1990+):** Major Bottoms occurred at median **VIX 37.56** (dedup: 35.70) vs **28.14** (dedup: 25.72) for Non-Bottoms. True bottoms coincided with genuine panic/capitulation.
   - **Post-signal confirmation (strongest operational filter):** **76.9%** of Major Bottom signals (**85.7%** of dedup episodes, 6/7) held their signal-day low for the entire first 21 trading days, vs only **12.1%** of Non-Bottoms (**12.5%** dedup, 2/16). By +10d, dedup Major Bottoms had median **+9.28%** vs **-0.28%** for Non-Bottoms.
5. **2026-12-18 Positioning — Extreme Low-VIX / Shallow-Pullback Outlier:** Friday's signal (`^IXIC` close **24,888.18**, +7.71% close-to-close over 3 days; Mike's table lists +7.33%) is the **closest to the 200 SMA (-1.52%, 100th pct)**, the **second-shallowest cycle drawdown (-9.82%, 97.8th pct)**, and the **lowest VIX close (17.39, 0th pct)** in the entire post-1990 record. Historically, all 5 lowest-VIX signals (VIX 19.19–23.51) rolled over with negative 1-year returns (-10.1% to -40.0%), and **3 of the 4 closest quantitative analogs (`2022-03-17`, `2015-08-28`, `2022-02-01`) rolled over or chopped hard**. Practical takeaway: treat 2026-12-18 as a **prove-it inflection**, not a confirmed bottom—watch whether `^IXIC` decisively reclaims the 50 SMA (25,028) and 200 SMA (25,272) while holding Friday's low (**24,312.74**) over the next 10–21 trading days.

---

## 1. Index Verification, Transcription Audit & Full-History Scan

### Data Sources & Limitations
- **Primary Price Data:** Yahoo Finance v8 Chart API (`^IXIC`), 14,086 daily OHLC bars from `1971-02-05` through `2026-12-18`.
- **Volatility Data:** Yahoo Finance v8 Chart API (`^VIX`), 9,310 daily bars from `1990-01-02` through `2026-12-18` (`null` for the 4 pre-1990 signals: 1974, 1980, and both 1987 dates).
- **Alternate Source Check:** FRED (`NASDAQCOM`, `VIXCLS`) returned HTTP 403 / timeout and Stooq (`^ndq`) returned SSL EOF from this sandbox environment; Yahoo Finance `^IXIC` and `^VIX` are the sole verified sources used.
- **Early OHLC Limitation:** Yahoo Finance `^IXIC` daily `High` and `Low` equal `Close` prior to **1984-10-11**. This affects 2 of the 47 events (`1974-10-11` and `1980-04-01`), where intraday MFE/MAE and signal-day low undercut necessarily fall back to closing prices. Close-based undercut metrics are reported alongside intraday metrics for apples-to-apples comparison across all 46 historical events.

### Transcription Audit (`mike_dates.csv` vs `HZ3xWsFbkAASm57.png`)
- **47 of 47 rows checked:** Zero discrepancies in dates, up-days out of 3, or 3-day % figures.
- **1 minor capitalization typo:** `mike_dates.csv` transcribed `2025-04-11` as lowercase `"major market bottom, never undercuts"`; the source image shows capital `"Major market bottom, never undercuts"` (corrected in `study_data.json` and `events.csv`). Note that `2001-10-12` (`"start of powerful rally..."`) and `2025-04-24` (`"major market bottom..."`) are genuinely lowercase in Mike's original image.

### Exact Rule Replication & Discrepancies
Testing `(Close[t] / Close[t-3] - 1) >= 7.0%` AND `Close[t] < SMA50[t]` AND `Close[t] < SMA200[t]` across all 14,086 trading days of `^IXIC` (1971–2026):
- **Total scan hits:** **47** (exact 47/47 match with Mike's table; **0 extra**, **0 missing**).
- **SMA timing verified:** On all 47 dates, `^IXIC` was below both SMAs at `t`, `t-3`, and all 3 intervening days. Crucially, **14 other dates** in history had a >=7% 3-day move starting below both SMAs at `t-3` that **crossed above the 50 or 200 SMA on day `t`** (e.g., `2003-03-17`, `2022-03-18`, `2022-11-14`), and **none** appear in Mike's table—proving the SMA condition is evaluated at signal-day close `t`.
- **Threshold verified:** Strict `>= 7.00%` (`1998-10-19` at `+6.99%` was excluded).
- **3-Day % Return Differences:** **43 of 47 dates** match Yahoo `^IXIC` within **±0.01%** (median abs diff **0.003%**). Four dates show small differences:

| Date | Mike Table 3d % | Yahoo `^IXIC` Close 3d % | Diff | Likely Cause |
| :--- | ---: | ---: | ---: | :--- |
| 1980-04-01 | 7.34% | 7.29% | -0.05% | Minor historical vendor close variance |
| 1987-11-02 | 12.49% | 12.47% | -0.02% | Minor historical vendor close variance |
| 2022-03-17 | 7.78% | 8.22% | +0.44% | Intraday snapshot or vendor close difference |
| 2026-12-18 | 7.33% | 7.71% | +0.38% | Likely compiled intraday before final 4:00 PM ET close (`24,800` vs close `24,888.18`) |

---

## 2. Aggregate Forward Returns: All 46 Historical Signals vs. 23 Deduplicated Episodes

Because bear markets generate rapid clusters (e.g., 21 signals in 2000–2002, 7 in 2008–2009), raw signal counts overweight prolonged bears. Deduplicating with a **20-trading-day cooldown** (keeping the first signal of each cluster) yields **23 independent historical episodes** (42d cooldown: 19 episodes; 63d cooldown: 14 episodes).

### All 46 Historical Signals (`1974-10-11` to `2025-04-24`)

| Horizon | N | Mean | Median | Hit Rate (>0%) | Q25 | Q75 | IQR | Min | Max |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **+1d** | 46 | +0.15% | +0.33% | 56.5% | -1.09% | +1.31% | 2.40% | -8.47% | +6.44% |
| **+5d** | 46 | +0.36% | +1.44% | 56.5% | -4.47% | +4.51% | 8.98% | -14.92% | +14.91% |
| **+10d** | 46 | +1.24% | +3.57% | 60.9% | -1.65% | +5.25% | 6.90% | -17.30% | +11.28% |
| **+21d (1m)** | 46 | +0.33% | +1.12% | 52.2% | -7.33% | +10.54% | 17.87% | -23.72% | +16.93% |
| **+42d (2m)** | 46 | +1.10% | +2.39% | 54.3% | -12.22% | +15.32% | 27.54% | -33.03% | +27.51% |
| **+63d (3m)** | 46 | +2.86% | +5.30% | 56.5% | -15.29% | +19.64% | 34.93% | -34.59% | +48.57% |
| **+126d (6m)** | 46 | +5.06% | +5.25% | 54.3% | -16.02% | +21.45% | 37.47% | -42.10% | +48.66% |
| **+252d (1y)** | 46 | +13.60% | +19.41% | 60.9% | -23.48% | +42.98% | 66.46% | -51.00% | +75.75% |

- **Close-to-Close MFE / MAE (All 46, medians):** 1m MFE **+7.71%** / MAE **-5.35%**; 3m MFE **+8.57%** / MAE **-9.00%**; 6m MFE **+18.28%** / MAE **-15.14%**; 1y MFE **+24.98%** / MAE **-17.61%**.
- **Undercut Rates (within 252 trading days):** **80.4%** undercut signal-day low (median **3.0** trading days); **65.2%** undercut 3-day pre-signal low (median **18.5** trading days).

### Deduplicated Independent Episodes (20-Trading-Day Cooldown, N = 23)

| Horizon | N | Mean | Median | Hit Rate (>0%) | Q25 | Q75 | IQR | Min | Max |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **+1d** | 23 | +0.31% | +0.50% | 60.9% | -1.08% | +1.85% | 2.93% | -8.47% | +6.44% |
| **+5d** | 23 | +1.05% | +1.45% | 56.5% | -3.00% | +4.37% | 7.37% | -8.21% | +14.91% |
| **+10d** | 23 | +1.23% | +0.78% | 60.9% | -1.18% | +5.80% | 6.98% | -13.08% | +11.28% |
| **+21d (1m)** | 23 | +0.82% | +0.68% | 52.2% | -6.04% | +9.86% | 15.90% | -17.44% | +16.93% |
| **+42d (2m)** | 23 | +2.56% | +2.55% | 60.9% | -9.29% | +14.70% | 23.99% | -33.03% | +26.49% |
| **+63d (3m)** | 23 | +5.18% | +6.20% | 60.9% | -13.93% | +19.13% | 33.06% | -24.95% | +48.57% |
| **+126d (6m)** | 23 | +5.48% | +1.03% | 52.2% | -13.80% | +24.77% | 38.57% | -42.10% | +48.66% |
| **+252d (1y)** | 23 | +12.74% | +18.07% | 60.9% | -14.59% | +31.71% | 46.30% | -49.21% | +75.75% |

- **Close-to-Close MFE / MAE (Dedup 23, medians):** 1m MFE **+5.14%** / MAE **-4.39%**; 3m MFE **+8.22%** / MAE **-7.32%**; 6m MFE **+18.59%** / MAE **-11.63%**; 1y MFE **+22.20%** / MAE **-15.81%**.
- **Undercut Rates (Dedup 23):** **78.3%** undercut signal-day low (median **3.0** trading days); **60.9%** undercut 3-day pre-signal low (median **15.5** trading days).

---

## 3. Splits by Outcome Bucket, Up-Days Out of 3, and Market Era

### By Normalized Outcome Bucket (from Mike's Notes, All 46)

| Outcome Bucket | N | +21d Med (Hit%) | +63d Med (Hit%) | +126d Med (Hit%) | +252d Med (Hit%) | Undercut 3d Low (1y) |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| **Major Bottom** | 13 | +11.89% (100.0%) | +23.64% (100.0%) | +36.87% (100.0%) | +59.73% (100.0%) | **0.0%** |
| **Tradable Rally then Roll** | 13 | +6.14% (69.2%) | +6.29% (53.8%) | +6.66% (53.8%) | -14.24% (30.8%) | **92.3%** |
| **Rollover / Chop** | 20 | -7.64% (10.0%) | -13.64% (30.0%) | -7.96% (25.0%) | +7.50% (55.0%) | **90.0%** |

*Subjective vs. Objective Reconciliation:* Mike's 13 "Major Bottom" labels align **13/13 (100%)** with our strict objective bottom definition (positive +63d, +126d, +252d AND zero undercut of 3-day pre-signal low over 252 trading days). Only 3 of the 33 non-bottom labels (`1987-10-30`, `1987-11-02`, `2011-10-06`) met the objective no-undercut/+1y screen despite painful near-term rollovers/retests that justified Mike's caution.

### By Up-Days Out of 3 (All 46)

| Up Days / 3 | N | +21d Median | +63d Median | +126d Median | +252d Median | +252d Hit Rate |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| **3 of 3** *(incl. 2026-12-18)* | 25 | +0.68% | +6.20% | +3.83% | +16.51% | 60.0% |
| **2 of 3** | 20 | +0.07% | -10.75% | +4.16% | +22.16% | 60.0% |
| **1 of 3** *(2020-03-25 only)* | 1 | +16.93% | +34.19% | +43.99% | +75.75% | 100.0% |

*Takeaway:* Having **3/3 up days** improves intermediate (+63d) median return (+6.20% vs -10.75% for 2/3) but delivers **no improvement in 1-year hit rate** (60.0% vs 60.0%).

### By Historical Era / Cycle

| Era | N | +63d Median | +126d Median | +252d Median | Notes |
| :--- | ---: | ---: | ---: | ---: | :--- |
| **1974–1998 (Pre-DotCom)** | 5 | +7.08% | +27.99% | +27.38% | 3 Major Bottoms (1974, 1980, 1998); 2 Post-Crash Rollovers (1987) |
| **2000–2002 (Dot-Com Bear)** | 21 | -2.11% | -16.30% | -26.51% | 19 Bear Rallies/Rollovers before final Oct 2002 bottom (2 signals) |
| **2008–2009 (GFC)** | 7 | -12.02% | +19.36% | +39.58% | 6 Oct–Dec 2008 Rollovers/Bounces before Mar 2009 bottom |
| **2011–2015 (Mid-Cycle Shocks)** | 3 | +6.20% | +14.74% | +18.07% | All 3 chopped/rolled near-term before recovering |
| **2020 (COVID Crash)** | 4 | +30.55% | +41.84% | +72.39% | All 4 marked Major Bottom (V-shaped recovery) |
| **2022 (Fed Tightening Bear)** | 3 | -12.42% | -11.70% | -14.24% | All 3 failed (Feb, Mar, May 2022) |
| **2025 (April 2025 Shock)** | 3 | +22.97% | +34.45% | +43.60% | All 3 marked Major Bottom (Apr 9, 11, 24) |

---

## 4. What Separates Major Bottoms from Bear-Market Rallies & Rollovers?

| Feature | Major Bottom Med [IQR] (All, n=13) | Non-Bottom Med [IQR] (All, n=33) | Dedup Bottom Med (n=7) | Dedup Non-Bottom Med (n=16) | Separation Insight |
| :--- | ---: | ---: | ---: | ---: | :--- |
| **VIX Close (1990+)** | **37.56** [35.26, 44.30] | **28.14** [24.62, 35.77] | **35.70** | **25.72** | **Strong pre-signal separator (+9.4 to +10.0 pts):** True bottoms happen in panic, not calm. |
| **Cycle Drawdown from ATH** | -19.53% [-55.85, -17.58] | -50.35% [-66.36, -31.29] | -24.78% | -46.08% | Bimodal for bottoms: fast V-shocks (-15% to -25%) OR exhausted secular bears (-56% to -76%). |
| **Distance vs 200 SMA** | -8.86% [-23.17, -7.00] | -23.02% [-25.33, -12.63] | -12.13% | -10.07% | Weak separator after deduplication (only -2.1% gap). |
| **Distance vs 50 SMA** | -4.54% [-8.48, -3.68] | -7.03% [-11.45, -5.09] | -4.52% | -6.56% | Modest: bottoms are slightly closer to reclaiming 50 SMA. |
| **Days Below 200 SMA** | 25 [17, 143] | 62 [32, 92] | 25 | 41.5 | Bimodal for bottoms: 13–25d (V-shocks) or 143–241d (secular lows). |
| **20d Realized Vol (Ann.)** | 58.33% [37.54, 90.58] | 57.84% [46.88, 69.30] | 46.74% | 46.86% | No separation on RV20 alone; implied vol (VIX) matters more. |
| **3-Day Signal Return** | 8.16% [7.39, 9.74] | 8.38% [7.59, 10.21] | 7.39% | 8.02% | Bigger 3-day spikes do NOT predict better outcomes. |
| **Follow-Through: +5d** | **+3.86%** [-0.32, +5.46] | **+0.96%** [-5.29, +4.24] | **+3.86%** | **+0.19%** | Bottoms keep pushing higher in week 1. |
| **Follow-Through: +10d** | **+4.57%** [+4.07, +9.28] | **-0.47%** [-3.39, +4.11] | **+9.28%** | **-0.28%** | **Sharp post-signal divergence (+9.6% dedup spread).** |
| **Held Signal-Day Low (21d)** | **76.9%** (10/13) | **12.1%** (4/33) | **85.7%** (6/7) | **12.5%** (2/16) | **Single strongest actionable filter.** |

---

## 5. Positioning of 2026-12-18 & Closest Historical Analogs

### Current Readings (`^IXIC` Close on 2026-12-18: `24,888.18`, Low: `24,312.74`)

| Metric | 2026-12-18 | Pct Rank (All 46) | Major Bottom Median [IQR] | Non-Bottom Median [IQR] | Assessment |
| :--- | ---: | ---: | ---: | ---: | :--- |
| **Cycle Drawdown from ATH** | **-9.82%** | 97.8% | -19.53% [-55.85, -17.58] | -50.35% [-66.36, -31.29] | 2nd shallowest in 55 yrs (only 2015-08-28 at -7.48% was shallower) |
| **Distance vs 200 SMA** | **-1.52%** | **100.0%** | -8.86% [-23.17, -7.00] | -23.02% [-25.33, -12.63] | **Shallowest of all 47 signals** (200 SMA = 25,272.37) |
| **Distance vs 50 SMA** | **-0.56%** | 97.8% | -4.54% [-8.48, -3.68] | -7.03% [-11.45, -5.09] | Virtually at the 50 SMA (25,028.00) |
| **Days Below 200 SMA** | **25** | 30.4% | 25 [17, 143] | 62 [32, 92] | Matches fast-bottom median (e.g., 2025-04-09 = 25d) |
| **20d Realized Vol (Ann.)** | **40.76%** | 19.6% | 58.33% [37.54, 90.58] | 57.84% [46.88, 69.30] | Below median of both groups |
| **VIX Close** | **17.39** | **0.0%** | **37.56** [35.26, 44.30] | **28.14** [24.62, 35.77] | **Lowest VIX of any signal since 1990** (prior min: 19.19 on 2002-05-15) |
| **3-Day Return (Close)** | **+7.71%** | 34.8% | +8.16% [+7.39, +9.74] | +8.38% [+7.59, +10.21] | Typical magnitude (Mike table: +7.33%) |

### Closest Historical Analogs (Standardized Euclidean Distance on 5 Pre-Signal State Variables)
Variables: `[drawdown_cycle_pct, pct_vs_sma200, pct_vs_sma50, days_below_sma200, rv20_ann_pct]` (z-scored across all 46 historical events).

| Rank | Date | Dist | Mike Outcome Bucket | Cycle DD | vs 200 SMA | Days <200 | RV20 | VIX | +63d | +126d | +252d |
| :--- | :--- | ---: | :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | **2022-03-17** | 0.76 | Tradable Rally then Roll | -15.21% | -7.50% | 42 | 36.8% | 25.67 | -21.80% | -15.91% | -14.24% |
| 2 | **2015-08-28** | 0.90 | Rollover / Chop | -7.48% | -1.73% | 7 | 29.5% | 26.05 | +6.20% | -2.87% | +8.37% |
| 3 | **1998-10-16** | 0.95 | Major Bottom | -19.53% | -7.88% | 17 | 47.1% | 34.82 | +48.57% | +48.66% | +65.90% |
| 4 | **2022-02-01** | 1.05 | Rollover / Chop | -10.66% | -2.61% | 11 | 29.3% | 21.96 | -12.42% | -11.70% | -14.95% |
| 5 | **2025-04-24** | 1.37 | Major Bottom | -14.91% | -6.42% | 35 | 62.1% | 26.47 | +22.97% | +33.65% | +44.98% |
| 6 | **2025-04-09** | 1.59 | Major Bottom | -15.11% | -7.00% | 25 | 58.3% | 33.62 | +20.21% | +34.45% | +35.38% |

*VIX-inclusive analog check (1990+, n=42):* Adding VIX pushes **all three top analogs** into the Rollover/Tradable Rally camp: **1. `2022-03-17` (d=0.99)**, **2. `2015-08-28` (d=1.19)**, **3. `2022-02-01` (d=1.22)**, followed by `2025-04-24` (d=1.59) and `1998-10-16` (d=1.66). Furthermore, **all 5 lowest-VIX signals in the 1990–2025 record** (`2002-05-15` VIX 19.19, `2002-03-05` 20.30, `2022-02-01` 21.96, `2000-06-01` 22.36, `2000-12-11` 23.51) were **5-for-5 Rollovers / Bear Rallies** with negative 1-year returns (-10.1% to -40.0%).

---

## 6. Practical Implications & Statistical Caveats

### Practical Implications for 2026-12-18
- **Do not treat Friday's thrust as a standalone all-clear.** The base rate of a Major Bottom is only **30.4%** on independent episodes, and 2026-12-18 lacks the VIX panic (>26–35) that accompanied every single post-1990 Major Bottom in the dataset.
- **What would flip the odds bullish (the 10–21 day prove-it test):** Because `^IXIC` closed just **0.56%** below its 50 SMA (25,028) and **1.52%** below its 200 SMA (25,272), a clean reclaim and hold above both moving averages while **defending Friday's intraday low (24,312.74)**—and especially the 3-day pre-signal low (**23,045.12** from Dec 16)—over the next 10–21 trading days would place 2026-12-18 into the post-signal profile where **85.7%** of deduplicated Major Bottoms lived (vs only **12.5%** of failures).
- **What would confirm a failure:** An undercut of **24,312.74** within the first 3–10 trading days (median undercut time for failures is 3 days) or rejection at the 50/200 SMA cluster would mirror `2022-02-01`, `2022-03-17`, and `2015-08-28`.

### Statistical Caveats
1. **Small Independent Sample Size:** Although 46 historical dates look substantial, clustering reduces them to only **23 independent episodes** (7 Major Bottoms, 16 Non-Bottoms) at a 20-day cooldown—and just 14 episodes at a 63-day cooldown. Subgroup splits (e.g., 1/3 up-days n=1, individual eras n=3–4) have wide confidence intervals.
2. **Hindsight Bias in Outcome Labels:** Mike's notes ("Major market bottom", "Rolls over") are retrospective classifications. Real-time decisions can only condition on pre-signal state (drawdown, VIX, SMA distance) and incremental post-signal price action (holding signal-day low, +5d/+10d follow-through).
3. **Regime Non-Stationarity:** Market microstructure, index composition (Nasdaq Composite is far more mega-cap tech concentrated in 2026 than in 1974–1998), and volatility mechanics (0DTE options suppressing VIX) have shifted over 55 years; 2026's VIX of 17.39 alongside 40.8% 20-day Nasdaq realized volatility reflects an unusually compressed VIX-to-Nasdaq-RV ratio that has no direct precedent in the 1990–2025 sample.
