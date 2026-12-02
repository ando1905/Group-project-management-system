export function LoadingState({ label = 'Đang tải dữ liệu...' }: { label?: string }) {
  return (
    <div className="space-y-4 animate-pulse" aria-busy="true">
      <div className="h-7 w-52 bg-slate-200 rounded-lg" />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="h-28 bg-slate-200/80 rounded-2xl" />
        <div className="h-28 bg-slate-200/80 rounded-2xl" />
        <div className="h-28 bg-slate-200/80 rounded-2xl" />
      </div>
      <div className="h-64 bg-slate-200/70 rounded-2xl" />
      <p className="text-xs text-slate-400 text-center">{label}</p>
    </div>
  );
}
