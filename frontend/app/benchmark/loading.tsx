/** Reserve room for both charts while the benchmark route loads. */
export default function BenchmarkLoading() {
  return (
    <div className="animate-pulse" role="status">
      <span className="sr-only">Loading benchmark</span>
      <div className="mb-3 h-8 w-64 rounded bg-neutral-800" />
      <div className="mb-6 h-4 w-full max-w-xl rounded bg-neutral-800" />
      <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
        <div className="h-72 rounded-xl border border-[var(--line)] bg-[var(--panel)]" />
        <div className="h-72 rounded-xl border border-[var(--line)] bg-[var(--panel)]" />
      </div>
    </div>
  );
}
