import { AlertCircle, MessageSquare, Wrench, CheckSquare } from 'lucide-react';
import type { TaskListItem, TaskStatus } from '../../types';

export function BacklogTable({
  tasks,
  kanbanLabels,
  onSelectTask,
}: {
  tasks: TaskListItem[];
  kanbanLabels: Record<TaskStatus, string>;
  onSelectTask: (id: string) => void;
}) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
          <tr>
            <th className="px-4 py-3">Công việc</th>
            <th className="px-4 py-3">Milestone</th>
            <th className="px-4 py-3">Trạng thái</th>
            <th className="px-4 py-3">Ưu tiên</th>
            <th className="px-4 py-3">Phụ trách</th>
            <th className="px-4 py-3">Hạn chót</th>
            <th className="px-4 py-3 text-right">Hoạt động</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {tasks.map((t) => {
            const isOverdue =
              t.status !== 'DONE' &&
              t.dueDate !== null &&
              new Date(t.dueDate).getTime() < Date.now();
            return (
              <tr
                key={t.id}
                onClick={() => onSelectTask(t.id)}
                className="hover:bg-indigo-50/40 cursor-pointer transition"
              >
                <td className="px-4 py-3 font-medium text-slate-900">
                  <div className="flex items-center gap-2">
                    <span>{t.title}</span>
                    {isOverdue && (
                      <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-rose-600 bg-rose-50 px-1.5 py-0.5 rounded">
                        <AlertCircle className="w-3 h-3" /> Quá hạn
                      </span>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3 text-xs text-slate-600">
                  {t.milestone?.title ?? '—'}
                </td>
                <td className="px-4 py-3">
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                    {kanbanLabels[t.status] ?? t.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-xs font-semibold text-slate-600">
                  {t.priority}
                </td>
                <td className="px-4 py-3 text-xs text-slate-700">
                  {t.assignee ? t.assignee.name : <span className="text-slate-400 italic">Chưa giao</span>}
                </td>
                <td className="px-4 py-3 text-xs text-slate-600">
                  {t.dueDate ? new Date(t.dueDate).toLocaleDateString('vi-VN') : '—'}
                </td>
                <td className="px-4 py-3 text-right text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1 mr-2">
                    <MessageSquare className="w-3.5 h-3.5" /> {t._count.comments}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Wrench className="w-3.5 h-3.5" /> {t._count.toolUsages}
                  </span>
                  {t.subtasks && t.subtasks.length > 0 && (
                    <span className="inline-flex items-center gap-1 ml-2 text-emerald-700 font-semibold">
                      <CheckSquare className="w-3.5 h-3.5" />
                      {t.subtasks.filter((s) => s.isDone).length}/{t.subtasks.length}
                    </span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
