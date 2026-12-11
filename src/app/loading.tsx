export default function Loading() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <div className="space-y-4 animate-pulse">
        <div className="h-4 w-36 rounded bg-[#e2e8f0]" />
        <div className="h-9 w-80 max-w-full rounded bg-[#e2e8f0]" />
        <div className="h-4 w-96 max-w-full rounded bg-[#f1f5f9]" />
        <div className="mt-8 space-y-3">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-20 w-full rounded-lg border border-[#e2e8f0] bg-white"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
