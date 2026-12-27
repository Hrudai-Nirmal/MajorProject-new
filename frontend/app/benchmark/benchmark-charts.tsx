"use client";

/** Render the Benchmark dashboard with responsive, keyboard-navigable Recharts plots. */
import { useState, type ReactNode } from "react";
import {
  Bar, BarChart, CartesianGrid, ErrorBar, LabelList, Line, LineChart, ReferenceLine,
  ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis,
} from "recharts";
import type { Market, MarketComparison, RecallComparison, SentimentCounts, SentimentMetric } from "./benchmark-chart-data";

const MARKET_SERIES = [
  { key: "US", color: "#abc1f0" },
  { key: "India", color: "#f1ba75" },
] as const;
const SENTIMENT_SERIES = [
  { key: "Positive", color: "#76bfa5" },
  { key: "Neutral", color: "#9caed5" },
  { key: "Negative", color: "#dc8f98" },
] as const;
const MISSING_COLOR = "#858585";
const AXIS_STYLE = { fill: "var(--muted)", fontSize: 11 };
const TOOLTIP_STYLE = {
  contentStyle: { background: "var(--inset)", border: "1px solid var(--line)", borderRadius: 8, fontSize: 12 },
  labelStyle: { color: "var(--ink)" },
  cursor: { fill: "rgba(255,255,255,0.05)", stroke: "var(--line)" },
  isAnimationActive: false,
};
const SCORE_DOMAIN: [number, number] = [0, 1];
const SCORE_TICKS = [0, 0.25, 0.5, 0.75, 1];
const RETRIEVAL_TICKS = [1, 3, 5, 10];
const SENTIMENT_METRICS: SentimentMetric[] = ["F1", "Precision", "Recall"];

// These estimates and intervals belong to the same November 2026 resampling runs.
const GAP_ROWS = [
  { label: "Original", estimate: 0.063, lower: -0.194, upper: 0.357 },
  { label: "Matched Qwen", estimate: 0.047, lower: -0.161, upper: 0.306 },
].map((row) => ({ ...row, deviation: [row.estimate - row.lower, row.upper - row.estimate] }));

type ValueFormat = "score" | "percent" | "duration";

/** Apply units at display time so the chart axes retain the original numeric values. */
function formatValue(value: unknown, format: ValueFormat): string {
  if (typeof value !== "number") return "—";
  if (format === "percent") return `${(value * 100).toFixed(1)}%`;
  if (format === "duration") return `${value.toFixed(0)} ms`;
  return value.toFixed(3);
}

/** Render signed differences consistently in the interval plot and its values. */
function formatGap(value: number, digits: number): string {
  return value === 0 ? "0" : `${value > 0 ? "+" : ""}${value.toFixed(digits)}`;
}

