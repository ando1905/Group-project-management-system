import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Plus,
  Search,
  KanbanSquare,
  List,
  Flag,
  Pencil,
  Trash2,
  RefreshCw,
  Download,
  UserCheck,
} from 'lucide-react';
import { apiFetch } from '../api/client';
import { useAutoRefresh } from '../hooks/useAutoRefresh';
import { BacklogTable } from '../components/board/BacklogTable';
import { KanbanBoard } from '../components/board/KanbanBoard';
import { TaskDetailDrawer } from '../components/board/TaskDetailDrawer';
import { TaskFormModal } from '../components/board/TaskFormModal';
import { ConfirmModal } from '../components/common/ConfirmModal';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorState } from '../components/common/ErrorState';
import { LoadingState } from '../components/common/LoadingState';
import { useAuth } from '../context/AuthContext';
import type {
  MilestoneItem,
  MilestoneStatus,
  TaskListItem,
  TaskPriority,
  TaskStatus,
} from '../types';
import { downloadCsv } from '../utils/export';

export default function BoardPage() {
  const { user, users, project } = useAuth();
  const isLeader = user?.role === 'LEADER';

  const [view, setView] = useState<'kanban' | 'backlog'>('kanban');
  const [tasks, setTasks] = useState<TaskListItem[]>([]);
  const [milestones, setMilestones] = useState<MilestoneItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [milestoneFilter, setMilestoneFilter] = useState('');
  const [assigneeFilter, setAssigneeFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<'' | TaskPriority>('');
  const [overdueOnly, setOverdueOnly] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  // Modals / Drawers
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [showCreateTask, setShowCreateTask] = useState(false);
  const [showMilestoneForm, setShowMilestoneForm] = useState(false);
  const [editingMilestoneId, setEditingMilestoneId] = useState<string | null>(null);
  const [msTitle, setMsTitle] = useState('');
  const [msDue, setMsDue] = useState('');
  const [msStatus, setMsStatus] = useState<MilestoneStatus>('PLANNED');
  const [deletingMilestone, setDeletingMilestone] = useState<MilestoneItem | null>(null);

  const loadData = useCallback(async () => {
    setError(null);
    try {
      const params = new URLSearchParams();
      if (milestoneFilter) params.set('milestoneId', milestoneFilter);
      if (assigneeFilter) params.set('assigneeId', assigneeFilter);
      if (priorityFilter) params.set('priority', priorityFilter);
      if (overdueOnly) params.set('overdue', 'true');
      if (debouncedSearch) params.set('search', debouncedSearch);

      const [tRes, mRes] = await Promise.all([
        apiFetch<TaskListItem[]>(`/api/tasks?${params.toString()}`),
        apiFetch<MilestoneItem[]>('/api/milestones'),
      ]);
      setTasks(tRes);
      setMilestones(mRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách công việc');
    } finally {
      setLoading(false);
    }
  }, [milestoneFilter, assigneeFilter, priorityFilter, overdueOnly, debouncedSearch]);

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

  const handleMoveStatus = async (taskId: string, nextStatus: TaskStatus) => {
    const snapshot = tasks;
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, status: nextStatus } : t))
    );
    try {
      await apiFetch(`/api/tasks/${taskId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      await loadData();
    } catch (err) {
      setTasks(snapshot); // rollback optimistic update
      setToast(err instanceof Error ? err.message : 'Không có quyền đổi trạng thái task này');
      setTimeout(() => setToast(null), 3500);
    }
  };

  const handleSaveMilestone = async (e: FormEvent) => {
    e.preventDefault();
    if (!msTitle.trim()) return;
    try {
      const payload = {
        title: msTitle.trim(),
        dueDate: msDue ? new Date(`${msDue}T17:00:00`).toISOString() : null,
        status: msStatus,
      };
      if (editingMilestoneId) {
        await apiFetch(`/api/milestones/${editingMilestoneId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch('/api/milestones', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      setMsTitle('');
      setMsDue('');
      setMsStatus('PLANNED');
      setEditingMilestoneId(null);
      setShowMilestoneForm(false);
      await loadData();
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Không thể lưu Milestone');
      setTimeout(() => setToast(null), 3500);
    }
  };

  const handleEditMilestone = (m: MilestoneItem) => {
    setEditingMilestoneId(m.id);
    setMsTitle(m.title);
    setMsDue(m.dueDate ? m.dueDate.slice(0, 10) : '');
    setMsStatus(m.status);
    setShowMilestoneForm(true);
  };

  const handleDeleteMilestone = async () => {
    if (!deletingMilestone) return;
    const m = deletingMilestone;
    setDeletingMilestone(null);
    try {
      await apiFetch(`/api/milestones/${m.id}`, { method: 'DELETE' });
      if (milestoneFilter === m.id) setMilestoneFilter('');
      await loadData();
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Không thể xóa Milestone');
      setTimeout(() => setToast(null), 3500);
    }
  };

  if (loading) return <LoadingState label="Đang tải bảng công việc & Milestone..." />;
  if (error) return <ErrorState message={error} onRetry={loadData} />;

  const kanbanLabels = project?.kanbanLabels ?? {
    BACKLOG: 'Backlog',
    TODO: 'To Do',
    IN_PROGRESS: 'In Progress',
    IN_REVIEW: 'Review',
    DONE: 'Done',
  };

  const handleExportTasksCsv = () => {
    const priorityLabel: Record<TaskPriority, string> = {
      HIGH: 'Cao',
      MEDIUM: 'Trung bình',
      LOW: 'Thấp',
    };
    downloadCsv(
      `cong-viec-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Tiêu đề', 'Trạng thái', 'Ưu tiên', 'Người phụ trách', 'Milestone', 'Hạn chót', 'Việc con'],
      tasks.map((t) => {
        const subTotal = t.subtasks?.length ?? 0;
        const subDone = t.subtasks?.filter((s) => s.isDone).length ?? 0;
        return [
          t.title,
          kanbanLabels[t.status] ?? t.status,
          priorityLabel[t.priority],
          t.assignee?.name ?? 'Chưa phân công',
          t.milestone?.title ?? '',
          t.dueDate ? new Date(t.dueDate).toLocaleDateString('vi-VN') : '',
          subTotal > 0 ? `${subDone}/${subTotal}` : '',
        ];
      })
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Công việc & Milestone</h1>
          <p className="text-sm text-slate-500">
            Kéo-thả Kanban 5 cột, lọc Backlog và theo dõi tiến độ từng Milestone.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={refreshing}
            onClick={handleManualRefresh}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            title="Làm mới bảng công việc"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Làm mới</span>
          </button>
          <button
            type="button"
            onClick={handleExportTasksCsv}
            disabled={tasks.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            title="Xuất danh sách công việc hiện tại ra file Excel (.csv)"
          >
            <Download className="w-4 h-4 text-emerald-600" />
            <span className="hidden sm:inline">Xuất CSV</span>
          </button>
          {isLeader && (
            <button
              type="button"
              onClick={() => {
                if (showMilestoneForm && !editingMilestoneId) {
                  setShowMilestoneForm(false);
                } else {
                  setEditingMilestoneId(null);
                  setMsTitle('');
                  setMsDue('');
                  setMsStatus('PLANNED');
                  setShowMilestoneForm(true);
                }
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Flag className="w-4 h-4 text-indigo-600" />
              + Milestone
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowCreateTask(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700"
          >
            <Plus className="w-4 h-4" />
            Tạo công việc
          </button>
        </div>
      </div>

      {toast && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-sm text-rose-700">
          {toast}
        </div>
      )}

      {/* Leader Quick Milestone Creator / Editor */}
      {showMilestoneForm && isLeader && (
        <form
          onSubmit={handleSaveMilestone}
          className="bg-white rounded-2xl border border-indigo-200 p-4 flex flex-wrap items-end gap-3"
        >
          <div className="flex-1 min-w-[200px]">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {editingMilestoneId ? 'Chỉnh sửa tên Milestone' : 'Tên Milestone mới'}
            </label>
            <input
              type="text"
              required
              value={msTitle}
              onChange={(e) => setMsTitle(e.target.value)}
              placeholder="VD: M4 — Hoàn thiện slide bảo vệ"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Trạng thái</label>
            <select
              value={msStatus}
              onChange={(e) => setMsStatus(e.target.value as MilestoneStatus)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="PLANNED">Kế hoạch (Planned)</option>
              <option value="ACTIVE">Đang chạy (Active)</option>
              <option value="COMPLETED">Hoàn thành (Completed)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Hạn chót</label>
            <input
              type="date"
              value={msDue}
              onChange={(e) => setMsDue(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setShowMilestoneForm(false);
                setEditingMilestoneId(null);
                setMsTitle('');
                setMsDue('');
                setMsStatus('PLANNED');
              }}
              className="px-3 py-2 rounded-xl border border-slate-200 text-sm text-slate-600"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700"
            >
              {editingMilestoneId ? 'Cập nhật' : 'Lưu Milestone'}
            </button>
          </div>
        </form>
      )}

      {/* Milestones Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {milestones.map((m) => (
          <div
            key={m.id}
            onClick={() => setMilestoneFilter((cur) => (cur === m.id ? '' : m.id))}
            className={`cursor-pointer rounded-2xl p-4 border transition bg-white ${
              milestoneFilter === m.id
                ? 'border-indigo-500 ring-2 ring-indigo-100'
                : 'border-slate-200 hover:border-slate-300'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-bold text-slate-900 truncate">{m.title}</p>
              <div className="flex items-center gap-1 shrink-0">
                <span className="text-xs font-bold text-indigo-700 mr-1">{m.progressPercent}%</span>
                {isLeader && (
                  <>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleEditMilestone(m);
                      }}
                      className="p-1 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50"
                      title="Sửa Milestone"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeletingMilestone(m);
                      }}
                      className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                      title="Xóa Milestone"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
              </div>
            </div>
            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden mt-2.5">
              <div
                className="h-full bg-indigo-600 rounded-full transition-all"
                style={{ width: `${m.progressPercent}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-500 mt-2">
              <span>
                {m.doneTasks}/{m.totalTasks} hoàn thành
              </span>
              {m.dueDate && (
                <span>Hạn: {new Date(m.dueDate).toLocaleDateString('vi-VN')}</span>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Toolbar & Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative min-w-[200px] flex-1 max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Tìm công việc..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <select
            value={assigneeFilter}
            onChange={(e) => setAssigneeFilter(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-1.5 text-sm bg-white"
          >
            <option value="">Tất cả thành viên</option>
            <option value="unassigned">Chưa phân công</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as '' | TaskPriority)}
            className="rounded-xl border border-slate-200 px-3 py-1.5 text-sm bg-white"
          >
            <option value="">Tất cả ưu tiên</option>
            <option value="HIGH">Ưu tiên Cao</option>
            <option value="MEDIUM">Ưu tiên Trung bình</option>
            <option value="LOW">Ưu tiên Thấp</option>
          </select>

          {user && (
            <button
              type="button"
              onClick={() =>
                setAssigneeFilter((cur) => (cur === user.id ? '' : user.id))
              }
              className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 rounded-xl border transition ${
                assigneeFilter === user.id
                  ? 'bg-indigo-600 border-indigo-600 text-white'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              Việc của tôi
            </button>
          )}

          <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 px-2.5 py-1.5 rounded-xl border border-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={overdueOnly}
              onChange={(e) => setOverdueOnly(e.target.checked)}
              className="rounded text-rose-600"
            />
            Chỉ hiện quá hạn
          </label>
        </div>

        <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setView('kanban')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition ${
              view === 'kanban' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600'
            }`}
          >
            <KanbanSquare className="w-3.5 h-3.5" /> Kanban
          </button>
          <button
            type="button"
            onClick={() => setView('backlog')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition ${
              view === 'backlog' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600'
            }`}
          >
            <List className="w-3.5 h-3.5" /> Backlog
          </button>
        </div>
      </div>

      {tasks.length === 0 ? (
        <EmptyState
          title="Không tìm thấy công việc phù hợp"
          description="Thử xóa bộ lọc hiện tại hoặc tạo một công việc mới cho nhóm."
          action={
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setMilestoneFilter('');
                setAssigneeFilter('');
                setPriorityFilter('');
                setOverdueOnly(false);
              }}
              className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold"
            >
              Xóa bộ lọc
            </button>
          }
        />
      ) : view === 'kanban' ? (
        <KanbanBoard
          tasks={tasks}
          kanbanLabels={kanbanLabels}
          onMoveStatus={handleMoveStatus}
          onSelectTask={setSelectedTaskId}
        />
      ) : (
        <BacklogTable
          tasks={tasks}
          kanbanLabels={kanbanLabels}
          onSelectTask={setSelectedTaskId}
        />
      )}

      {showCreateTask && (
        <TaskFormModal
          milestones={milestones}
          onClose={() => setShowCreateTask(false)}
          onCreated={loadData}
        />
      )}

      {selectedTaskId && (
        <TaskDetailDrawer
          taskId={selectedTaskId}
          milestones={milestones}
          onClose={() => setSelectedTaskId(null)}
          onUpdated={loadData}
        />
      )}

      <ConfirmModal
        open={Boolean(deletingMilestone)}
        title="Xóa Milestone"
        description={`Bạn chắc chắn muốn xóa Milestone "${deletingMilestone?.title ?? ''}"? Các công việc bên trong sẽ được giữ nguyên.`}
        confirmText="Xóa Milestone"
        onConfirm={handleDeleteMilestone}
        onCancel={() => setDeletingMilestone(null)}
      />
    </div>
  );
}
