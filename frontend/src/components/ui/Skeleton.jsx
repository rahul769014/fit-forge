export function CardSkeleton({ rows = 3 }) {
  return (
    <div
      className="bg-surface-container border border-outline-variant rounded-md p-xl flex flex-col gap-md animate-pulse"
      aria-busy="true"
      aria-label="Loading content"
    >
      <div className="h-5 w-40 rounded bg-surface-container-highest" />
      <div className="h-8 w-64 rounded bg-surface-container-highest" />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-md pt-sm">
        {Array.from({ length: rows }).map((_, idx) => (
          <div key={idx} className="h-12 rounded bg-surface-container-highest" />
        ))}
      </div>
    </div>
  );
}
