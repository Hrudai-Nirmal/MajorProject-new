# Cross-Market LLM Disclosure Analysis
## Project study report | Repository snapshot: main 71731b3 | 23 November 2026 (IST)

**Purpose.** This report explains the implemented website, data pipeline, research method, results, limitations, and next experiments. It is a study guide to the project as it exists at the repository snapshot above. The older README and pilot report describe earlier corpus sizes; the current counts below come from the committed research export and benchmark files.

## Executive summary

The project asks whether an LLM-based pipeline analyzes Indian corporate disclosures as reliably as US disclosures. It collects short earnings and concall texts, divides them into passages, creates Gemini embeddings, extracts sentiment, risks, topics, and disclosed financial figures, then serves a searchable website and retrieval-grounded chat.

The current corpus has **32 companies, 16 per market**, represented by **46 disclosures and 172 passages**. All 172 passages have model sentiment classifications. Only **128 passages, 64 per market**, have the existing AI-generated reference labels used for the published benchmark. The original benchmark reports **macro-F1 0.717 for the US and 0.653 for India**, a US-minus-India gap of **0.063**. A more controlled same-model comparison of 28 matched passages per market reports **0.642 versus 0.595**, a gap of **0.047**. Its disclosure-level resampling range, **-0.161 to +0.306**, crosses zero. The evidence supports an observed pilot difference, not a proven market effect or a causal explanation.

The site is a useful inspection tool: a reader can browse companies, compare markets, inspect source passages and financial snapshots, explore risk and topic labels, search a published research index, and ask a chat question with retrieved sources. The research benchmark and the site's full corpus have different populations; the report keeps them separate throughout.

## 1. Research question and scope

**Question.** Does a common disclosure-analysis workflow classify sentiment equally well on US and India company text, when comparable disclosures and the same model are used?

The original pilot began with 13 sector-matched pairs. Subsequent additions and source variants created the current 16-company-per-market collection. The three newest companies in each market expand coverage but are not all sector-matched pairs. The texts span different fiscal periods and source fidelity levels. This is an exploratory benchmark of the collected passages, not a random sample of either country's public-company universe.

The main outcome is **three-class sentiment macro-F1** against the project's reference labels. Risk flags and topics are useful descriptive outputs, but no comparable independent risk/topic accuracy benchmark is published. Financial snapshots report figures explicitly stated in the collected excerpts; they are not a complete standardized financial panel.

## 2. System architecture

| Layer | Current implementation | Role |
| --- | --- | --- |
| Source collection | Text files under data/raw/us and data/raw/india | Keep company, market, period, source URL, and source fidelity beside each excerpt. |
| Processing | scripts/chunk_documents.py | Clean paragraphs and form passages around 180 words with 30-word overlap. |
| Vector storage | Gemini gemini-embedding-001; Supabase Postgres + pgvector | Embed passages at 768 dimensions and store documents, chunks, and model outputs. |
| Analysis | Groq-hosted models and local Ollama Qwen 3.5 9B | Extract sentiment, risk flags, topics, summaries, and available financial fields. |
| Live API | FastAPI on Render | Serve documents, metrics, risk/topic indexes, financials, and grounded chat. |
| Website | Next.js on Vercel | Browse, compare, search evidence, view benchmark, build a brief, and chat. |
| Published research data | frontend/research-data JSON export | Feed fast Library, Compare, and research views without a live model call. |

**End-to-end path.** (1) Collect and label a source excerpt. (2) Parse its header and chunk its text. (3) Upsert documents and new or changed chunk embeddings. (4) Store chunk-level extraction results and document-level financial snapshots. (5) Compute dictionary scores and reference-label benchmark metrics. (6) Export a static corpus, card catalog, metrics file, and a 48-dimensional TF-IDF/SVD research index. (7) Serve static research views from the export and live document/chat requests through FastAPI.

The Supabase schema has documents, chunks, extraction_results, benchmark_labels, and financial_snapshots tables. An SQL function, match_chunks, ranks chunk embeddings by cosine distance. The project intentionally uses an exact scan at this corpus size. An earlier IVF index returned no rows for some valid queries because it was over-partitioned for the tiny table; the index was removed.

