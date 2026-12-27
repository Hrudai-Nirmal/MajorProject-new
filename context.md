# Project Context

Disclosure Desk is the Next.js application for the Cross-Market LLM Disclosure
Analysis pilot. The project studies how consistently an LLM pipeline classifies
sentiment in US and Indian corporate disclosures. The app exposes passages,
sentiment, risks, topics, and explicitly disclosed financial figures for inspection.

## Repository map

| Area | Entry points and responsibilities |
| --- | --- |
| Data and ingestion | `data/raw/{us,india}` holds source-linked disclosures and fidelity metadata. `scripts/chunk_documents.py` writes `data/processed/chunks.jsonl`. `scripts/embed_and_store.py` upserts documents and embeds new or changed passages with Gemini at 768 dimensions. |
| Analysis and evaluation | `scripts/run_extraction.py` stores chunk-level results with model provenance, using Groq by default or local Ollama Qwen with `--local`. Financial snapshots and Loughran–McDonald scores have separate scripts. `scripts/evaluate.py` and `scripts/evaluate_retrieval.py` produce sentiment and retrieval metrics in `benchmark/`. |
| Database and live API | `backend/schema.sql` defines the Supabase tables and the exact cosine-similarity `match_chunks` function. `backend/app/main.py` mounts the FastAPI document, risk, metrics, and chat endpoints. |
| Published research | `scripts/export_research.py` writes the corpus, catalog, metrics, and TF-IDF/SVD index under `frontend/research-data/`. It validates the reference-label count before export. |
| Website | `frontend/app` contains the Next.js routes. `frontend/components/research-desk.tsx` and `frontend/lib/research.ts` implement evidence search, comparisons, and benchmark inspection. Library and Compare read the exported catalog. Document detail and Risks use the live API. Briefs persist in browser storage. |

The Benchmark page uses Recharts for market scores, disclosure resampling ranges,
class metrics, coverage, prediction counts, and retrieval metrics. Retrieval
charts read the saved run published by `scripts/export_research.py`.

Company details include a TradingView chart for the latest week of available
daily prices. The listing map covers Nasdaq, NYSE, and BSE. Price charts update
through the widget independently of the published disclosure snapshots.

Live chat embeds the question with Gemini, retrieves passages from Supabase,
filters candidates by fiscal quarter when the question specifies one, and sends
the evidence to Groq. If the live request fails, the frontend can retrieve
evidence from the published index through `/api/evidence`. Updates to Supabase
require a fresh export for the snapshot-backed views to reflect them.

## Corpus and benchmark at `94903a2`

- The published corpus has 32 companies, 46 disclosures, and 172 passages with
  model sentiment classifications. The US contributes 20 disclosures and 91
  passages. India contributes 26 disclosures and 81 passages.
- The published sentiment benchmark covers 128 passages with AI-generated
  reference labels, 64 per market. Macro-F1 is 0.717 for the US and 0.653 for
  India, a reported gap of 0.063. The 44 newer Qwen-classified passages have
  no reference labels and are outside that benchmark.
- The same-model sensitivity sample reports a gap of 0.047 across 28 passages
  per market. Its disclosure-level bootstrap range crosses zero. The results
  describe this pilot sample, with differences in source fidelity, model use,
  and label provenance limiting claims about a market effect.
- The retrieval benchmark uses generated passage summaries as synthetic queries
  and measures how often the system retrieves the source passage.

See the [project study report](docs/PROJECT_STUDY_REPORT.md) and
[benchmark sensitivity study](docs/BENCHMARK_COMPOSITION_TEST.md) for the
current research interpretation. The README and several older documents
describe earlier corpus and provider snapshots.

## Local development and deployment

- The Python suites in `tests/` and `backend/tests/` can run with
  `python -m pytest -q tests backend/tests` from the root. Set dummy values for
  `GEMINI_API_KEY`, `GROQ_API_KEY`, `SUPABASE_URL`, and
  `SUPABASE_SERVICE_ROLE_KEY` for local tests because backend configuration
  validates these at import. Use the real values in `backend/.env` for live
  operations. `GROQ_API_KEY` is shared by live chat and Groq extraction.
- From `frontend/`, install with `npm ci`, run `node --test`, and build with
  `npm run build`. The browser journey in `frontend/tests/research-browser.py`
  uses Playwright and Chrome against a running Next.js server.
- Render hosts the FastAPI service and Vercel hosts Next.js. Frontend API calls
  use `NEXT_PUBLIC_API_URL`, which defaults to `http://localhost:8000`. The Render
  health endpoint checks process availability. Document routes exercise Supabase
  and can return HTTP 503 when the database connection fails.
- Configure `backend/.env` from `backend/.env.example` if testing live services.
  Snapshot-backed research can run locally without service credentials.

## Git workflow

Commit and push completed changes to the active branch after verification.
Use Conventional Commits and keep each commit scoped to the task.

See [backend context](backend/context.md), [frontend context](frontend/context.md),
and [docs context](docs/context.md) for subsystem decisions and maintenance notes.
