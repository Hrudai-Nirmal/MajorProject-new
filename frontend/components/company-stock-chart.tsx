"use client";

/** Embed the latest week of exchange data beside a company's disclosure information. */
import { ExternalLink } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { getStockListings } from "@/lib/stock-listings.cjs";

const WIDGET_SCRIPT = "https://s3.tradingview.com/external-embedding/embed-widget-symbol-overview.js";
const CHART_HEIGHT = 232;
const LOAD_TIMEOUT_MS = 12_000;

type StockListing = ReturnType<typeof getStockListings>[number];
type ChartStatus = "loading" | "embedded" | "unavailable";

/** Mount only the selected symbol, using daily prices for both exchanges' trading weeks. */
function StockChartEmbed({ symbol }: { symbol: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<ChartStatus>("loading");

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const widget = document.createElement("div");
    widget.className = "tradingview-widget-container__widget";
    const script = document.createElement("script");
    script.src = WIDGET_SCRIPT;
    script.async = true;
    script.textContent = JSON.stringify({
      symbols: [[`${symbol}|1D`]],
      dateRanges: ["1w|1D"],
      width: "100%",
      height: CHART_HEIGHT,
      locale: "en",
      colorTheme: "dark",
      chartType: "area",
      scalePosition: "right",
      showVolume: false,
      hideDateRanges: true,
    });

    const timeout = window.setTimeout(() => setStatus("unavailable"), LOAD_TIMEOUT_MS);
    script.onload = () => {
      window.clearTimeout(timeout);
      const frame = container.querySelector("iframe");
      if (frame) {
        frame.title = `${symbol} one-week stock price chart`;
        setStatus("embedded");
      } else {
        setStatus("unavailable");
      }
    };
    script.onerror = () => {
      window.clearTimeout(timeout);
      setStatus("unavailable");
    };
    container.replaceChildren(widget, script);

    return () => {
      window.clearTimeout(timeout);
      script.onload = null;
      script.onerror = null;
      container.replaceChildren();
    };
  }, [symbol]);

  return (
    <div className="relative overflow-hidden rounded-lg bg-[var(--inset)]" style={{ minHeight: CHART_HEIGHT }}>
      <div ref={containerRef} className="tradingview-widget-container w-full" />
      {status !== "embedded" && (
        <p role="status" className="pointer-events-none absolute inset-0 grid place-items-center p-4 text-center text-sm text-[var(--muted)]">
          {status === "loading" ? "Loading stock chart…" : "The stock chart is unavailable. Use the TradingView link below."}
        </p>
      )}
    </div>
  );
}

/** Give disclosures that cover multiple listings an explicit listing selector. */
function ListedStockChart({ company, listings }: { company: string; listings: [StockListing, ...StockListing[]] }) {
  const [listing, setListing] = useState(listings[0]);
  const { symbol, currency } = listing;
  const quoteUrl = `https://www.tradingview.com/symbols/${symbol.replace(":", "-")}/`;

  return (
    <figure aria-label={`${company} one-week stock price`} className="min-w-0 rounded-xl border border-[var(--line)] bg-[var(--panel)] p-3 sm:p-4">
      <figcaption className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className="text-sm font-semibold">Stock price · Past week</p>
        <p className="font-mono text-xs text-[var(--muted)]">{symbol} · {currency}</p>
      </figcaption>
      {listings.length > 1 && (
        <div aria-label="Stock listing" role="group" className="mb-3 flex flex-wrap gap-2">
          {listings.map((option) => (
            <button key={option.symbol} type="button" aria-pressed={symbol === option.symbol} onClick={() => setListing(option)}
              className="rounded-md border border-[var(--line)] px-3 py-1.5 text-xs text-[var(--muted)] aria-pressed:border-neutral-500 aria-pressed:bg-neutral-700 aria-pressed:text-white">
              {option.label}
            </button>
          ))}
        </div>
      )}
      <StockChartEmbed key={symbol} symbol={symbol} />
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-[var(--muted)]">
        <span>{currency === "INR" ? "BSE end-of-day prices" : "Exchange delays may apply"}</span>
        <a href={quoteUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline underline-offset-2">
          View on TradingView <ExternalLink aria-hidden="true" className="size-3" />
        </a>
      </div>
    </figure>
  );
}

/** Resolve a company's own listing before rendering its price chart. */
export function CompanyStockChart({ company, ticker, market }: { company: string; ticker: string; market: string }) {
  const [firstListing, ...otherListings] = getStockListings(ticker, market);
  if (!firstListing) {
    return <p className="rounded-xl border border-[var(--line)] p-4 text-sm text-[var(--muted)]">Stock listing unavailable for {company}.</p>;
  }

  return <ListedStockChart key={firstListing.symbol} company={company} listings={[firstListing, ...otherListings]} />;
}
