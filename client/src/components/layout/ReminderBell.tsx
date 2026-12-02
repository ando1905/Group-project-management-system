import { useCallback, useEffect, useState } from 'react';
import { Bell, Check, Clock, AlertCircle, MessageSquare } from 'lucide-react';
import { apiFetch } from '../../api/client';
import type { RemindersResponse } from '../../types';

export function ReminderBell({ refreshKey }: { refreshKey: string }) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'auto' | 'manual'>('auto');
  const [data, setData] = useState<RemindersResponse | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await apiFetch<RemindersResponse>('/api/reminders');
      setData(res);
    } catch {
      // keep silent in header bell
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const markRead = async (id: string) => {
    await apiFetch(`/api/reminders/${id}/read`, { method: 'PATCH' });
    await load();
  };

  const unreadCount = data?.unreadCount ?? 0;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          if (!open) load();
        }}
        className="relative p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition"
        title="Nhắc nhở & Cảnh báo Deadline"
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-rose-600 text-white text-[11px] font-bold flex items-center justify-center">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="absolute right-0 mt-2 w-96 max-w-[92vw] bg-white rounded-2xl shadow-xl border border-slate-200 z-40 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                Trung tâm Nhắc nhở
              </h3>
              <span className="text-xs text-slate-500">
                Ngưỡng ≤ {data?.leadDays ?? 3} ngày
              </span>
            </div>

            <div className="grid grid-cols-2 border-b border-slate-100 text-xs font-medium">
              <button
                type="button"
                onClick={() => setTab('auto')}
                className={`py-2.5 flex items-center justify-center gap-1.5 border-b-2 transition ${
                  tab === 'auto'
                    ? 'border-indigo-600 text-indigo-700 bg-indigo-50/40'
                    : 'border-transparent text-slate-500 hover:text-slate-700'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                Deadline ({data?.autoAlerts.personal.length ?? 0})
              </button>
              <button
                type="button"
                onClick={() => setTab('manual')}
                className={`py-2.5 flex items-center justify-center gap-1.5 border-b-2 transition ${
                  tab === 'manual'
                    ? 'border-indigo-600 text-indigo-700 bg-indigo-50/40'
                    : 'border-transparent text-slate-500 hover:text-slate-700'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" />
                Từ Nhóm trưởng ({data?.unreadManualCount ?? 0})
              </button>
            </div>

            <div className="max-h-96 overflow-y-auto p-3 space-y-2.5">
              {tab === 'auto' ? (
                <>
                  {data?.autoAlerts.teamSummary && (
                    <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs space-y-1">
                      <p className="font-semibold text-amber-900">
                        Tổng quan nhóm (Nhóm trưởng)
                      </p>
                      <p className="text-amber-800">
                        • Quá hạn toàn nhóm:{' '}
                        <strong>{data.autoAlerts.teamSummary.overdueTasks.length}</strong> task
                      </p>
                      <p className="text-amber-800">
                        • Sắp hạn chưa giao:{' '}
                        <strong>
                          {data.autoAlerts.teamSummary.unassignedUpcomingTasks.length}
                        </strong>{' '}
                        task
                      </p>
                    </div>
                  )}

                  {!data || data.autoAlerts.personal.length === 0 ? (
                    <p className="text-xs text-slate-500 text-center py-6">
                      Không có công việc quá hạn hoặc sắp đến hạn.
                    </p>
                  ) : (
                    data.autoAlerts.personal.map((item) => (
                      <div
                        key={`${item.kind}-${item.id}`}
                        className="rounded-xl border border-slate-200 p-2.5 flex items-start gap-2.5"
                      >
                        <AlertCircle
                          className={`w-4 h-4 shrink-0 mt-0.5 ${
                            item.bucket === 'OVERDUE'
                              ? 'text-rose-600'
                              : item.bucket === 'TODAY'
                                ? 'text-amber-600'
                                : 'text-indigo-600'
                          }`}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium text-slate-800 truncate">
                            {item.kind === 'MILESTONE' ? '[Milestone] ' : ''}
                            {item.title}
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            Hạn: {new Date(item.dueDate).toLocaleDateString('vi-VN')} •{' '}
                            <span
                              className={
                                item.bucket === 'OVERDUE'
                                  ? 'text-rose-600 font-semibold'
                                  : 'text-amber-600 font-medium'
                              }
                            >
                              {item.bucket === 'OVERDUE'
                                ? 'Quá hạn'
                                : item.bucket === 'TODAY'
                                  ? 'Hôm nay'
                                  : 'Sắp đến hạn'}
                            </span>
                          </p>
                        </div>
                      </div>
                    ))
                  )}
                </>
              ) : !data || data.manualReminders.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-6">
                  Chưa có lời nhắc trực tiếp nào từ Nhóm trưởng.
                </p>
              ) : (
                data.manualReminders.map((r) => (
                  <div
                    key={r.id}
                    className={`rounded-xl border p-3 space-y-1.5 ${
                      r.isRead
                        ? 'border-slate-200 bg-white'
                        : 'border-indigo-200 bg-indigo-50/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-800">
                        {r.sender.name}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {new Date(r.createdAt).toLocaleDateString('vi-VN')}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700">{r.message}</p>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[11px] text-slate-500 truncate max-w-[200px]">
                        Task: {r.task.title}
                      </span>
                      {!r.isRead ? (
                        <button
                          type="button"
                          onClick={() => markRead(r.id)}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-700 hover:text-indigo-900"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Đã đọc
                        </button>
                      ) : (
                        <span className="text-[11px] text-slate-400">Đã đọc</span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
