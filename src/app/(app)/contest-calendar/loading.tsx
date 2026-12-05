export default function ContestCalendarLoading() {
  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8 animate-pulse">
      <div className="space-y-2">
        <div className="h-8 w-56 bg-zinc-800 rounded-lg" />
        <div className="h-4 w-80 bg-zinc-900 rounded" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-32 bg-zinc-900/60 border border-zinc-800/80 rounded-2xl" />
        ))}
      </div>

      <div className="h-[580px] bg-zinc-900/60 border border-zinc-800/80 rounded-3xl" />
    </div>
  );
}
