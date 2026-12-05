export default function SolveLoading() {
  return (
    <div className="h-full w-full bg-zinc-950 flex flex-col overflow-hidden animate-pulse">
      <div className="h-14 border-b border-zinc-900 px-4 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="h-8 w-24 bg-zinc-900 rounded-lg" />
          <div className="h-5 w-32 bg-zinc-800 rounded" />
        </div>
        <div className="flex items-center gap-2">
          <div className="h-8 w-28 bg-zinc-900 rounded-lg" />
          <div className="h-8 w-24 bg-zinc-800 rounded-lg" />
        </div>
      </div>
      <div className="flex-1 flex min-h-0">
        <div className="w-full lg:w-2/5 border-r border-zinc-900 p-4 space-y-4">
          <div className="h-16 bg-zinc-900/60 rounded-xl" />
          <div className="h-48 bg-zinc-900/40 rounded-xl" />
        </div>
        <div className="hidden lg:flex flex-1 flex-col p-4 space-y-4">
          <div className="flex-1 bg-zinc-900/40 rounded-xl" />
          <div className="h-40 bg-zinc-900/60 rounded-xl" />
        </div>
      </div>
    </div>
  );
}
