/** Plot the published sentiment scores and the documented sensitivity study. */
import type { MarketMetrics } from "@/lib/api";

const SCORE_TICKS = [0, 0.25, 0.5, 0.75, 1];
const GAP_TICKS = [-0.4, -0.2, 0, 0.2, 0.4];
const SENTIMENT_CLASSES = ["positive", "neutral", "negative"];
const MARKET_SERIES = [
  { market: "US", barColor: "bg-indigo-500", textColor: "text-indigo-600" },
  { market: "India", barColor: "bg-amber-500", textColor: "text-amber-600" },
] as const;

// Keep each point estimate with the range from the same documented run.
const RESAMPLING_RESULTS = [
  { label: "Original benchmark", estimate: 0.063, lower: -0.194, upper: 0.357 },
  { label: "Matched Qwen pilot", estimate: 0.047, lower: -0.161, upper: 0.306 },
];

const CHART_PANEL = "min-w-0 rounded-xl border border-[var(--line)] bg-[var(--panel)] p-4 sm:p-6";

/** Show the direction of a signed gap or one of its axis ticks. */
function formatGap(gap: number, digits: number): string {
  return `${gap > 0 ? "+" : ""}${gap === 0 ? "0" : gap.toFixed(digits)}`;
}

/** Compare both markets on the full 0–1 F1 scale. */
export function SentimentChart({ usMetrics, indiaMetrics }: {
  usMetrics: MarketMetrics;
  indiaMetrics: MarketMetrics;
}) {
  const scoreGroups = [
    { label: "Macro-F1", US: usMetrics.macro_f1, India: indiaMetrics.macro_f1 },
    ...SENTIMENT_CLASSES.map((label) => ({
      label,
      US: usMetrics.per_class[label].f1,
      India: indiaMetrics.per_class[label].f1,
    })),
  ];

  return (
    <figure className={CHART_PANEL} aria-labelledby="sentiment-chart-title">
      <figcaption>
        <h2 id="sentiment-chart-title" className="text-lg font-semibold">Sentiment F1 by market</h2>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Original benchmark · {usMetrics.n} US and {indiaMetrics.n} India passages
        </p>
      </figcaption>
      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs" aria-hidden="true">
        {MARKET_SERIES.map(({ market, barColor, textColor }) => (
          <span key={market} className={`inline-flex items-center gap-2 ${textColor}`}>
            <span className={`size-2 rounded-sm ${barColor}`} />{market}
          </span>
        ))}
      </div>
      <ul className="mt-4 space-y-2">
        {scoreGroups.map((group) => (
          <li key={group.label} className="grid grid-cols-[4.3rem_minmax(0,1fr)_3rem] items-center gap-x-2 sm:gap-x-3">
            <span className="text-xs font-medium capitalize">{group.label}</span>
            <div aria-hidden="true" className="grid grid-rows-2 items-center gap-2 bg-[linear-gradient(to_right,var(--line)_1px,transparent_1px)] bg-[length:25%_100%] py-1 shadow-[1px_0_var(--line)]">
              {MARKET_SERIES.map(({ market, barColor }) => (
                <div key={market} className={`h-2 rounded-r-sm ${barColor}`} style={{ width: `${group[market] * 100}%` }} />
              ))}
            </div>
            <div className="grid text-right font-mono text-xs tabular-nums">
              {MARKET_SERIES.map(({ market, textColor }) => (
                <span key={market} className={textColor}>
                  <span className="sr-only">{market} </span>{group[market].toFixed(3)}
                </span>
              ))}
            </div>
          </li>
        ))}
      </ul>
      <div aria-hidden="true" className="relative ml-[4.8rem] mr-14 mt-1 h-4 font-mono text-[0.65rem] tabular-nums text-[var(--muted)] sm:ml-[5.05rem] sm:mr-[3.75rem]">
        {SCORE_TICKS.map((tick) => (
          <span key={tick} className="absolute -translate-x-1/2" style={{ left: `${tick * 100}%` }}>
            {tick === 0 ? "0" : tick.toFixed(2)}
          </span>
        ))}
      </div>
    </figure>
  );
}

/** Place a signed macro-F1 difference on the chart's symmetric axis. */
function getGapPosition(gap: number): number {
  const minGap = GAP_TICKS[0];
  const maxGap = GAP_TICKS[GAP_TICKS.length - 1];
  return ((gap - minGap) / (maxGap - minGap)) * 100;
}

/** Show both historical point estimates with their disclosure bootstrap ranges. */
export function GapRangeChart() {
  return (
    <figure className={CHART_PANEL} aria-labelledby="gap-chart-title">
      <figcaption>
        <h2 id="gap-chart-title" className="text-lg font-semibold">Uncertainty in the market gap</h2>
        <p className="mt-1 text-sm text-[var(--muted)]">US macro-F1 minus India macro-F1</p>
      </figcaption>
      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-[var(--muted)]" aria-hidden="true">
        <span className="inline-flex items-center gap-2"><span className="size-2 rounded-full bg-[var(--accent)]" />Observed gap</span>
        <span className="inline-flex items-center gap-2"><span className="h-0.5 w-4 bg-neutral-400" />Resampling range</span>
      </div>
      <div className="mt-4">
        <ul>
          {RESAMPLING_RESULTS.map(({ label, estimate, lower, upper }) => (
            <li key={label}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1 text-xs">
                <span className="font-medium">{label}</span>
                <span className="font-mono tabular-nums text-[var(--muted)]">
                  <span className="sr-only">Observed gap </span>{formatGap(estimate, 3)}
                  <span className="sr-only">. Range </span><span aria-hidden="true"> · </span>
                  {formatGap(lower, 3)} to {formatGap(upper, 3)}
                </span>
              </div>
              <div aria-hidden="true" className="relative mx-4 h-9">
                <span className="absolute inset-y-1 w-px border-l border-dashed border-neutral-500" style={{ left: `${getGapPosition(0)}%` }} />
                <span className="absolute top-1/2 h-2 -translate-y-1/2 border-x border-neutral-400" style={{ left: `${getGapPosition(lower)}%`, width: `${getGapPosition(upper) - getGapPosition(lower)}%` }}>
                  <span className="absolute inset-x-0 top-1/2 h-px bg-neutral-400" />
                </span>
                <span className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--accent)] ring-2 ring-[var(--panel)]" style={{ left: `${getGapPosition(estimate)}%` }} />
              </div>
            </li>
          ))}
        </ul>
        <div aria-hidden="true" className="relative mx-4 h-5 border-t border-[var(--line)] font-mono text-[0.65rem] tabular-nums text-[var(--muted)]">
          {GAP_TICKS.map((tick) => (
            <span key={tick} className="absolute top-1 -translate-x-1/2" style={{ left: `${getGapPosition(tick)}%` }}>
              {formatGap(tick, 1)}
            </span>
          ))}
        </div>
      </div>
      <p className="mt-3 text-xs leading-relaxed text-[var(--muted)]">
        Both ranges cross zero. They show the middle 95% of 5,000 disclosure-level resamples from the November 2026 sensitivity study.
      </p>
    </figure>
  );
}