/** Make exact chart values available without requiring hover or color interpretation. */
function ChartFrame({ id, title, description, controls, legend, children, columns, rows, note }: {
  id: string;
  title: string;
  description: string;
  controls?: ReactNode;
  legend?: readonly { key: string; color: string }[];
  children: ReactNode;
  columns: readonly string[];
  rows: { label: string; values: string[] }[];
  note?: string;
}) {
  return (
    <figure className="min-w-0 rounded-xl border border-[var(--line)] bg-[var(--panel)] p-4 sm:p-5" aria-labelledby={`${id}-title`}>
      <figcaption>
        <h3 id={`${id}-title`} className="text-lg font-semibold tracking-tight">{title}</h3>
        <p className="mt-1 text-sm leading-relaxed text-[var(--muted)]">{description}</p>
      </figcaption>
      {controls && <div className="mt-3">{controls}</div>}
      {legend && (
        <ul aria-label="Chart legend" className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--muted)]">
          {legend.map(({ key, color }) => (
            <li key={key} className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="size-2 rounded-sm" style={{ backgroundColor: color }} />{key}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-2 min-w-0">{children}</div>
      {note && <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">{note}</p>}
      <details className="mt-3 border-t border-[var(--line)] pt-2 text-xs">
        <summary className="cursor-pointer text-[var(--muted)]">Chart values</summary>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-left tabular-nums">
            <caption className="sr-only">{title}</caption>
            <thead>
              <tr className="text-[var(--muted)]">
                {columns.map((column) => <th key={column} scope="col" className="p-1 font-medium">{column}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map(({ label, values }) => (
                <tr key={label} className="border-t border-[var(--line)]">
                  <th scope="row" className="p-1 font-medium">{label}</th>
                  {values.map((value, index) => <td key={columns[index + 1]} className="whitespace-nowrap p-1">{value}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}

/** Pair US and India on one shared axis for comparable measurements. */
export function MarketBarChart({ id, title, description, rows, format = "score", controls }: {
  id: string;
  title: string;
  description: string;
  rows: MarketComparison[];
  format?: ValueFormat;
  controls?: ReactNode;
}) {
  const isDuration = format === "duration";
  const valueRows = rows.map((row) => ({
    label: row.label, values: MARKET_SERIES.map(({ key }) => formatValue(row[key], format)),
  }));
  return (
    <ChartFrame id={id} title={title} description={description} legend={MARKET_SERIES} controls={controls}
      columns={["Measure", "US", "India"]} rows={valueRows}>
      <ResponsiveContainer width="100%" height={202}>
        <BarChart data={rows} title={title} margin={{ top: 20, right: 8, left: 0, bottom: 0 }} barGap={6}>
          <CartesianGrid vertical={false} stroke="var(--line)" />
          <XAxis dataKey="label" tick={AXIS_STYLE} tickMargin={8} tickLine={false} stroke="var(--line)" />
          <YAxis width={isDuration ? 57 : 39} domain={isDuration ? [0, "auto"] : SCORE_DOMAIN}
            ticks={isDuration ? undefined : SCORE_TICKS} tick={AXIS_STYLE} tickLine={false} axisLine={false}
            tickFormatter={(value: number) => isDuration ? `${value} ms` : format === "percent" ? `${value * 100}%` : String(value)} />
          <Tooltip {...TOOLTIP_STYLE} formatter={(value) => formatValue(value, format)} />
          {MARKET_SERIES.map(({ key, color }) => (
            <Bar key={key} dataKey={key} fill={color} maxBarSize={46} radius={[4, 4, 0, 0]} isAnimationActive={false}>
              <LabelList position="top" fill={color} fontSize={10}
                formatter={(value) => isDuration && typeof value === "number" ? value.toFixed(0) : formatValue(value, format)} />
            </Bar>
          ))}
        </BarChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

/** Change which published metric appears for each sentiment class. */
export function SentimentScoreChart({ scores }: { scores: Record<SentimentMetric, MarketComparison[]> }) {
  const [metric, setMetric] = useState<SentimentMetric>("F1");
  return (
    <MarketBarChart id="sentiment-scores" title="Sentiment scores by class"
      description="Precision, recall, and F1 by sentiment class in the original benchmark."
      rows={scores[metric]} controls={(
        <div aria-label="Sentiment metric" role="group" className="flex flex-wrap gap-1.5">
          {SENTIMENT_METRICS.map((option) => (
            <button key={option} type="button" className="rounded-md border border-[var(--line)] px-3 py-1 text-xs text-[var(--muted)] aria-pressed:border-neutral-500 aria-pressed:bg-neutral-700 aria-pressed:text-white"
              aria-pressed={metric === option} onClick={() => setMetric(option)}>{option}</button>
          ))}
        </div>
      )} />
  );
}

/** Show the reference-label distribution in the full corpus. */
export function LabelCoverageChart({ counts }: { counts: SentimentCounts[] }) {
  return (
    <SentimentStack id="label-coverage" title="Reference-label coverage"
      description="Published passages by market and reference label, including passages awaiting a label."
      counts={counts} categoryColumn="Market" missingLabel="Unlabeled" />
  );
}

/** Let readers compare the model's predicted labels against each reference class. */
export function PredictionChart({ predictions }: { predictions: Record<Market, SentimentCounts[]> }) {
  const [market, setMarket] = useState<Market>("US");
  const largestClass = Math.max(1, ...Object.values(predictions).flat().map((counts) => (
    counts.Positive + counts.Neutral + counts.Negative + counts.Unclassified
  )));
  return (
    <SentimentStack id="prediction-breakdown" title="Predictions by reference label"
      description="Each row is a reference label. The colored segments count the model's predicted labels."
      counts={predictions[market]} categoryColumn="Reference label" missingLabel="Unclassified"
      countLimit={Math.ceil(largestClass / 10) * 10} controls={(
        <div aria-label="Prediction market" role="group" className="flex flex-wrap gap-1.5">
          {MARKET_SERIES.map(({ key }) => (
            <button key={key} type="button" className="rounded-md border border-[var(--line)] px-3 py-1 text-xs text-[var(--muted)] aria-pressed:border-neutral-500 aria-pressed:bg-neutral-700 aria-pressed:text-white"
              aria-pressed={market === key} onClick={() => setMarket(key)}>{key}</button>
          ))}
        </div>
      )} />
  );
}

/** Keep sentiment classes comparable on a zero-based count axis. */
function SentimentStack({ id, title, description, counts, categoryColumn, missingLabel, countLimit, controls }: {
  id: string;
  title: string;
  description: string;
  counts: SentimentCounts[];
  categoryColumn: string;
  missingLabel: string;
  countLimit?: number;
  controls?: ReactNode;
}) {
  const series = counts.some((row) => row.Unclassified > 0)
    ? [...SENTIMENT_SERIES, { key: "Unclassified", color: MISSING_COLOR } as const]
    : SENTIMENT_SERIES;
  const getSeriesLabel = (key: string) => key === "Unclassified" ? missingLabel : key;
  const legend = series.map(({ key, color }) => ({ key: getSeriesLabel(key), color }));

  return (
    <ChartFrame id={id} title={title} description={description} legend={legend} controls={controls}
      columns={[categoryColumn, ...legend.map(({ key }) => key)]}
      rows={counts.map((row) => ({ label: row.label, values: series.map(({ key }) => String(row[key])) }))}>
      <ResponsiveContainer width="100%" height={202}>
        <BarChart data={counts} title={title} layout="vertical" margin={{ top: 7, right: 14, left: 0, bottom: 0 }}>
          <CartesianGrid horizontal={false} stroke="var(--line)" />
          <XAxis type="number" domain={[0, countLimit ?? "auto"]} allowDecimals={false}
            tick={AXIS_STYLE} axisLine={false} tickLine={false} />
          <YAxis type="category" dataKey="label" width={65} tick={AXIS_STYLE} tickLine={false} axisLine={false} />
          <Tooltip {...TOOLTIP_STYLE} />
          {series.map(({ key, color }) => (
            <Bar key={key} dataKey={key} name={getSeriesLabel(key)} fill={color} stackId="passages" maxBarSize={34} isAnimationActive={false} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

/** Plot the observed difference and the documented disclosure resampling bounds. */
export function GapRangeChart() {
  const title = "Uncertainty in the market gap";
  return (
    <ChartFrame id="market-gap" title={title} description="US macro-F1 minus India macro-F1. Dots show the observed gaps."
      columns={["Study", "Observed", "Lower", "Upper"]}
      rows={GAP_ROWS.map(({ label, estimate, lower, upper }) => ({ label, values: [estimate, lower, upper].map((value) => formatGap(value, 3)) }))}
      note="Both ranges cross zero. The whiskers show the middle 95% of 5,000 disclosure-level resamples from the November 2026 sensitivity study.">
      <ResponsiveContainer width="100%" height={202}>
        <ScatterChart title={title} margin={{ top: 10, right: 21, left: 0, bottom: 0 }}>
          <CartesianGrid horizontal={false} stroke="var(--line)" />
          <XAxis type="number" dataKey="estimate" domain={[-0.4, 0.4]} ticks={[-0.4, -0.2, 0, 0.2, 0.4]}
            tick={AXIS_STYLE} tickFormatter={(value) => formatGap(value, 1)} tickLine={false} axisLine={false} />
          <YAxis type="category" dataKey="label" width={91} reversed tick={AXIS_STYLE} tickLine={false} axisLine={false} />
          <ReferenceLine x={0} stroke="var(--muted)" strokeDasharray="4 4" />
          <Tooltip isAnimationActive={false} cursor={false} content={({ active, payload }) => {
            const row = payload[0]?.payload as (typeof GAP_ROWS)[number] | undefined;
            if (!active || !row) return null;
            return <div className="rounded-lg border border-[var(--line)] bg-[var(--inset)] p-2 text-xs">
              <p className="mb-1 font-semibold">{row.label}</p>
              <p>Observed {formatGap(row.estimate, 3)}</p>
              <p>Range {formatGap(row.lower, 3)} to {formatGap(row.upper, 3)}</p>
            </div>;
          }} />
          <Scatter data={GAP_ROWS} fill="var(--accent)" isAnimationActive={false}>
            <ErrorBar dataKey="deviation" direction="x" width={5} stroke="var(--muted)" strokeWidth={2} isAnimationActive={false} />
          </Scatter>
        </ScatterChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

/** Show the observed recall points with proportional spacing for the retrieval cutoffs. */
export function RetrievalRecallChart({ rows }: { rows: RecallComparison[] }) {
  const title = "Retrieval recall at k";
  return (
    <ChartFrame id="retrieval-recall" title={title} description="Share of queries that found their source passage among the top k results."
      legend={MARKET_SERIES} columns={["Cutoff", "US", "India"]}
      rows={rows.map((row) => ({ label: row.label, values: MARKET_SERIES.map(({ key }) => formatValue(row[key], "percent")) }))}>
      <ResponsiveContainer width="100%" height={202}>
        <LineChart data={rows} title={title} margin={{ top: 10, right: 26, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--line)" />
          <XAxis type="number" dataKey="rank" domain={[1, 10]} ticks={RETRIEVAL_TICKS}
            tick={AXIS_STYLE} tickFormatter={(rank: number) => `Top ${rank}`} tickLine={false} stroke="var(--line)" />
          <YAxis width={43} domain={SCORE_DOMAIN} ticks={SCORE_TICKS} tick={AXIS_STYLE}
            tickFormatter={(value: number) => `${value * 100}%`} tickLine={false} axisLine={false} />
          <Tooltip {...TOOLTIP_STYLE} cursor={{ stroke: "var(--muted)", strokeDasharray: "3 3" }}
            labelFormatter={(rank) => `Recall at ${rank}`} formatter={(value) => formatValue(value, "percent")} />
          {MARKET_SERIES.map(({ key, color }) => (
            <Line key={key} type="linear" dataKey={key} stroke={color} strokeWidth={2}
              strokeDasharray={key === "India" ? "6 4" : undefined} dot={{ r: 3, fill: color }} isAnimationActive={false} />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}
