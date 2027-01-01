export function LoadingState({
  label = 'Loading content...',
}: {
  label?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center shadow-sm"
    >
      <span
        aria-hidden="true"
        className="h-7 w-7 animate-spin rounded-full border-3 border-[#0f4c81] border-t-transparent"
      />
      <p className="text-sm font-medium text-slate-700">{label}</p>
    </div>
  );
}
