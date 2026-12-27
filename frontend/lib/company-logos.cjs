/** Local PNGs from images.financialmodelingprep.com/symbol/{symbol}.png (Indian listings use .NS). */
const {getCanonicalTicker} = require("./company-tickers.cjs");
const logoTickers = "AAPL ABNB BAJFINANCE BHARTIARTL CAT DIXON F GOOGL HDFCBANK HINDUNILVR IBM ICICIBANK INFY JPM KO LT MARUTI MSFT NVDA ONGC PFE PG RELIANCE SUNPHARMA TATAMOTORS TCS V VBL VZ WIPRO WMT XOM".split(" ");
/** Resolve historical dataset aliases before selecting a bundled logo. */
function getLogoPath(ticker) {
  const canonical = getCanonicalTicker(ticker);
  return logoTickers.includes(canonical) ? "/logos/"+canonical+".png" : null;
}
module.exports = {getLogoPath,logoTickers};
