export default function SettingsLoading() {
  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      <div className="max-w-4xl mx-auto space-y-8 animate-pulse">
        <div className="space-y-2">
          <div className="h-7 w-32 bg-zinc-800 rounded-lg" />
          <div className="h-4 w-72 bg-zinc-900 rounded" />
        </div>

        <div className="bg-zinc-900/60 border border-zinc-800 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="h-6 w-40 bg-zinc-800 rounded" />
          <div className="h-4 w-3/4 bg-zinc-800/70 rounded" />
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-14 bg-zinc-800/50 rounded-xl" />
          ))}
        </div>
      </div>
    </div>
  );
}
