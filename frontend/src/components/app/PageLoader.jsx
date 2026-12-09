export default function PageLoader() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center" role="status" aria-live="polite">
      <div className="h-10 w-10 rounded-full border-4 border-primary-100 border-t-primary-700 animate-spin" />
      <span className="sr-only">Loading…</span>
    </div>
  );
}
