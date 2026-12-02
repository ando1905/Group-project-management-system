import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Settings,
  CheckCircle2,
  Lock,
  Plus,
  X,
  Link2,
  Copy,
  RefreshCw,
  Users,
  Trash2,
  LogOut,
  Shield,
} from 'lucide-react';
import { apiFetch } from '../api/client';
import { ConfirmModal } from '../components/common/ConfirmModal';
import { ErrorState } from '../components/common/ErrorState';
import { LoadingState } from '../components/common/LoadingState';
import { IslandSvgScene } from '../components/island/IslandSvgScene';
import { useAuth } from '../context/AuthContext';
import { copyTextSafe } from '../utils/export';
import type {
  ProjectPreset,
  ProjectType,
  RecommendedTool,
  TaskStatus,
  ToolCategory,
} from '../types';
import { TASK_STATUSES } from '../types';

export default function ProjectSettingsPage() {
  const { user, users, project, selectProject, refreshProject, refreshProjects, clearActiveProject } = useAuth();
  const navigate = useNavigate();
  const isLeader = user?.role === 'LEADER';

  const [presets, setPresets] = useState<ProjectPreset[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const [projectName, setProjectName] = useState(project?.name ?? '');
  const [projectDesc, setProjectDesc] = useState(project?.description ?? '');
  const [projectType, setProjectType] = useState<ProjectType>(project?.projectType ?? 'SOFTWARE');
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    confirmText: string;
    danger?: boolean;
    onConfirm: () => Promise<void>;
  } | null>(null);
  const [kanbanLabels, setKanbanLabels] = useState<Record<TaskStatus, string>>(
    project?.kanbanLabels ?? {
      BACKLOG: 'Backlog',
      TODO: 'To Do',
      IN_PROGRESS: 'In Progress',
      IN_REVIEW: 'Review',
      DONE: 'Done',
    }
  );
  const [recommendedTools, setRecommendedTools] = useState<RecommendedTool[]>(
    project?.recommendedTools ?? []
  );
  const [aiContextNote, setAiContextNote] = useState(project?.aiContextNote ?? '');
  const [reminderLeadDays, setReminderLeadDays] = useState(project?.reminderLeadDays ?? 3);

  const [newToolName, setNewToolName] = useState('');
  const [newToolCat, setNewToolCat] = useState<ToolCategory>('AI');
  const [copiedInvite, setCopiedInvite] = useState(false);

  const inviteUrl = project?.inviteCode
    ? `${window.location.origin}/join/${project.inviteCode}`
    : '';

  const handleCopyInvite = async () => {
    if (!inviteUrl) return;
    const ok = await copyTextSafe(inviteUrl);
    if (ok) {
      setCopiedInvite(true);
      setTimeout(() => setCopiedInvite(false), 2500);
    } else {
      setActionError('Trình duyệt không cho phép copy tự động — bạn hãy chọn và copy thủ công đường link phía trên.');
    }
  };

  const handleRegenerateInvite = () => {
    if (!project || !isLeader) return;
    setConfirmState({
      title: 'Tạo lại link mời dự án',
      description: 'Tạo lại link mời mới? Link mời cũ sẽ ngừng hoạt động ngay lập tức.',
      confirmText: 'Tạo link mới',
      danger: false,
      onConfirm: async () => {
        await apiFetch(`/api/projects/${project.id}/regenerate-invite`, { method: 'POST' });
        await refreshProject();
        setSavedMsg('Đã tạo link mời dự án mới thành công!');
        setTimeout(() => setSavedMsg(null), 3500);
      },
    });
  };

  const handleToggleMemberRole = async (memberId: string, currentRole: 'LEADER' | 'MEMBER') => {
    if (!project || !isLeader) return;
    const nextRole = currentRole === 'LEADER' ? 'MEMBER' : 'LEADER';
    setActionError(null);
    try {
      await apiFetch(`/api/projects/${project.id}/members/${memberId}`, {
        method: 'PATCH',
        body: JSON.stringify({ role: nextRole }),
      });
      await selectProject(project.id);
      setSavedMsg('Đã cập nhật vai trò thành viên thành công!');
      setTimeout(() => setSavedMsg(null), 3000);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Không thể đổi vai trò');
    }
  };

  const handleRemoveMember = (memberId: string, memberName: string) => {
    if (!project || !isLeader) return;
    setConfirmState({
      title: 'Xóa thành viên khỏi dự án',
      description: `Bạn chắc chắn muốn xóa "${memberName}" khỏi dự án? Các công việc đang giao cho họ sẽ chuyển về Chưa phân công.`,
      confirmText: 'Xóa thành viên',
      danger: true,
      onConfirm: async () => {
        setActionError(null);
        try {
          await apiFetch(`/api/projects/${project.id}/members/${memberId}`, {
            method: 'DELETE',
          });
          await selectProject(project.id);
          setSavedMsg(`Đã xóa ${memberName} khỏi dự án.`);
          setTimeout(() => setSavedMsg(null), 3000);
        } catch (err) {
          setActionError(err instanceof Error ? err.message : 'Không thể xóa thành viên');
        }
      },
    });
  };

  const handleLeaveProject = () => {
    if (!project) return;
    setConfirmState({
      title: 'Rời khỏi dự án',
      description: `Bạn chắc chắn muốn rời khỏi dự án "${project.name}"?`,
      confirmText: 'Rời dự án',
      danger: true,
      onConfirm: async () => {
        setActionError(null);
        try {
          await apiFetch(`/api/projects/${project.id}/leave`, { method: 'POST' });
          clearActiveProject();
          await refreshProjects();
          navigate('/projects', { replace: true });
        } catch (err) {
          setActionError(err instanceof Error ? err.message : 'Không thể rời dự án');
        }
      },
    });
  };

  const handleDeleteProject = () => {
    if (!project || !isLeader) return;
    setConfirmState({
      title: 'Xóa vĩnh viễn dự án',
      description: `XÓA VĨNH VIỄN dự án "${project.name}" cùng toàn bộ task, milestone, nội quy, đánh giá và báo cáo? Thao tác này không thể hoàn tác.`,
      confirmText: 'Xóa dự án',
      danger: true,
      onConfirm: async () => {
        setActionError(null);
        try {
          await apiFetch(`/api/projects/${project.id}`, { method: 'DELETE' });
          clearActiveProject();
          await refreshProjects();
          navigate('/projects', { replace: true });
        } catch (err) {
          setActionError(err instanceof Error ? err.message : 'Không thể xóa dự án');
        }
      },
    });
  };

  useEffect(() => {
    apiFetch<ProjectPreset[]>('/api/project/presets')
      .then(setPresets)
      .catch((err) => setLoadError(err instanceof Error ? err.message : 'Không thể tải danh sách mẫu'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (project) {
      setProjectName(project.name);
      setProjectDesc(project.description);
      setProjectType(project.projectType);
      setKanbanLabels(project.kanbanLabels);
      setRecommendedTools(project.recommendedTools);
      setAiContextNote(project.aiContextNote);
      setReminderLeadDays(project.reminderLeadDays);
    }
  }, [project]);

  const handleSelectPreset = (preset: ProjectPreset) => {
    if (!isLeader) return;
    setProjectType(preset.type);
    setKanbanLabels(preset.kanbanLabels);
    setRecommendedTools(preset.recommendedTools);
    setAiContextNote(preset.aiContextNote);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!isLeader) return;
    setActionError(null);
    setSavedMsg(null);
    try {
      await apiFetch('/api/project', {
        method: 'PATCH',
        body: JSON.stringify({
          name: projectName.trim() || project?.name,
          description: projectDesc,
          projectType,
          kanbanLabels,
          recommendedTools,
          aiContextNote,
          reminderLeadDays,
        }),
      });
      await refreshProject();
      setSavedMsg('Đã lưu cấu hình dự án & cập nhật nhãn Kanban, công cụ gợi ý thành công!');
      setTimeout(() => setSavedMsg(null), 4000);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Lưu cấu hình thất bại');
    }
  };

  const addTool = () => {
    if (!newToolName.trim()) return;
    setRecommendedTools((prev) => [
      ...prev,
      { name: newToolName.trim(), category: newToolCat },
    ]);
    setNewToolName('');
  };

  if (loading) return <LoadingState label="Đang tải cấu hình dự án..." />;
  if (loadError) return <ErrorState message={loadError} />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Settings className="w-6 h-6 text-indigo-600" />
            Cài đặt Dự án & Loại Đồ án (Preset)
          </h1>
          <p className="text-sm text-slate-500">
            Chọn loại đồ án phù hợp để hệ thống gợi ý nhãn cột Kanban, công cụ, nội quy và ngữ cảnh AI — đổi mẫu không làm mất task hiện có.
          </p>
        </div>
      </div>

      {!isLeader && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 flex items-center gap-2.5 text-sm text-amber-900">
          <Lock className="w-4 h-4 shrink-0" />
          Chỉ <strong>Nhóm trưởng</strong> mới có quyền chỉnh sửa loại dự án và cấu hình quy trình. Bạn đang xem ở chế độ chỉ đọc.
        </div>
      )}

      {actionError && (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 flex items-center justify-between gap-2 text-sm text-rose-700">
          <span>{actionError}</span>
          <button type="button" onClick={() => setActionError(null)} className="text-rose-500 hover:text-rose-700">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {savedMsg && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 flex items-center gap-2 text-sm text-emerald-800">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {savedMsg}
        </div>
      )}

      {/* Project Invite Link Box */}
      {inviteUrl && (
        <div className="bg-white rounded-2xl border border-indigo-200 p-5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Link2 className="w-4 h-4 text-indigo-600" />
                Link mời thành viên tham gia dự án
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Chia sẻ đường link này (hoặc mã <strong>{project?.inviteCode}</strong>) để thành viên dán vào mục Tham gia dự án.
              </p>
            </div>
            {isLeader && (
              <button
                type="button"
                onClick={handleRegenerateInvite}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-indigo-700 px-2.5 py-1.5 rounded-lg border border-slate-200"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Tạo lại link
              </button>
            )}
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              readOnly
              value={inviteUrl}
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-mono text-slate-700"
            />
            <button
              type="button"
              onClick={handleCopyInvite}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shrink-0"
            >
              {copiedInvite ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" /> Đã copy
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" /> Copy Link mời
                </>
              )}
            </button>
          </div>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* Project Basic Info (Name & Description) */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900">Thông tin chung của dự án</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tên dự án *
              </label>
              <input
                type="text"
                required
                disabled={!isLeader}
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Mô tả dự án
              </label>
              <input
                type="text"
                disabled={!isLeader}
                value={projectDesc}
                onChange={(e) => setProjectDesc(e.target.value)}
                placeholder="Mục tiêu, môn học hoặc ghi chú chung của đồ án..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
              />
            </div>
          </div>
        </div>

        {/* Live 2.5D Island Preview for Selected Project Type */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">
              Xem trước Đảo Tiến Độ 2.5D theo Loại dự án đang chọn
            </h2>
            <span className="text-xs text-slate-500">Tự đổi giao diện đảo khi bạn chọn Preset bên dưới</span>
          </div>
          <IslandSvgScene
            size="md"
            percent={85}
            weather="SUNNY"
            overdueCount={0}
            projectType={projectType}
            showThemeBadge
          />
        </div>

        {/* Preset Selector Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {presets.map((p) => {
            const active = projectType === p.type;
            return (
              <button
                key={p.type}
                type="button"
                disabled={!isLeader}
                onClick={() => handleSelectPreset(p)}
                className={`text-left rounded-2xl p-5 border transition bg-white disabled:cursor-default ${
                  active
                    ? 'border-indigo-600 ring-2 ring-indigo-100'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-base font-bold text-slate-900">{p.label}</span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      active ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {p.type}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1">{p.description}</p>
                <div className="flex flex-wrap gap-1 mt-3">
                  {TASK_STATUSES.map((s) => (
                    <span
                      key={s}
                      className="text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium"
                    >
                      {p.kanbanLabels[s]}
                    </span>
                  ))}
                </div>
              </button>
            );
          })}
        </div>

        {/* Custom / Editable Configuration Details */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-5">
          <h2 className="text-sm font-bold text-slate-900">
            Tùy chỉnh nhãn 5 cột Kanban, công cụ gợi ý & ngưỡng nhắc Deadline
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
            {TASK_STATUSES.map((s) => (
              <div key={s}>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  {s}
                </label>
                <input
                  type="text"
                  disabled={!isLeader}
                  value={kanbanLabels[s]}
                  onChange={(e) =>
                    setKanbanLabels((prev) => ({ ...prev, [s]: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs disabled:bg-slate-100"
                />
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700">
              Danh sách công cụ gợi ý (hiển thị trong Nhật ký công cụ của Task)
            </label>
            <div className="flex flex-wrap gap-2">
              {recommendedTools.map((t, idx) => (
                <span
                  key={`${t.name}-${idx}`}
                  className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-800 border border-indigo-200"
                >
                  {t.name} <span className="text-[10px] opacity-70">({t.category})</span>
                  {isLeader && (
                    <button
                      type="button"
                      onClick={() =>
                        setRecommendedTools((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="hover:text-rose-600"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </span>
              ))}
            </div>
            {isLeader && (
              <div className="flex gap-2 max-w-md pt-1">
                <input
                  type="text"
                  placeholder="Thêm tên công cụ..."
                  value={newToolName}
                  onChange={(e) => setNewToolName(e.target.value)}
                  className="flex-1 rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
                />
                <select
                  value={newToolCat}
                  onChange={(e) => setNewToolCat(e.target.value as ToolCategory)}
                  className="rounded-xl border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
                >
                  <option value="AI">AI</option>
                  <option value="DEV">Dev</option>
                  <option value="DESIGN">Design</option>
                  <option value="RESEARCH">Research</option>
                  <option value="OTHER">Khác</option>
                </select>
                <button
                  type="button"
                  onClick={addTool}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" /> Thêm
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Ngữ cảnh gửi kèm cho Báo cáo tiến độ AI
              </label>
              <textarea
                rows={2}
                disabled={!isLeader}
                value={aiContextNote}
                onChange={(e) => setAiContextNote(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs disabled:bg-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Ngưỡng nhắc trước Deadline (ngày)
              </label>
              <input
                type="number"
                min={1}
                max={30}
                disabled={!isLeader}
                value={reminderLeadDays}
                onChange={(e) => setReminderLeadDays(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
              />
              <p className="text-[11px] text-slate-400 mt-1">
                Dùng chung cho Lịch Deadline, Chuông nhắc & Báo cáo AI.
              </p>
            </div>
          </div>

          {isLeader && (
            <div className="flex justify-end">
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700"
              >
                Lưu cài đặt dự án
              </button>
            </div>
          )}
        </div>
      </form>

      {/* Member Management Section */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <Users className="w-4 h-4 text-indigo-600" />
              Thành viên trong dự án ({users.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Nhóm trưởng có thể chuyển quyền Nhóm trưởng hoặc xóa thành viên khỏi dự án.
            </p>
          </div>
        </div>

        <div className="divide-y divide-slate-100">
          {users.map((m) => (
            <div key={m.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-9 h-9 rounded-full text-white text-xs font-bold flex items-center justify-center shrink-0"
                  style={{ backgroundColor: m.avatarColor }}
                >
                  {m.name.slice(0, 1)}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {m.name} {m.id === user?.id ? '(Bạn)' : ''}
                    </p>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        m.role === 'LEADER'
                          ? 'bg-indigo-100 text-indigo-700'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {m.role === 'LEADER' ? 'NHÓM TRƯỞNG' : 'THÀNH VIÊN'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 truncate">
                    {m.email} • {m.jobTitle}
                  </p>
                </div>
              </div>

              {isLeader && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleToggleMemberRole(m.id, m.role)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:border-indigo-300 text-xs font-medium text-slate-700 hover:text-indigo-700"
                  >
                    <Shield className="w-3.5 h-3.5" />
                    {m.role === 'LEADER' ? 'Hạ xuống Thành viên' : 'Nâng làm Nhóm trưởng'}
                  </button>
                  {m.id !== user?.id && (
                    <button
                      type="button"
                      onClick={() => handleRemoveMember(m.id, m.name)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                      title="Xóa khỏi dự án"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Danger Zone: Leave / Delete Project */}
      <div className="bg-white rounded-2xl border border-rose-200 p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-rose-900">Vùng thao tác nhạy cảm</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Rời khỏi dự án (nếu bạn là Nhóm trưởng duy nhất, cần chuyển quyền trước) hoặc xóa vĩnh viễn dự án.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleLeaveProject}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-300 text-rose-700 text-xs font-semibold hover:bg-rose-50"
          >
            <LogOut className="w-3.5 h-3.5" /> Rời dự án
          </button>
          {isLeader && (
            <button
              type="button"
              onClick={handleDeleteProject}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
            >
              <Trash2 className="w-3.5 h-3.5" /> Xóa dự án
            </button>
          )}
        </div>
      </div>

      <ConfirmModal
        open={Boolean(confirmState)}
        title={confirmState?.title ?? ''}
        description={confirmState?.description ?? ''}
        confirmText={confirmState?.confirmText ?? 'Xác nhận'}
        danger={confirmState?.danger ?? true}
        onConfirm={async () => {
          const fn = confirmState?.onConfirm;
          setConfirmState(null);
          if (fn) await fn();
        }}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}
