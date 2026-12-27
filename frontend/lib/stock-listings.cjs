/** Map disclosure tickers to the verified listings used in the stock chart. */
const { getCanonicalTicker } = require("./company-tickers.cjs");

const STOCK_EXCHANGES = [
  { market: "US", exchange: "NASDAQ", currency: "USD", tickers: new Set("AAPL ABNB GOOGL MSFT NVDA WMT".split(" ")) },
  { market: "US", exchange: "NYSE", currency: "USD", tickers: new Set("CAT F IBM JPM KO PFE PG V VZ XOM".split(" ")) },
  { market: "India", exchange: "BSE", currency: "INR", tickers: new Set("BAJFINANCE BHARTIARTL DIXON HDFCBANK HINDUNILVR ICICIBANK INFY LT MARUTI ONGC RELIANCE SUNPHARMA TCS VBL WIPRO".split(" ")) },
];

// The corpus's Tata Motors disclosure discusses the two companies created by the demerger.
const TATA_MOTORS_LISTINGS = [
  { symbol: "BSE:TMCV", currency: "INR", label: "Commercial vehicles" },
  { symbol: "BSE:TMPV", currency: "INR", label: "Passenger vehicles and JLR" },
];

/** Resolve only known listings in the disclosure's own market. */
function getStockListings(ticker, market) {
  const canonicalTicker = getCanonicalTicker(ticker);
  if (market === "India" && canonicalTicker === "TATAMOTORS") return TATA_MOTORS_LISTINGS;

  const listingExchange = STOCK_EXCHANGES.find(({ market: exchangeMarket, tickers }) => (
    market === exchangeMarket && tickers.has(canonicalTicker)
  ));
  if (!listingExchange) return [];

  const { exchange, currency } = listingExchange;
  return [{ symbol: `${exchange}:${canonicalTicker}`, currency, label: canonicalTicker }];
}

module.exports = { getStockListings };
