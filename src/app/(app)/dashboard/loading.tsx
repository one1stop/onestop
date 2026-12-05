export default function DashboardLoading() {
  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8 animate-pulse">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-7 w-44 bg-zinc-800 rounded-lg" />
          <div className="h-4 w-64 bg-zinc-900 rounded" />
        </div>
        <div className="h-9 w-32 bg-zinc-900 rounded-xl border border-zinc-800" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-28 bg-zinc-900/50 border border-zinc-900 rounded-2xl" />
        ))}
      </div>

      <div className="h-48 bg-zinc-900/50 border border-zinc-900 rounded-2xl" />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-44 bg-zinc-900/50 border border-zinc-900 rounded-2xl" />
        ))}
      </div>
    </div>
  );
}
