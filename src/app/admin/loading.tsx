export default function AdminLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="space-y-2">
        <div className="h-3.5 w-44 rounded bg-[#e2e8f0]" />
        <div className="h-8 w-72 rounded bg-[#e2e8f0]" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((n) => (
          <div
            key={n}
            className="h-[116px] rounded-lg border border-[#e2e8f0] bg-white"
          />
        ))}
      </div>
      <div className="h-72 rounded-lg border border-[#e2e8f0] bg-white" />
    </div>
  );
}
