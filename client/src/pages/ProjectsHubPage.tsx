import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus,
  Link2,
  FolderKanban,
  Users,
  ArrowRight,
  Copy,
  CheckCircle2,
  LogOut,
  X,
} from 'lucide-react';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type { ProjectConfig, ProjectPreset, ProjectType } from '../types';

export default function ProjectsHubPage() {
  const { user, projects, selectProject, refreshProjects, logout } = useAuth();
  const navigate = useNavigate();

  const [presets, setPresets] = useState<ProjectPreset[]>([]);
  const [joinInput, setJoinInput] = useState('');
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);

  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newType, setNewType] = useState<ProjectType>('SOFTWARE');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    refreshProjects().catch(() => {});
    apiFetch<ProjectPreset[]>('/api/project/presets')
      .then(setPresets)
      .catch(() => {});
  }, [refreshProjects]);

  const buildInviteUrl = (code: string) => `${window.location.origin}/join/${code}`;

  const handleOpenProject = async (projectId: string) => {
    await selectProject(projectId);
    navigate('/dashboard');
  };

  const handleJoin = async (e: FormEvent) => {
    e.preventDefault();
    if (!joinInput.trim()) return;
    setJoining(true);
    setJoinError(null);
    try {
      const res = await apiFetch<{ project: ProjectConfig }>('/api/projects/join', {
        method: 'POST',
        body: JSON.stringify({ inviteCodeOrLink: joinInput.trim() }),
      });
      setJoinInput('');
      await selectProject(res.project.id);
      navigate('/dashboard');
    } catch (err) {
      setJoinError(err instanceof Error ? err.message : 'Không thể tham gia dự án');
    } finally {
      setJoining(false);
    }
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setCreating(true);
    setCreateError(null);
    try {
      const created = await apiFetch<ProjectConfig>('/api/projects', {
        method: 'POST',
        body: JSON.stringify({
          name: newName.trim(),
          description: newDesc.trim(),
          projectType: newType,
        }),
      });
      setNewName('');
      setNewDesc('');
      setShowCreate(false);
      await selectProject(created.id);
      navigate('/dashboard');
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Không thể tạo dự án');
    } finally {
      setCreating(false);
    }
  };

  const handleCopyInvite = async (projectId: string, code: string) => {
    await navigator.clipboard.writeText(buildInviteUrl(code));
    setCopiedId(projectId);
    setTimeout(() => setCopiedId(null), 2500);
  };

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top Bar */}
      <header className="bg-white border-b border-slate-200 px-6 h-16 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white font-bold flex items-center justify-center">
            GP
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900">GPMS — Không gian Đồ án Nhóm</p>
            <p className="text-xs text-slate-500">Chọn dự án đang tham gia hoặc tạo / tham gia bằng link</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/profile')}
            className="flex items-center gap-2 rounded-xl px-2 py-1 hover:bg-slate-100 transition text-left"
            title="Chỉnh sửa Hồ sơ cá nhân"
          >
            <div
              className="w-8 h-8 rounded-full text-white text-xs font-bold flex items-center justify-center"
              style={{ backgroundColor: user?.avatarColor ?? '#4F46E5' }}
            >
              {user?.name?.slice(0, 1)}
            </div>
            <div className="hidden sm:block leading-tight">
              <p className="text-xs font-semibold text-slate-900">{user?.name}</p>
              <p className="text-[11px] text-slate-500">Hồ sơ cá nhân</p>
            </div>
          </button>
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-700"
          >
            <LogOut className="w-3.5 h-3.5" /> Đăng xuất
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-6 space-y-6">
        {/* Join by Link / Code Card */}
        <div className="bg-white rounded-2xl border border-indigo-200 p-5 shadow-sm space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Link2 className="w-4 h-4 text-indigo-600" />
                Tham gia dự án bằng Link dự án (hoặc Mã mời)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Dán đường link dự án do Nhóm trưởng chia sẻ (VD: <code>{window.location.origin}/join/NHOM04IT</code>) hoặc nhập mã 8 ký tự.
              </p>
            </div>
          </div>

          <form onSubmit={handleJoin} className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              required
              placeholder="Dán link dự án hoặc nhập mã mời..."
              value={joinInput}
              onChange={(e) => setJoinInput(e.target.value)}
              className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <button
              type="submit"
              disabled={joining}
              className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-semibold shrink-0"
            >
              {joining ? 'Đang tham gia...' : 'Tham gia dự án'}
            </button>
          </form>

          {joinError && (
            <p className="text-xs text-rose-600 font-medium">{joinError}</p>
          )}
        </div>

        {/* My Projects Section */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <FolderKanban className="w-5 h-5 text-indigo-600" />
              Các dự án bạn đang tham gia ({projects.length})
            </h1>
            <button
              type="button"
              onClick={() => setShowCreate(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-sm"
            >
              <Plus className="w-4 h-4" /> Tạo dự án mới
            </button>
          </div>

          {projects.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center space-y-3">
              <p className="text-base font-semibold text-slate-800">
                Bạn chưa tham gia dự án nào
              </p>
              <p className="text-sm text-slate-500 max-w-md mx-auto">
                Hãy bấm <strong>Tạo dự án mới</strong> để làm Nhóm trưởng và nhận link mời chia sẻ cho nhóm, hoặc dán link dự án của nhóm bạn vào ô phía trên.
              </p>
              <button
                type="button"
                onClick={() => setShowCreate(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700"
              >
                <Plus className="w-4 h-4" /> Tạo dự án đầu tiên
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {projects.map((p) => (
                <div
                  key={p.id}
                  className="bg-white rounded-2xl border border-slate-200 hover:border-indigo-300 p-5 flex flex-col justify-between gap-4 shadow-sm transition"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-base font-bold text-slate-900">{p.name}</h3>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                          p.myRole === 'LEADER'
                            ? 'bg-indigo-100 text-indigo-700'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {p.myRole === 'LEADER' ? 'NHÓM TRƯỞNG' : 'THÀNH VIÊN'}
                      </span>
                    </div>

                    {p.description && (
                      <p className="text-xs text-slate-500 line-clamp-2">{p.description}</p>
                    )}

                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 pt-1">
                      <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-semibold text-[11px]">
                        {p.projectType}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3.5 h-3.5 text-slate-400" />
                        {p.memberCount} thành viên
                      </span>
                      <span>
                        • {p.doneTasks}/{p.totalTasks} task ({p.progressPercent}%)
                      </span>
                    </div>

                    <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-indigo-600 rounded-full"
                        style={{ width: `${p.progressPercent}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => handleCopyInvite(p.id, p.inviteCode)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-indigo-700 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:border-indigo-300"
                    >
                      {copiedId === p.id ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Đã copy link
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" /> Copy link mời ({p.inviteCode})
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenProject(p.id)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
                    >
                      Mở dự án <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>

      {/* Create Project Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-lg w-full overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Tạo dự án nhóm mới</h2>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="p-5 space-y-4">
              {createError && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
                  {createError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tên đồ án / dự án *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  placeholder="VD: Đồ án Web Quản lý Thư viện - Nhóm 02"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Mô tả ngắn
                </label>
                <textarea
                  rows={2}
                  placeholder="Mục tiêu hoặc môn học của đồ án..."
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Chọn loại dự án (gợi ý cột Kanban, công cụ & nội quy)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(presets.length > 0
                    ? presets
                    : [
                        { type: 'SOFTWARE' as ProjectType, label: 'Đồ án Phần mềm', description: '' },
                        { type: 'RESEARCH' as ProjectType, label: 'Nghiên cứu khoa học', description: '' },
                        { type: 'PRESENTATION' as ProjectType, label: 'Thuyết trình / Tiểu luận', description: '' },
                        { type: 'CUSTOM' as ProjectType, label: 'Cơ bản / Tự chỉnh', description: '' },
                      ]
                  ).map((p) => (
                    <button
                      key={p.type}
                      type="button"
                      onClick={() => setNewType(p.type)}
                      className={`text-left rounded-xl p-3 border text-xs transition ${
                        newType === p.type
                          ? 'border-indigo-600 bg-indigo-50/70 text-indigo-900 font-bold'
                          : 'border-slate-200 hover:border-slate-300 text-slate-700'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-sm text-slate-600"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-semibold"
                >
                  {creating ? 'Đang tạo...' : 'Tạo dự án & Nhận link mời'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
