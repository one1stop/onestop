export default function TrackerLoading() {
  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8 animate-pulse">
      <div className="space-y-2">
        <div className="h-7 w-44 bg-zinc-800 rounded-lg" />
        <div className="h-4 w-64 bg-zinc-900 rounded" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-4">
          <div className="h-16 bg-zinc-900/40 border border-zinc-900 rounded-2xl" />
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 bg-zinc-900/40 border border-zinc-900 rounded-2xl" />
          ))}
        </div>
        <div className="h-96 bg-zinc-900/40 border border-zinc-900 rounded-2xl" />
      </div>
    </div>
  );
}
