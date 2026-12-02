import { useCallback, useEffect, useState } from 'react';
import {
  Calendar as CalendarIcon,
  Download,
  ChevronLeft,
  ChevronRight,
  List,
} from 'lucide-react';
import { apiFetch, downloadTextFile } from '../api/client';
import { TaskDetailDrawer } from '../components/board/TaskDetailDrawer';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorState } from '../components/common/ErrorState';
import { LoadingState } from '../components/common/LoadingState';
import type { CalendarEventItem, CalendarResponse, MilestoneItem } from '../types';

const BUCKET_STYLE: Record<CalendarEventItem['bucket'], string> = {
  OVERDUE: 'bg-rose-100 text-rose-800 border-rose-200',
  TODAY: 'bg-amber-100 text-amber-800 border-amber-200',
  UPCOMING: 'bg-amber-50 text-amber-700 border-amber-200',
  ON_TRACK: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  DONE: 'bg-slate-100 text-slate-500 border-slate-200 line-through',
};

export default function CalendarPage() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth()); // 0-indexed
  const [scope, setScope] = useState<'team' | 'mine'>('team');
  const [view, setView] = useState<'month' | 'agenda'>('month');

  const [data, setData] = useState<CalendarResponse | null>(null);
  const [milestones, setMilestones] = useState<MilestoneItem[]>([]);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const monthKey = `${year}-${String(month + 1).padStart(2, '0')}`;

  const loadData = useCallback(async () => {
    setError(null);
    try {
      const [cRes, mRes] = await Promise.all([
        apiFetch<CalendarResponse>(`/api/calendar?scope=${scope}&month=${monthKey}`),
        apiFetch<MilestoneItem[]>('/api/milestones'),
      ]);
      setData(cRes);
      setMilestones(mRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải lịch deadline');
    } finally {
      setLoading(false);
    }
  }, [scope, monthKey]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleDownloadIcs = async () => {
    try {
      const icsText = await apiFetch<string>(`/api/calendar/export.ics?scope=${scope}`);
      downloadTextFile(`deadlines-${scope}.ics`, icsText, 'text/calendar;charset=utf-8');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xuất file .ics');
    }
  };

  if (loading) return <LoadingState label="Đang tải Lịch Deadline nhóm..." />;
  if (error || !data) {
    return <ErrorState message={error ?? 'Thiếu dữ liệu'} onRetry={loadData} />;
  }

  // Build month grid cells
  const firstDay = new Date(year, month, 1);
  const startOffset = (firstDay.getDay() + 6) % 7; // Monday = 0
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: Array<number | null> = [
    ...Array(startOffset).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const eventsByDay = new Map<number, CalendarEventItem[]>();
  for (const ev of data.events) {
    const d = new Date(ev.dueDate);
    if (d.getFullYear() === year && d.getMonth() === month) {
      const day = d.getDate();
      const arr = eventsByDay.get(day) ?? [];
      arr.push(ev);
      eventsByDay.set(day, arr);
    }
  }

  const prevMonth = () => {
    if (month === 0) {
      setYear((y) => y - 1);
      setMonth(11);
    } else {
      setMonth((m) => m - 1);
    }
  };
  const nextMonth = () => {
    if (month === 11) {
      setYear((y) => y + 1);
      setMonth(0);
    } else {
      setMonth((m) => m + 1);
    }
  };

  const agendaSections = [
    { key: 'overdue', title: 'Quá hạn', items: data.agenda.overdue, badge: 'bg-rose-100 text-rose-700' },
    { key: 'today', title: 'Hôm nay', items: data.agenda.today, badge: 'bg-amber-100 text-amber-800' },
    { key: 'upcoming', title: `Sắp đến hạn (≤ ${data.leadDays} ngày)`, items: data.agenda.upcoming, badge: 'bg-amber-50 text-amber-700' },
    { key: 'week', title: 'Trong 7 ngày tới', items: data.agenda.thisWeek, badge: 'bg-emerald-50 text-emerald-700' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Lịch Deadline Nhóm</h1>
          <p className="text-sm text-slate-500">
            Theo dõi hạn Milestone & công việc theo màu trạng thái (ngưỡng cảnh báo ≤ {data.leadDays} ngày).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setScope('team')}
              className={`px-3 py-1.5 rounded-lg ${scope === 'team' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600'}`}
            >
              Toàn nhóm
            </button>
            <button
              type="button"
              onClick={() => setScope('mine')}
              className={`px-3 py-1.5 rounded-lg ${scope === 'mine' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600'}`}
            >
              Của tôi
            </button>
          </div>

          <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setView('month')}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg ${view === 'month' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600'}`}
            >
              <CalendarIcon className="w-3.5 h-3.5" /> Lịch tháng
            </button>
            <button
              type="button"
              onClick={() => setView('agenda')}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg ${view === 'agenda' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600'}`}
            >
              <List className="w-3.5 h-3.5" /> Sắp tới
            </button>
          </div>

          <button
            type="button"
            onClick={handleDownloadIcs}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
          >
            <Download className="w-3.5 h-3.5" /> Xuất lịch .ics
          </button>
        </div>
      </div>

      {view === 'month' ? (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <button
              type="button"
              onClick={prevMonth}
              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <h2 className="text-sm font-bold text-slate-900">
              Tháng {month + 1} / {year}
            </h2>
            <button
              type="button"
              onClick={nextMonth}
              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>

          <div className="grid grid-cols-7 bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 text-center py-2">
            {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 divide-x divide-y divide-slate-100">
            {cells.map((day, idx) => {
              const dayEvents = day ? eventsByDay.get(day) ?? [] : [];
              const isToday =
                day === now.getDate() &&
                month === now.getMonth() &&
                year === now.getFullYear();

              return (
                <div
                  key={idx}
                  className={`min-h-[104px] p-1.5 ${day ? 'bg-white' : 'bg-slate-50/60'}`}
                >
                  {day && (
                    <>
                      <div className="flex justify-end mb-1">
                        <span
                          className={`text-xs font-semibold w-6 h-6 rounded-full flex items-center justify-center ${
                            isToday ? 'bg-indigo-600 text-white' : 'text-slate-600'
                          }`}
                        >
                          {day}
                        </span>
                      </div>
                      <div className="space-y-1">
                        {dayEvents.map((ev) => (
                          <button
                            key={`${ev.kind}-${ev.id}`}
                            type="button"
                            onClick={() => {
                              if (ev.kind === 'TASK') setSelectedTaskId(ev.id);
                            }}
                            className={`w-full text-left text-[11px] px-1.5 py-0.5 rounded border truncate block ${
                              BUCKET_STYLE[ev.bucket]
                            }`}
                            title={`${ev.title}${ev.assignee ? ` — ${ev.assignee.name}` : ''}`}
                          >
                            {ev.kind === 'MILESTONE' ? '⚑ ' : ''}
                            {ev.title}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {agendaSections.every((s) => s.items.length === 0) ? (
            <EmptyState
              title="Lịch deadline đang rất thoáng!"
              description="Không có công việc quá hạn hoặc sắp đến hạn trong tuần này."
            />
          ) : (
            agendaSections.map(
              (sec) =>
                sec.items.length > 0 && (
                  <div
                    key={sec.key}
                    className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5"
                  >
                    <div className="flex items-center gap-2">
                      <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${sec.badge}`}>
                        {sec.title} ({sec.items.length})
                      </span>
                    </div>
                    <div className="divide-y divide-slate-100">
                      {sec.items.map((ev) => (
                        <button
                          key={`${ev.kind}-${ev.id}`}
                          type="button"
                          onClick={() => {
                            if (ev.kind === 'TASK') setSelectedTaskId(ev.id);
                          }}
                          className="w-full text-left py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50 px-2 rounded-lg transition"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900 truncate">
                              {ev.kind === 'MILESTONE' ? '[Milestone] ' : ''}
                              {ev.title}
                            </p>
                            <p className="text-xs text-slate-500">
                              {ev.assignee ? `Phụ trách: ${ev.assignee.name}` : 'Chưa phân công'}
                            </p>
                          </div>
                          <span className="text-xs font-semibold text-slate-600 shrink-0">
                            {new Date(ev.dueDate).toLocaleDateString('vi-VN')}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )
            )
          )}
        </div>
      )}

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