**Two retrieval paths matter.** Live chat embeds the question with Gemini, queries match_chunks in Supabase, and sends retrieved passages to a free OpenRouter chat model. The three configured free models are tried in order on selected provider errors; this does not overcome an account-wide free quota. Research pages instead use the exported TF-IDF/SVD index and quote sentences from matching passages. They do not call the live chat model. A fiscal-quarter filter in live retrieval prevents a question naming a quarter from silently using a different quarter among the retrieved candidates.

## 3. Current dataset

| Market | Companies | Disclosures | Passages | Summary excerpts | Fuller transcript variants | Official release excerpts |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| US | 16 | 20 | 91 | 13 | 0 | 7 |
| India | 16 | 26 | 81 | 17 | 6 | 3 |
| Total | 32 | 46 | 172 | 30 | 6 | 10 |

The company count groups multiple disclosures and historical ticker aliases into one company. India has 26 disclosure records partly because six fuller-source variants coexist with earlier summary records. The latest six official-release additions are IBM, Airbnb, and Alphabet (US), and Wipro, ICICI Bank, and Maruti Suzuki (India). Their 24 passages are included in search and model analysis.

| Coverage item | Current count | Interpretation |
| --- | ---: | --- |
| Passage sentiment classifications | 172 / 172 | The published corpus includes a model label for every passage. |
| AI reference sentiment labels | 128 / 172 | The 44 remaining passages are outside the published F1 benchmark. |
| Financial snapshot rows | 38 / 46 | A row can contain null fields when an excerpt omits a figure. |
| Snapshot rows with revenue | 28 / 46 disclosures | Revenue availability is not the same as complete ratio coverage. |

Across all passages, the model labels are 67 positive, 21 neutral, and 3 negative in the US, and 36 positive, 44 neutral, and 1 negative in India. These are **descriptive output counts**, not evidence that one market's disclosures are inherently more positive. Source mix, period, model, and writing style differ. Model provenance in the published corpus is 82 Llama 3.3 70B passages, 46 GPT OSS 120B passages, and 44 local Qwen 3.5 9B passages. The newer local-model passages are outside the published reference-label benchmark.

## 4. Methods and definitions

### 4.1 Sentiment extraction

Each chunk receives a positive, neutral, or negative label, a score, risk flags, topic tags, and a short summary. The stored model_used field records the model that produced the row. The Loughran-McDonald financial dictionary provides a separate lexical score: **(positive-word count - negative-word count) / total word count**. It is a labeling aid, not the reference sentiment label.

The benchmark compares the stored extraction label with the existing reference label for each of 128 labeled passages. Those reference labels were generated by models during the course pilot; they were not adjudicated by independent human reviewers. The word **gold** in database and script names is historical terminology and must not be read as a human gold standard.

For each sentiment class: **precision = TP / (TP + FP)**; **recall = TP / (TP + FN)**; and **F1 = 2 x precision x recall / (precision + recall)**. Macro-F1 is the simple average of the positive, neutral, and negative F1 values. The reported gap is **macro-F1(US) - macro-F1(India)**. Macro averaging gives the rare negative class equal weight in the final score, even though it has few examples.

### 4.2 Retrieval and financial extraction

Live retrieval embeds the user's question and selects passages using cosine similarity. The published retrieval test uses each passage as a query to find itself or a relevant counterpart: this is a **self-retrieval proxy**. Recall@k asks whether the target appears in the first k results; mean reciprocal rank rewards higher first-hit positions. It is not a test against human-written questions and relevance judgments.

Financial extraction reads a full collected disclosure, assembled from its chunks. Its prompt asks for only explicitly stated numbers and requires magnitude units, such as billion, million, or crore. Missing ratios remain null. A snapshot with null revenue or margins often reflects the excerpt's limited coverage, so it should not be compared as if it were a complete filing.

## 5. Findings and interpretation

### 5.1 Original 128-passage benchmark

| Market | Labeled passages | Macro-F1 | Accuracy | Positive F1 | Neutral F1 | Negative F1 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| US | 64 | 0.717 | 0.844 | 0.935 | 0.615 | 0.600 |
| India | 64 | 0.653 | 0.766 | 0.778 | 0.783 | 0.400 |

The observed gap is **+0.063** in favor of the US. The negative class is especially uncertain: there are only 7 US and 4 India negative reference examples. The two market groups also have different source and model mixes. All 64 US benchmark passages are summary excerpts; India includes 34 summary and 30 fuller-transcript passages. Extraction models differ by market too. This original comparison establishes the pilot observation, not its cause.

