/** Present the saved sentiment benchmarks alongside links to the underlying evidence. */
import { Info, Target } from "lucide-react";
import Link from "next/link";
import { MvpInsightBanner } from "@/components/MvpInsightBanner";
import type { MarketMetrics } from "@/lib/api";
import metrics from "@/research-data/metrics.json";
import { getBenchmarkChartData } from "./benchmark-chart-data";
import {
  GapRangeChart, LabelCoverageChart, MarketBarChart, PredictionChart, RetrievalRecallChart, SentimentScoreChart,
} from "./benchmark-charts";

/** Keep exact sentiment scores and reference-label counts available for audit. */
function MarketCard({ label, metrics, accent }: {
  label: string;
  metrics: MarketMetrics;
  accent: string;
}) {
  return (
    <section className="min-w-0 rounded-xl border border-[var(--line)] bg-[var(--panel)] p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 className="flex items-center gap-2 font-semibold">
          <span className={`size-2 rounded-full ${accent}`} aria-hidden="true" />{label}
        </h3>
        <span className="text-xs text-[var(--muted)]">n={metrics.n} · accuracy {(metrics.accuracy * 100).toFixed(1)}%</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs tabular-nums">
          <caption className="sr-only">{label} sentiment metrics by class</caption>
          <thead className="border-b border-[var(--line)] text-[var(--muted)]">
            <tr>
              <th scope="col" className="pb-2 pr-2 font-medium">Class</th>
              <th scope="col" className="pb-2 pr-2 font-medium">Precision</th>
              <th scope="col" className="pb-2 pr-2 font-medium">Recall</th>
              <th scope="col" className="pb-2 pr-2 font-medium">F1</th>
              <th scope="col" className="pb-2 font-medium">Support</th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(metrics.per_class).map(([label, scores]) => (
              <tr key={label} className="border-b border-[var(--line)] last:border-0">
                <th scope="row" className="py-2 pr-2 font-medium capitalize">{label}</th>
                <td className="py-2 pr-2">{scores.precision.toFixed(2)}</td>
                <td className="py-2 pr-2">{scores.recall.toFixed(2)}</td>
                <td className="py-2 pr-2">{scores.f1.toFixed(2)}</td>
                <td className="py-2">{scores.support}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 border-t border-[var(--line)] pt-3 text-sm">
        <Link className="desk-link" href={`/research/disagreements?market=${label}`}>
          Macro-F1 {metrics.macro_f1.toFixed(3)} · Inspect disagreements →
        </Link>
      </p>
    </section>
  );
}

/** Render the benchmark from the published metrics and matched passage IDs. */
export default function BenchmarkPage() {
  const benchmark = getBenchmarkChartData();
  const { matchedMetrics, retrievalQueries } = benchmark;

  return (
    <div>
      <header className="mb-6">
        <div className="flex items-center gap-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-[var(--line)] bg-[var(--panel)]">
            <Target aria-hidden="true" className="size-4" strokeWidth={2.25} />
          </span>
          <h1 className="text-2xl font-semibold tracking-tight">Benchmark: US vs India</h1>
        </div>
        <p className="mt-2 max-w-2xl text-sm text-[var(--muted)]">
          {metrics.labeled_rows} of {metrics.total_benchmark_rows} passages have AI-generated reference labels for sentiment.
        </p>
        <nav aria-label="Benchmark sections" className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
          <a className="desk-link" href="#market-results">Market results</a>
          <a className="desk-link" href="#sentiment-results">Sentiment</a>
          <a className="desk-link" href="#retrieval-results">Retrieval</a>
        </nav>
      </header>

      <section className="mb-6" aria-labelledby="market-results">
        <h2 id="market-results" className="mb-3 text-xl font-semibold tracking-tight">Market results</h2>
        <div className="grid gap-4 lg:grid-cols-2">
          <MarketBarChart id="market-macro-f1" title="Macro-F1 by study" rows={benchmark.macroF1}
            description={`The original benchmark used ${metrics.US.n} US and ${metrics.India.n} India passages. The matched Qwen pilot used ${matchedMetrics.US.count} US and ${matchedMetrics.India.count} India passages.`} />
          <GapRangeChart />
        </div>
      </section>

      <MvpInsightBanner />

      <section className="mb-8" aria-labelledby="sentiment-results">
        <h2 id="sentiment-results" className="mb-3 text-xl font-semibold tracking-tight">Sentiment</h2>
        <div className="grid gap-4 lg:grid-cols-2">
          <SentimentScoreChart scores={benchmark.classScores} />
          <LabelCoverageChart counts={benchmark.referenceLabels} />
          <PredictionChart predictions={benchmark.predictions} />
          <MarketBarChart id="reference-agreement" title="Agreement with reference labels"
            description="Share of passages where the model prediction matched the AI-generated reference label."
            rows={benchmark.agreement} format="percent" />
        </div>
        <h3 className="mb-3 mt-6 text-lg font-semibold">Detailed sentiment metrics</h3>
        <div className="grid gap-4 md:grid-cols-2">
          <MarketCard label="US" metrics={metrics.US} accent="bg-indigo-500" />
          <MarketCard label="India" metrics={metrics.India} accent="bg-amber-500" />
        </div>
      </section>

      <section className="mb-6" aria-labelledby="retrieval-results">
        <h2 id="retrieval-results" className="text-xl font-semibold tracking-tight">Retrieval benchmark</h2>
        <p className="mb-4 mt-1 max-w-3xl text-sm leading-relaxed text-[var(--muted)]">
          The evaluation used generated passage summaries to query for their source passages. The saved run includes{" "}
          {retrievalQueries.US} US and {retrievalQueries.India} India queries.
        </p>
        <div className="grid gap-4 xl:grid-cols-3">
          <RetrievalRecallChart rows={benchmark.recall} />
          <MarketBarChart id="reciprocal-rank" title="Mean reciprocal rank" rows={benchmark.reciprocalRank}
            description="Average inverse rank of the source passage. A score of 1 means every source came first." />
          <MarketBarChart id="retrieval-latency" title="Retrieval latency" rows={benchmark.latency} format="duration"
            description="Time to embed the query and retrieve the matching passages in the saved evaluation." />
        </div>
      </section>

      <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-[var(--line)] bg-[var(--inset)] p-4">
        <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-[var(--muted)]" />
        <p className="text-xs leading-relaxed text-[var(--muted)]">
          The benchmark compares predictions with reference labels adjudicated by Gemini and GPT OSS 120B via Groq.
          Those labels provide a provisional reference for the course pilot.
        </p>
      </div>
    </div>
  );
}
