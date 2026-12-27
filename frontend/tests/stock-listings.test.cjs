/** Catch additions to the disclosure corpus that have no verified market listing. */
const assert = require("node:assert/strict");
const test = require("node:test");
const { getStockListings } = require("../lib/stock-listings.cjs");
const { documents } = require("../research-data/catalog.json");
const corpus = require("../research-data/corpus.json");

test("covers each company across the browse and research snapshots", () => {
  for (const { company, ticker, market } of [...documents, ...corpus.documents]) {
    const listings = getStockListings(ticker, market);
    assert.ok(listings.length, `Missing listing for ${company} (${market}:${ticker})`);
    for (const { symbol, currency } of listings) {
      assert.match(symbol, market === "US" ? /^(NASDAQ|NYSE):[A-Z]+$/ : /^BSE:[A-Z]+$/);
      assert.equal(currency, market === "US" ? "USD" : "INR");
    }
  }
});

test("resolves historical aliases, Walmart's listing, and both Tata Motors businesses", () => {
  for (const [alias, symbol] of [["hdfc", "BSE:HDFCBANK"], [" RIL ", "BSE:RELIANCE"], ["Sun", "BSE:SUNPHARMA"]]) {
    assert.equal(getStockListings(alias, "India")[0].symbol, symbol);
  }
  assert.equal(getStockListings("WMT", "US")[0].symbol, "NASDAQ:WMT");
  assert.deepEqual(getStockListings("TATAMOTORS", "India").map(({ symbol }) => symbol), ["BSE:TMCV", "BSE:TMPV"]);
  assert.deepEqual(getStockListings("INFY", "US"), []);
  assert.deepEqual(getStockListings(null, "India"), []);
});