A disclosure-level bootstrap sampled documents within each market 5,000 times and recomputed the gap. Its 2.5th to 97.5th percentile range was **-0.194 to +0.357**. This wide range crosses zero; it is an exploratory resampling range rather than a population confidence interval.

### 5.2 Comparable same-model sensitivity check

The later test applied Groq Qwen 3.8 27B to both markets' summary excerpts, then matched a fixed sample of **28 US and 28 India passages** by existing reference-label counts: 16 positive, 10 neutral, and 2 negative on each side. The sample spans 12 US and 13 India disclosures. Median passage lengths were 129 and 126 words. It was drawn from 44 completed US and 34 completed India Qwen predictions; a provider rate limit ended the expansion before a larger balanced run.

| Market | Matched passages | Qwen macro-F1 against existing AI labels | Agreements |
| --- | ---: | ---: | ---: |
| US | 28 | 0.642 | 21 / 28 |
| India | 28 | 0.595 | 20 / 28 |

The point gap is **+0.047**. Across 5,000 disclosure-level resamples, the 2.5th to 97.5th percentile range is **-0.161 to +0.306**. A smaller fixed matched subset of 23 per market also had a positive point gap (+0.065), with a range that crossed zero. The sign persists in these chosen samples, but the uncertainty and AI reference labels prevent a firm claim that market alone causes the difference. Disclosure type is still not fully matched, and the completed US set partly reflects the interruption order.

A separate independent relabeling of 46 matched passages agreed with the earlier AI labels on only **27 / 46**. Changing the reference model materially changed the apparent gap. This makes label provenance a major research limitation, not a small footnote. The project currently has no human reviewer; the model labels are provisional ground truth for the pilot only.

### 5.3 Retrieval result

| Market | Proxy queries | Recall@1 | Recall@5 | MRR | Mean latency |
| --- | ---: | ---: | ---: | ---: | ---: |
| US | 64 | 0.906 | 0.984 | 0.947 | 663 ms |
| India | 64 | 0.734 | 0.969 | 0.827 | 655 ms |

These results show the stored vector search can usually retrieve the source passage among the first five in this self-retrieval exercise. India has a lower first-rank hit rate and MRR. Fuller variants may create overlapping passages for the same companies, but the proxy alone does not identify a causal reason. This retrieval test covers the earlier 128-passage set, not a fresh 172-passage human-query evaluation.

### 5.4 Current research conclusion

The project has built and measured a working cross-market disclosure-analysis pilot. The original benchmark shows a small US advantage, and matched same-model checks retain a positive point estimate. **The direction and size are not stable enough to call a general market effect.** Source fidelity, disclosure type, model mix, and AI reference-label disagreement are intertwined. The evidence does not justify naming benchmark composition or any one market characteristic as the proven leading cause.

## 6. Website and user workflow

**Library.** A centered alphabetical company list expands into full-width left and right halves after selection. Search suggestions sit above the list. The right half shows the selected company's current snapshot and links to each collected disclosure. Multiple records for a company are grouped.

**Compare.** US and India occupy separate halves. Each half has a search box with a temporary results dropdown, then the selected company's sentiment and financial details. Selecting a result closes the dropdown. A link opens the paired research question tool.

**Document detail.** A user can inspect the source metadata, sentiment/risk/topic extractions, passages behind them, and any available financial fields. Source fidelity is visible so an official release excerpt is not mistaken for a full transcript.

**Research desk.** The published corpus supports evidence search, two-company questions, historical period comparisons, disagreement inspection, coverage views, and brief saving. Its static index keeps most research interactions responsive without a backend model call. **Chat** follows the live Gemini/Supabase retrieval path and asks an OpenRouter model to answer only from the retrieved passages; it returns source chunks for inspection.

**Freshness.** New raw text is not automatically crawled. A maintainer runs the ingestion and analysis scripts, then regenerates and commits the research export for Library, Compare, and research views. Live document and chat routes read Supabase. The backend health workflow pings Render regularly, but a health response does not prove every database query is healthy.

## 7. Strengths, limits, and next experiments

