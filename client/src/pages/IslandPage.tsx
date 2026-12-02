import { useCallback, useEffect, useState } from 'react';
import { Eye, Flag, CheckCircle2, AlertCircle, Sparkles, RefreshCw } from 'lucide-react';
import { apiFetch } from '../api/client';
import { useAutoRefresh } from '../hooks/useAutoRefresh';
import { TaskDetailDrawer } from '../components/board/TaskDetailDrawer';
import { ErrorState } from '../components/common/ErrorState';
import { LoadingState } from '../components/common/LoadingState';
import { getStageMeta, IslandSvgScene } from '../components/island/IslandSvgScene';
import type { IslandSnapshot, MilestoneItem } from '../types';

export default function IslandPage() {
  const [island, setIsland] = useState<IslandSnapshot | null>(null);
  const [milestones, setMilestones] = useState<MilestoneItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [previewMode, setPreviewMode] = useState(false);
  const [previewPercent, setPreviewPercent] = useState(0);
  const [selectedMilestoneId, setSelectedMilestoneId] = useState<string | null>(null);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setError(null);
    try {
      const [iRes, mRes] = await Promise.all([
        apiFetch<IslandSnapshot>('/api/analytics/island'),
        apiFetch<MilestoneItem[]>('/api/milestones'),
      ]);
      setIsland(iRes);
      setMilestones(mRes);
      if (!selectedMilestoneId && iRes.milestones.length > 0) {
        const active = iRes.milestones.find((m) => m.status === 'ACTIVE') ?? iRes.milestones[0];
        setSelectedMilestoneId(active.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải Đảo Tiến Độ');
    } finally {
      setLoading(false);
    }
  }, [selectedMilestoneId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleManualRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await loadData();
    } finally {
      setRefreshing(false);
    }
  }, [loadData]);

  useAutoRefresh(handleManualRefresh);

  if (loading) return <LoadingState label="Đang dựng Đảo Tiến Độ..." />;
  if (error || !island) {
    return <ErrorState message={error ?? 'Không có dữ liệu'} onRetry={loadData} />;
  }

  const displayedPercent = previewMode ? previewPercent : island.completionRate;
  const stageMeta = getStageMeta(displayedPercent);
  const activeStop =
    island.milestones.find((m) => m.id === selectedMilestoneId) ??
    island.milestones[0] ??
    null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Đảo Tiến Độ</h1>
          <p className="text-sm text-slate-500">
            Ngôi nhà đồ án lớn dần theo từng công việc và Milestone hoàn thành của cả nhóm.
          </p>
        </div>

        {/* Demo Preview Toggle + Refresh */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={refreshing}
            onClick={handleManualRefresh}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-sm disabled:opacity-60"
            title="Làm mới Đảo Tiến Độ"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Làm mới
          </button>
          <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-2xl px-3.5 py-2 shadow-sm">
            <Eye className="w-4 h-4 text-indigo-600" />
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={previewMode}
                onChange={(e) => {
                  setPreviewMode(e.target.checked);
                  if (e.target.checked) setPreviewPercent(island.completionRate);
                }}
                className="rounded text-indigo-600"
              />
              Chế độ Xem trước Demo (0% → 100%)
            </label>
          </div>
        </div>
      </div>

      {previewMode && (
        <div className="rounded-2xl bg-indigo-50 border border-indigo-200 p-4 flex flex-col sm:flex-row items-center gap-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-indigo-900 shrink-0">
            <Sparkles className="w-4 h-4 text-indigo-600" />
            Xem trước (không sửa DB): <strong>{previewPercent}%</strong>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={previewPercent}
            onChange={(e) => setPreviewPercent(Number(e.target.value))}
            className="flex-1 w-full accent-indigo-600"
          />
          <div className="flex gap-1.5 shrink-0">
            {[0, 20, 45, 65, 85, 100].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setPreviewPercent(v)}
                className="px-2 py-1 rounded-lg bg-white border border-indigo-200 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
              >
                {v}%
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Main Island Scene */}
      <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 space-y-4">
        <IslandSvgScene
          percent={displayedPercent}
          weather={previewMode && previewPercent === 100 ? 'SUNNY' : island.weather}
          overdueCount={previewMode && previewPercent === 100 ? 0 : island.overdueCount}
          projectType={island.projectType}
          builders={island.builders}
          showThemeBadge
        />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-1">
          <div>
            <p className="text-base font-bold text-slate-900">
              Giai đoạn {stageMeta.stage}: {stageMeta.label}
            </p>
            <p className="text-xs text-slate-500">
              Tiến độ thực tế: {island.doneTasks}/{island.totalTasks} công việc hoàn thành ({island.completionRate}%)
              {island.overdueCount > 0
                ? ` • Đang có ${island.overdueCount} công việc quá hạn (mây cảnh báo)`
                : ' • Đang đúng tiến độ (trời nắng đẹp)'}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {island.builders.map((b) => (
              <div
                key={b.id}
                className="px-2.5 py-1 rounded-full bg-slate-100 text-xs font-medium text-slate-700"
              >
                {b.name.split(' ').slice(-1)[0]}: <strong>{b.doneTasks}</strong>/{b.assignedTasks}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Milestone Trail & Tasks Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="space-y-2.5">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
            <Flag className="w-4 h-4 text-indigo-600" />
            Lộ trình Milestone trên Đảo
          </h2>
          {island.milestones.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setSelectedMilestoneId(m.id)}
              className={`w-full text-left rounded-2xl p-4 border transition bg-white ${
                activeStop?.id === m.id
                  ? 'border-indigo-500 ring-2 ring-indigo-100'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-slate-900">{m.title}</p>
                <span className="text-xs font-bold text-indigo-700">
                  {m.progressPercent}%
                </span>
              </div>
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden mt-2">
                <div
                  className="h-full bg-indigo-600 rounded-full"
                  style={{ width: `${m.progressPercent}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-500 mt-1.5">
                {m.doneTasks}/{m.totalTasks} công việc hoàn thành
              </p>
            </button>
          ))}
        </div>

        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5">
          <h2 className="text-sm font-bold text-slate-900 mb-3">
            Công việc thuộc chặng: {activeStop?.title ?? '—'}
          </h2>
          {!activeStop || activeStop.tasks.length === 0 ? (
            <p className="text-sm text-slate-500">Chưa có công việc nào trong Milestone này.</p>
          ) : (
            <div className="space-y-2">
              {activeStop.tasks.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedTaskId(t.id)}
                  className="w-full text-left rounded-xl border border-slate-200 hover:border-indigo-300 px-3.5 py-2.5 flex items-center justify-between gap-3 transition"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {t.status === 'DONE' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    ) : t.isOverdue ? (
                      <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                    ) : (
                      <span className="w-2.5 h-2.5 rounded-full bg-indigo-400 shrink-0 ml-1" />
                    )}
                    <span className="text-sm font-medium text-slate-800 truncate">
                      {t.title}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 text-xs">
                    {t.isOverdue && (
                      <span className="text-rose-600 font-semibold">Quá hạn</span>
                    )}
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-medium">
                      {t.status}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {selectedTaskId && (
        <TaskDetailDrawer
          taskId={selectedTaskId}
          milestones={milestones}
          onClose={() => setSelectedTaskId(null)}
          onUpdated={loadData}
        />
      )}
    </div>
  );
}
