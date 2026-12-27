/** Shape the published snapshots on the server so charts receive only aggregate rows. */
import corpus from "@/research-data/corpus.json";
import metrics from "@/research-data/metrics.json";
import retrieval from "@/research-data/retrieval-metrics.json";
import expandedSample from "@/research-data/expanded-same-model.json";
import { getMatchedMetrics } from "@/lib/benchmark-sensitivity.cjs";

const MARKETS = ["US", "India"] as const;
const SENTIMENT_CLASSES = ["Positive", "Neutral", "Negative"] as const;
const RETRIEVAL_CUTOFFS = [1, 3, 5, 10] as const;

export type Market = (typeof MARKETS)[number];
export type MarketComparison = { label: string; US: number | null; India: number | null };
export type RecallComparison = MarketComparison & { rank: number };
export type SentimentMetric = "F1" | "Precision" | "Recall";
export type SentimentCounts = { label: string; Positive: number; Neutral: number; Negative: number; Unclassified: number };

/** Map stored labels to display labels while preserving an explicit missing prediction. */
function getSentimentClass(label: string | null) {
  const sentimentClass = SENTIMENT_CLASSES.find((candidate) => candidate.toLowerCase() === label);
  if (!sentimentClass && label !== null) throw new Error(`Unexpected sentiment label: ${label}`);
  return sentimentClass ?? "Unclassified";
}

/** Count each passage once using its published document's market. */
function getSentimentBreakdowns() {
  const marketByDocument = new Map(corpus.documents.map((document) => [document.id, document.market]));
  const referenceLabels: SentimentCounts[] = MARKETS.map((market) => ({
    label: market, Positive: 0, Neutral: 0, Negative: 0, Unclassified: 0,
  }));
  const predictions = {
    US: SENTIMENT_CLASSES.map((label) => ({ label, Positive: 0, Neutral: 0, Negative: 0, Unclassified: 0 })),
    India: SENTIMENT_CLASSES.map((label) => ({ label, Positive: 0, Neutral: 0, Negative: 0, Unclassified: 0 })),
  };

  for (const passage of corpus.passages) {
    const market = MARKETS.find((candidate) => candidate === marketByDocument.get(passage.document_id));
    if (!market) throw new Error(`Missing benchmark market for disclosure ${passage.document_id}`);
    const referenceClass = getSentimentClass(passage.gold);
    referenceLabels[MARKETS.indexOf(market)][referenceClass] += 1;
    if (referenceClass !== "Unclassified") {
      const referenceIndex = SENTIMENT_CLASSES.indexOf(referenceClass);
      predictions[market][referenceIndex][getSentimentClass(passage.label)] += 1;
    }
  }
  return { referenceLabels, predictions };
}

const matchedMetrics = getMatchedMetrics(expandedSample.rows, expandedSample.matched_chunk_ids);
const matchedUs = matchedMetrics.US;
const matchedIndia = matchedMetrics.India;

/** Divide only when a matched sample contains observations. */
function getAgreementRate({ agreements, count }: { agreements: number; count: number }) {
  return count > 0 ? agreements / count : null;
}

const SENTIMENT_SCORE_KEYS = {
  F1: "f1",
  Precision: "precision",
  Recall: "recall",
} as const;

/** Assemble the chart inputs without recomputing the original benchmark or retrieval run. */
export function getBenchmarkChartData() {
  const { referenceLabels, predictions } = getSentimentBreakdowns();
  const classScores = {
    F1: getClassScores("F1"),
    Precision: getClassScores("Precision"),
    Recall: getClassScores("Recall"),
  };
  return {
    classScores,
    referenceLabels,
    predictions,
    macroF1: [
      { label: "Original", US: metrics.US.macro_f1, India: metrics.India.macro_f1 },
      { label: "Matched Qwen", US: matchedUs.count ? matchedUs.macroF1 : null, India: matchedIndia.count ? matchedIndia.macroF1 : null },
    ],
    agreement: [
      { label: "Original", US: metrics.US.accuracy, India: metrics.India.accuracy },
      { label: "Matched Qwen", US: getAgreementRate(matchedUs), India: getAgreementRate(matchedIndia) },
    ],
    recall: RETRIEVAL_CUTOFFS.map((rank) => ({
      label: `Recall@${rank}`, rank, US: retrieval.US[`recall@${rank}`], India: retrieval.India[`recall@${rank}`],
    })),
    reciprocalRank: [{ label: "MRR", US: retrieval.US.mrr, India: retrieval.India.mrr }],
    latency: [
      { label: "Mean", US: retrieval.US.latency_ms_mean, India: retrieval.India.latency_ms_mean },
      { label: "95th percentile", US: retrieval.US.latency_ms_p95, India: retrieval.India.latency_ms_p95 },
    ],
    matchedMetrics,
    retrievalQueries: { US: retrieval.US.n, India: retrieval.India.n },
  };
}

/** Select one published per-class metric for the market comparison. */
function getClassScores(metric: SentimentMetric): MarketComparison[] {
  const metricKey = SENTIMENT_SCORE_KEYS[metric];
  return SENTIMENT_CLASSES.map((label) => {
    const sentimentKey = label.toLowerCase() as Lowercase<typeof label>;
    return {
      label,
      US: metrics.US.per_class[sentimentKey][metricKey],
      India: metrics.India.per_class[sentimentKey][metricKey],
    };
  });
}
