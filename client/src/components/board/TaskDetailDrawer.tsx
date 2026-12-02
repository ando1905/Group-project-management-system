import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  X,
  MessageSquare,
  Wrench,
  BellRing,
  Trash2,
  Send,
  Plus,
  Pencil,
  Check,
  CheckSquare,
} from 'lucide-react';
import { apiFetch } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { ConfirmModal } from '../common/ConfirmModal';
import { LinkifiedText } from '../common/LinkifiedText';
import type {
  MilestoneItem,
  TaskDetail,
  TaskPriority,
  TaskStatus,
  ToolCategory,
} from '../../types';
import { TASK_STATUSES } from '../../types';

export function TaskDetailDrawer({
  taskId,
  milestones,
  onClose,
  onUpdated,
}: {
  taskId: string;
  milestones: MilestoneItem[];
  onClose: () => void;
  onUpdated: () => void;
}) {
  const { user, users, project } = useAuth();
  const isLeader = user?.role === 'LEADER';

  const [task, setTask] = useState<TaskDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Comment state
  const [commentText, setCommentText] = useState('');

  // Tool usage state
  const [toolName, setToolName] = useState('');
  const [toolCategory, setToolCategory] = useState<ToolCategory>('AI');
  const [toolPurpose, setToolPurpose] = useState('');
  const [toolResultNote, setToolResultNote] = useState('');

  // Manual reminder state (Leader)
  const [remindOpen, setRemindOpen] = useState(false);
  const [remindMsg, setRemindMsg] = useState('');

  // Inline title & description edit
  const [editingContent, setEditingContent] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');

  // Subtask & Delete confirmation state
  const [subtaskText, setSubtaskText] = useState('');
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const loadTask = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<TaskDetail>(`/api/tasks/${taskId}`);
      setTask(data);
      setEditTitle(data.title);
      setEditDescription(data.description);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải chi tiết công việc');
    } finally {
      setLoading(false);
    }
  }, [taskId]);

  useEffect(() => {
    loadTask();
  }, [loadTask]);

  const canModify =
    task &&
    (isLeader || task.assigneeId === user?.id || task.createdById === user?.id);

  const patchTask = async (payload: Record<string, unknown>) => {
    setError(null);
    try {
      const updated = await apiFetch<TaskDetail>(`/api/tasks/${taskId}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      setTask(updated);
      onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cập nhật thất bại');
    }
  };

  const handleAddComment = async (e: FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    try {
      await apiFetch(`/api/tasks/${taskId}/comments`, {
        method: 'POST',
        body: JSON.stringify({ content: commentText.trim() }),
      });
      setCommentText('');
      await loadTask();
      onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể gửi bình luận');
    }
  };

  const handleAddTool = async (e: FormEvent) => {
    e.preventDefault();
    if (!toolName.trim() || !toolPurpose.trim()) return;
    try {
      await apiFetch(`/api/tasks/${taskId}/tools`, {
        method: 'POST',
        body: JSON.stringify({
          toolName: toolName.trim(),
          category: toolCategory,
          purpose: toolPurpose.trim(),
          resultNote: toolResultNote.trim() || null,
        }),
      });
      setToolName('');
      setToolPurpose('');
      setToolResultNote('');
      await loadTask();
      onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể ghi nhận công cụ');
    }
  };

  const handleDeleteTool = async (usageId: string) => {
    try {
      await apiFetch(`/api/tasks/${taskId}/tools/${usageId}`, { method: 'DELETE' });
      await loadTask();
      onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xóa bản ghi công cụ');
    }
  };

  const handleSendReminder = async (e: FormEvent) => {
    e.preventDefault();
    if (!task?.assigneeId || !remindMsg.trim()) return;
    try {
      await apiFetch('/api/reminders', {
        method: 'POST',
        body: JSON.stringify({
          taskId: task.id,
          recipientId: task.assigneeId,
          message: remindMsg.trim(),
        }),
      });
      setRemindMsg('');
      setRemindOpen(false);
      setFeedback(`Đã gửi nhắc nhở tới ${task.assignee?.name}`);
      setTimeout(() => setFeedback(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể gửi nhắc nhở');
    }
  };

  const handleAddSubtask = async (e: FormEvent) => {
    e.preventDefault();
    if (!subtaskText.trim()) return;
    try {
      await apiFetch(`/api/tasks/${taskId}/subtasks`, {
        method: 'POST',
        body: JSON.stringify({ title: subtaskText.trim() }),
      });
      setSubtaskText('');
      await loadTask();
      onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể thêm việc con');
    }
  };

  const handleToggleSubtask = async (subtaskId: string, isDone: boolean) => {
    try {
      await apiFetch(`/api/tasks/${taskId}/subtasks/${subtaskId}`, {
        method: 'PATCH',
        body: JSON.stringify({ isDone: !isDone }),
      });
      await loadTask();
      onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật việc con');
    }
  };

  const handleDeleteSubtask = async (subtaskId: string) => {
    try {
      await apiFetch(`/api/tasks/${taskId}/subtasks/${subtaskId}`, { method: 'DELETE' });
      await loadTask();
      onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xóa việc con');
    }
  };

  const handleDeleteTask = async () => {
    setConfirmDeleteOpen(false);
    try {
      await apiFetch(`/api/tasks/${taskId}`, { method: 'DELETE' });
      onUpdated();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xóa công việc');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40">
      <div className="w-full max-w-xl bg-white h-full shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900 truncate">
            {task?.title ?? 'Chi tiết công việc'}
          </h2>
          <div className="flex items-center gap-1.5">
            {isLeader && task?.assigneeId && (
              <button
                type="button"
                onClick={() => {
                  setRemindOpen((v) => !v);
                  if (!remindMsg) {
                    setRemindMsg(`Nhắc tiến độ task "${task.title}" — nhớ cập nhật sớm nhé!`);
                  }
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-xs font-medium hover:bg-amber-100"
              >
                <BellRing className="w-3.5 h-3.5" />
                Gửi nhắc nhở
              </button>
            )}
            {isLeader && task && (
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(true)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                title="Xóa công việc"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {loading ? (
            <p className="text-sm text-slate-500">Đang tải chi tiết...</p>
          ) : !task ? (
            <p className="text-sm text-rose-600">{error ?? 'Không tìm thấy công việc'}</p>
          ) : (
            <>
              {error && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
                  {error}
                </div>
              )}
              {feedback && (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-700">
                  {feedback}
                </div>
              )}

              {/* Leader Quick Reminder Form */}
              {remindOpen && task.assignee && (
                <form
                  onSubmit={handleSendReminder}
                  className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 space-y-2"
                >
                  <p className="text-xs font-semibold text-amber-900">
                    Gửi lời nhắc trực tiếp tới {task.assignee.name}
                  </p>
                  <textarea
                    rows={2}
                    required
                    value={remindMsg}
                    onChange={(e) => setRemindMsg(e.target.value)}
                    className="w-full rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setRemindOpen(false)}
                      className="text-xs text-slate-600 px-2.5 py-1"
                    >
                      Hủy
                    </button>
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg bg-amber-600 text-white hover:bg-amber-700"
                    >
                      <Send className="w-3 h-3" /> Gửi ngay
                    </button>
                  </div>
                </form>
              )}

              {/* Metadata Controls */}
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-500 mb-1">Trạng thái</label>
                  <select
                    disabled={!canModify}
                    value={task.status}
                    onChange={(e) => patchTask({ status: e.target.value as TaskStatus })}
                    className="w-full rounded-xl border border-slate-300 px-2.5 py-2 bg-white disabled:bg-slate-100"
                  >
                    {TASK_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {project?.kanbanLabels[s] ?? s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-500 mb-1">Độ ưu tiên</label>
                  <select
                    disabled={!canModify}
                    value={task.priority}
                    onChange={(e) => patchTask({ priority: e.target.value as TaskPriority })}
                    className="w-full rounded-xl border border-slate-300 px-2.5 py-2 bg-white disabled:bg-slate-100"
                  >
                    <option value="HIGH">Cao (High)</option>
                    <option value="MEDIUM">Trung bình (Medium)</option>
                    <option value="LOW">Thấp (Low)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-500 mb-1">Người phụ trách</label>
                  <div className="flex gap-1.5">
                    <select
                      disabled={!isLeader}
                      value={task.assigneeId ?? ''}
                      onChange={(e) => patchTask({ assigneeId: e.target.value || null })}
                      className="w-full rounded-xl border border-slate-300 px-2.5 py-2 bg-white disabled:bg-slate-100"
                    >
                      <option value="">Chưa phân công</option>
                      {users.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name}
                        </option>
                      ))}
                    </select>
                    {!isLeader && !task.assigneeId && (
                      <button
                        type="button"
                        onClick={() => patchTask({ assigneeId: user?.id })}
                        className="shrink-0 px-2.5 py-1.5 rounded-xl bg-indigo-600 text-white font-medium hover:bg-indigo-700"
                      >
                        Tự nhận
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-500 mb-1">Hạn hoàn thành</label>
                  <input
                    type="date"
                    disabled={!canModify}
                    value={task.dueDate ? task.dueDate.slice(0, 10) : ''}
                    onChange={(e) =>
                      patchTask({
                        dueDate: e.target.value
                          ? new Date(`${e.target.value}T17:00:00`).toISOString()
                          : null,
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 px-2.5 py-2 bg-white disabled:bg-slate-100"
                  />
                </div>

                <div className="col-span-2">
                  <label className="block font-semibold text-slate-500 mb-1">Milestone</label>
                  <select
                    disabled={!isLeader}
                    value={task.milestoneId ?? ''}
                    onChange={(e) => patchTask({ milestoneId: e.target.value || null })}
                    className="w-full rounded-xl border border-slate-300 px-2.5 py-2 bg-white disabled:bg-slate-100"
                  >
                    <option value="">Không gắn Milestone</option>
                    {milestones.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Title & Description (Editable for Leader/Owner) */}
              {editingContent && canModify ? (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!editTitle.trim()) return;
                    await patchTask({
                      title: editTitle.trim(),
                      description: editDescription,
                    });
                    setEditingContent(false);
                  }}
                  className="rounded-xl bg-indigo-50/50 border border-indigo-200 p-3.5 space-y-2.5"
                >
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Tiêu đề công việc
                    </label>
                    <input
                      type="text"
                      required
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Mô tả (hỗ trợ dán link URL)
                    </label>
                    <textarea
                      rows={3}
                      value={editDescription}
                      onChange={(e) => setEditDescription(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditTitle(task.title);
                        setEditDescription(task.description);
                        setEditingContent(false);
                      }}
                      className="text-xs text-slate-600 px-2.5 py-1"
                    >
                      Hủy
                    </button>
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700"
                    >
                      <Check className="w-3.5 h-3.5" /> Lưu thay đổi
                    </button>
                  </div>
                </form>
              ) : (
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase text-slate-400">
                      Mô tả công việc
                    </span>
                    {canModify && (
                      <button
                        type="button"
                        onClick={() => setEditingContent(true)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                      >
                        <Pencil className="w-3 h-3" /> Sửa tiêu đề / mô tả
                      </button>
                    )}
                  </div>
                  <div className="text-sm text-slate-700 whitespace-pre-wrap break-words">
                    {task.description ? (
                      <LinkifiedText text={task.description} />
                    ) : (
                      <span className="text-slate-400 italic text-xs">Chưa có mô tả.</span>
                    )}
                  </div>
                </div>
              )}

              {/* Subtasks Checklist Section */}
              <section className="space-y-3 border-t border-slate-200 pt-5">
                {(() => {
                  const total = task.subtasks?.length ?? 0;
                  const done = task.subtasks?.filter((s) => s.isDone).length ?? 0;
                  const pct = total === 0 ? 0 : Math.round((done / total) * 100);
                  return (
                    <>
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                          <CheckSquare className="w-4 h-4 text-indigo-600" />
                          Checklist việc con ({done}/{total})
                        </h3>
                        {total > 0 && (
                          <span className="text-xs font-bold text-indigo-700">{pct}%</span>
                        )}
                      </div>
                      {total > 0 && (
                        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-emerald-500 rounded-full transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      )}
                    </>
                  );
                })()}

                <div className="space-y-1.5">
                  {(task.subtasks ?? []).map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white"
                    >
                      <label className="flex items-center gap-2 flex-1 min-w-0 cursor-pointer">
                        <input
                          type="checkbox"
                          disabled={!canModify}
                          checked={s.isDone}
                          onChange={() => handleToggleSubtask(s.id, s.isDone)}
                          className="rounded text-emerald-600"
                        />
                        <span
                          className={`truncate ${
                            s.isDone ? 'line-through text-slate-400' : 'text-slate-800'
                          }`}
                        >
                          {s.title}
                        </span>
                      </label>
                      {canModify && (
                        <button
                          type="button"
                          onClick={() => handleDeleteSubtask(s.id)}
                          className="text-slate-400 hover:text-rose-600"
                          title="Xóa việc con"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {canModify && (
                  <form onSubmit={handleAddSubtask} className="flex gap-2">
                    <input
                      type="text"
                      placeholder="+ Thêm việc con..."
                      value={subtaskText}
                      onChange={(e) => setSubtaskText(e.target.value)}
                      className="flex-1 rounded-xl border border-slate-300 px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700"
                    >
                      Thêm
                    </button>
                  </form>
                )}
              </section>

              {/* Tool Usage Section */}
              <section className="space-y-3 border-t border-slate-200 pt-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                    <Wrench className="w-4 h-4 text-indigo-600" />
                    Nhật ký công cụ & mục đích sử dụng ({task.toolUsages.length})
                  </h3>
                </div>

                {task.toolUsages.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Chưa có công cụ nào được khai báo trên công việc này.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {task.toolUsages.map((u) => (
                      <div
                        key={u.id}
                        className="rounded-xl border border-slate-200 p-3 text-xs space-y-1 bg-white"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900">{u.toolName}</span>
                            <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-semibold text-[10px]">
                              {u.category}
                            </span>
                            <span className="text-slate-400">bởi {u.user.name}</span>
                          </div>
                          {(isLeader || u.user.id === user?.id) && (
                            <button
                              type="button"
                              onClick={() => handleDeleteTool(u.id)}
                              className="text-slate-400 hover:text-rose-600"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        <p className="text-slate-700">
                          <strong>Mục đích:</strong> {u.purpose}
                        </p>
                        {u.resultNote && (
                          <p className="text-slate-500">
                            <strong>Kết quả:</strong> <LinkifiedText text={u.resultNote} />
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {canModify && (
                  <form
                    onSubmit={handleAddTool}
                    className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2.5"
                  >
                    <p className="text-xs font-semibold text-slate-700">
                      + Khai báo công cụ đã dùng
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {(project?.recommendedTools ?? []).slice(0, 6).map((rt) => (
                        <button
                          key={rt.name}
                          type="button"
                          onClick={() => {
                            setToolName(rt.name);
                            setToolCategory(rt.category);
                          }}
                          className="text-[11px] px-2 py-0.5 rounded-full bg-white border border-slate-200 hover:border-indigo-400 text-slate-600"
                        >
                          {rt.name}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <input
                        type="text"
                        required
                        placeholder="Tên công cụ (VD: Gemini)"
                        value={toolName}
                        onChange={(e) => setToolName(e.target.value)}
                        className="col-span-2 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      />
                      <select
                        value={toolCategory}
                        onChange={(e) => setToolCategory(e.target.value as ToolCategory)}
                        className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                      >
                        <option value="AI">AI</option>
                        <option value="DEV">Dev</option>
                        <option value="DESIGN">Design</option>
                        <option value="RESEARCH">Research</option>
                        <option value="OTHER">Khác</option>
                      </select>
                    </div>
                    <input
                      type="text"
                      required
                      placeholder="Mục đích sử dụng * (VD: Sinh khung API, vẽ wireframe...)"
                      value={toolPurpose}
                      onChange={(e) => setToolPurpose(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Ghi chú kết quả / Link minh chứng (tùy chọn)"
                      value={toolResultNote}
                      onChange={(e) => setToolResultNote(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700"
                    >
                      <Plus className="w-3.5 h-3.5" /> Lưu Nhật ký công cụ
                    </button>
                  </form>
                )}
              </section>

              {/* Comments Section */}
              <section className="space-y-3 border-t border-slate-200 pt-5">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <MessageSquare className="w-4 h-4 text-indigo-600" />
                  Bình luận ({task.comments.length})
                </h3>

                <div className="space-y-2.5">
                  {task.comments.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-xl border border-slate-200 p-3 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-900">{c.author.name}</span>
                        <span className="text-[11px] text-slate-400">
                          {new Date(c.createdAt).toLocaleString('vi-VN')}
                        </span>
                      </div>
                      <p className="text-slate-700 whitespace-pre-wrap break-words">
                        <LinkifiedText text={c.content} />
                      </p>
                    </div>
                  ))}
                </div>

                <form onSubmit={handleAddComment} className="flex gap-2">
                  <input
                    type="text"
                    required
                    placeholder="Viết bình luận hoặc dán link PR/tài liệu..."
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
                  >
                    Gửi
                  </button>
                </form>
              </section>
            </>
          )}
        </div>
      </div>

      <ConfirmModal
        open={confirmDeleteOpen}
        title="Xóa công việc"
        description={`Bạn chắc chắn muốn xóa công việc "${task?.title ?? ''}"? Thao tác này không thể hoàn tác.`}
        confirmText="Xóa công việc"
        onConfirm={handleDeleteTask}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
  );
}