**Strengths.** The system preserves passage-level evidence, source fidelity, fiscal period, model provenance, and missing financial values. It keeps expensive embedding work idempotent, uses exact search at this small scale, and separates a fast published research index from live grounded chat. The same-model sensitivity test improves on a simple raw US/India comparison.

**Limits that change interpretation.** The 128 reference labels are AI-generated; the 44 newest passages have no reference labels. Negative sentiment has only 7 and 4 examples in the original market groups, and 2 per market in the matched set. Documents, periods, source completeness, and model assignments differ. The retrieval test is a self-retrieval proxy. Financial fields are sparse and may describe different accounting bases or sectors. Free chat model availability and manually refreshed published data affect the website's operation.

**Recommended next study.** First, create a balanced sample of comparable official releases or equivalent transcript excerpts by sector and period. Apply one fixed extraction model and one fixed prompt to all passages. Build a small adjudicated reference set with at least two independent reviewers when possible; until then, report model-to-model agreement separately from accuracy. Predefine document-level sampling and bootstrap methods, expand the negative class, and evaluate retrieval with user questions and judged relevant passages. Recompute the benchmark on the expanded set; do not merge new model labels into the old F1 without stating the change in population and reference method.

## 8. How to reproduce and study the implementation

| Step | File or command | What to inspect |
| --- | --- | --- |
| Inspect raw data | data/raw/us, data/raw/india | Header fields, source URL, period, and source fidelity. |
| Rebuild passages | python scripts/chunk_documents.py | 180-word target, 30-word overlap, chunks.jsonl. |
| Load database | python scripts/embed_and_store.py | Idempotent document/chunk upsert, Gemini embeddings. |
| Extract labels | python scripts/run_extraction.py or --local | Sentiment, risks, topics, summary, model_used. |
| Score dictionary | python scripts/compute_lm_scores.py | LM score only; requires the separate LM dictionary CSV. |
| Evaluate | python scripts/evaluate.py | Per-class F1 and market macro-F1 in benchmark/metrics.json. |
| Publish research view | python scripts/export_research.py | corpus, catalog, metrics, and SVD index JSON. |
| Study API | backend/app/routers and backend/app/services | Retrieval, chat fallback, document endpoints. |
| Study UI | frontend/app and frontend/components | Library, Compare, details, research, chat, benchmark. |

The complete pipeline requires configured credentials and an initialized Supabase schema. Do not put API keys in the repository or the report. The published JSON and benchmark artifacts are sufficient to reproduce this report's descriptive counts and quoted benchmark values without making any model calls. The repository's current branch is `main`; the report was prepared from commit **71731b3** after a fast-forward pull.

## Appendix A. Company inventory

**US (16):** Airbnb (ABNB); Alphabet (GOOGL); Apple (AAPL); Caterpillar (CAT); Exxon Mobil (XOM); Ford (F); IBM (IBM); JPMorgan Chase (JPM); Microsoft (MSFT); NVIDIA (NVDA); Pfizer (PFE); Coca-Cola (KO); Procter & Gamble (PG); Verizon (VZ); Visa (V); Walmart (WMT).

**India (16):** Bajaj Finance (BAJFINANCE); Bharti Airtel (BHARTIARTL); Dixon Technologies (DIXON); HDFC Bank (HDFC/HDFCBANK); Hindustan Unilever (HINDUNILVR); ICICI Bank (ICICIBANK); Infosys (INFY); Larsen & Toubro (LT); Maruti Suzuki (MARUTI); ONGC (ONGC); Reliance Industries (RIL/RELIANCE); Sun Pharma (SUN); TCS (TCS); Tata Motors (TATAMOTORS); Varun Beverages (VBL); Wipro (WIPRO).

## Appendix B. Evidence ledger

Counts and model provenance come from `frontend/research-data/catalog.json` and `corpus.json`. The original classification and retrieval figures come from `benchmark/metrics.json` and `benchmark/retrieval_metrics.json`. Matched comparisons and uncertainty come from `docs/BENCHMARK_COMPOSITION_TEST.md` and `benchmark/expanded_same_model.json`. Architecture and workflow claims were checked against `backend/schema.sql`, `scripts/`, `backend/app/`, and `frontend/`.

**Evidence boundary.** This report summarizes saved code and artifacts at a known commit. It does not claim that a fresh live benchmark, human review, or complete financial audit was performed during report creation.
