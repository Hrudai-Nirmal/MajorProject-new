/** Preserve company identity when older disclosure records use a different ticker. */
const TICKER_ALIASES = new Map([
  ["HDFC", "HDFCBANK"],
  ["RIL", "RELIANCE"],
  ["SUN", "SUNPHARMA"],
]);

/** Normalize a disclosure ticker before looking up an asset or listing. */
function getCanonicalTicker(ticker) {
  const normalizedTicker = typeof ticker === "string" ? ticker.trim().toUpperCase() : "";
  return TICKER_ALIASES.get(normalizedTicker) ?? normalizedTicker;
}

module.exports = { getCanonicalTicker };
