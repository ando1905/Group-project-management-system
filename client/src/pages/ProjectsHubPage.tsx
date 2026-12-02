import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  DndContext,
  PointerSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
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
  Calendar,
  StickyNote,
  ArrowUpDown,
  AlertCircle,
  Search,
  CalendarClock,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { apiFetch } from '../api/client';
import { LinkifiedText } from '../components/common/LinkifiedText';
import { IslandSvgScene } from '../components/island/IslandSvgScene';
import { useAuth } from '../context/AuthContext';
import { copyTextSafe } from '../utils/export';
import type {
  GlobalDeadlinesResponse,
  ProjectConfig,
  ProjectListItem,
  ProjectPreset,
  ProjectType,
  TaskPriority,
} from '../types';

type ProjectColumnId = 'HIGH' | 'MEDIUM' | 'LOW' | 'COMPLETED';

const COLUMNS: Array<{
  id: ProjectColumnId;
  title: string;
  headerStyle: string;
  badgeStyle: string;
}> = [
  {
    id: 'HIGH',
    title: 'Ưu tiên Cao',
    headerStyle: 'border-t-4 border-t-rose-500',
    badgeStyle: 'bg-rose-100 text-rose-700',
  },
  {
    id: 'MEDIUM',
    title: 'Ưu tiên Trung bình',
    headerStyle: 'border-t-4 border-t-amber-500',
    badgeStyle: 'bg-amber-100 text-amber-800',
  },
  {
    id: 'LOW',
    title: 'Ưu tiên Thấp',
    headerStyle: 'border-t-4 border-t-sky-500',
    badgeStyle: 'bg-sky-100 text-sky-700',
  },
  {
    id: 'COMPLETED',
    title: 'Đã hoàn thành',
    headerStyle: 'border-t-4 border-t-emerald-500',
    badgeStyle: 'bg-emerald-100 text-emerald-700',
  },
];

function getProjectColumn(p: ProjectListItem): ProjectColumnId {
  return p.myIsCompleted ? 'COMPLETED' : p.myPriority;
}

function ProjectCard({
  project: p,
  copiedId,
  onOpen,
  onCopyInvite,
  onEditPrefs,
}: {
  project: ProjectListItem;
  copiedId: string | null;
  onOpen: (id: string) => void;
  onCopyInvite: (id: string, code: string) => void;
  onEditPrefs: (p: ProjectListItem) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: p.id,
  });

  const style = transform
    ? { transform: CSS.Translate.toString(transform) }
    : undefined;

  const isOverdue =
    !p.myIsCompleted &&
    p.myDueDate !== null &&
    new Date(p.myDueDate).getTime() < Date.now();

  const isUpcoming =
    !p.myIsCompleted &&
    !isOverdue &&
    p.myDueDate !== null &&
    new Date(p.myDueDate).getTime() - Date.now() <= 3 * 24 * 60 * 60 * 1000;

  const islandPercent = p.myIsCompleted ? 100 : p.progressPercent;
  const islandOverdue = p.myIsCompleted ? 0 : (p.overdueTasks ?? 0);
  const islandWeather: 'SUNNY' | 'CLOUDY' = islandOverdue > 0 ? 'CLOUDY' : 'SUNNY';

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      className={`bg-white rounded-2xl border overflow-hidden flex flex-col justify-between shadow-sm hover:border-indigo-300 cursor-grab active:cursor-grabbing transition ${
        isDragging ? 'opacity-60 ring-2 ring-indigo-500 z-20' : ''
      } ${isOverdue ? 'border-rose-300 bg-rose-50/20' : 'border-slate-200'}`}
    >
      {/* 2.5D Isometric Island Preview right on the Project Card */}
      <IslandSvgScene
        size="sm"
        percent={islandPercent}
        weather={islandWeather}
        overdueCount={islandOverdue}
        projectType={p.projectType}
        showThemeBadge
      />

      <div className="p-3.5 flex flex-col justify-between gap-3 flex-1">
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900 leading-snug">{p.name}</h3>
            <span
              className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                p.myRole === 'LEADER'
                  ? 'bg-indigo-100 text-indigo-700'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {p.myRole === 'LEADER' ? 'TRƯỞNG' : 'TV'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600">
            <span className="inline-flex items-center gap-0.5">
              <Users className="w-3 h-3 text-slate-400" /> {p.memberCount}
            </span>
            <span>
              • {p.doneTasks}/{p.totalTasks} ({p.progressPercent}%)
            </span>
          </div>

          <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full ${
                p.myIsCompleted ? 'bg-emerald-500' : 'bg-indigo-600'
              }`}
              style={{ width: `${p.progressPercent}%` }}
            />
          </div>

          {/* Personal Deadline Badge */}
          {p.myDueDate && (
            <div
              className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-lg ${
                isOverdue
                  ? 'bg-rose-100 text-rose-700'
                  : isUpcoming
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-slate-100 text-slate-600'
              }`}
            >
              {isOverdue ? (
                <AlertCircle className="w-3 h-3" />
              ) : (
                <Calendar className="w-3 h-3" />
              )}
              Hạn: {new Date(p.myDueDate).toLocaleDateString('vi-VN')}
              {isOverdue ? ' (Quá hạn)' : ''}
            </div>
          )}

          {/* Personal Notes Preview */}
          {p.myNotes && (
            <div className="rounded-xl bg-amber-50/70 border border-amber-200/80 px-2.5 py-1.5 text-[11px] text-slate-700 line-clamp-3 whitespace-pre-wrap break-words">
              <LinkifiedText text={p.myNotes} />
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-1.5 pt-2.5 border-t border-slate-100">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onEditPrefs(p);
              }}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-indigo-700 px-2 py-1 rounded-lg border border-slate-200 hover:border-indigo-300"
              title="Chỉnh độ ưu tiên, deadline, ghi chú & trạng thái hoàn thành"
            >
              <StickyNote className="w-3 h-3" /> Ghi chú
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onCopyInvite(p.id, p.inviteCode);
              }}
              className="p-1.5 rounded-lg border border-slate-200 hover:border-indigo-300 text-slate-500 hover:text-indigo-700"
              title={`Copy link mời (${p.inviteCode})`}
            >
              {copiedId === p.id ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpen(p.id);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold"
          >
            Mở <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>
  );
}

function ProjectColumn({
  column,
  items,
  copiedId,
  onOpen,
  onCopyInvite,
  onEditPrefs,
}: {
  column: (typeof COLUMNS)[number];
  items: ProjectListItem[];
  copiedId: string | null;
  onOpen: (id: string) => void;
  onCopyInvite: (id: string, code: string) => void;
  onEditPrefs: (p: ProjectListItem) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: column.id });

  return (
    <div
      ref={setNodeRef}
      className={`rounded-2xl p-3 flex flex-col min-h-[380px] border transition ${
        column.headerStyle
      } ${
        isOver
          ? 'bg-indigo-50/70 border-indigo-300'
          : 'bg-slate-100/80 border-slate-200/80'
      }`}
    >
      <div className="flex items-center justify-between mb-3 px-1">
        <h3 className="text-xs font-bold uppercase tracking-wide text-slate-800">
          {column.title}
        </h3>
        <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${column.badgeStyle}`}>
          {items.length}
        </span>
      </div>

      <div className="space-y-3 flex-1">
        {items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300/80 p-4 text-center text-[11px] text-slate-400">
            Kéo thả dự án vào đây
          </div>
        ) : (
          items.map((p) => (
            <ProjectCard
              key={p.id}
              project={p}
              copiedId={copiedId}
              onOpen={onOpen}
              onCopyInvite={onCopyInvite}
              onEditPrefs={onEditPrefs}
            />
          ))
        )}
      </div>
    </div>
  );
}

export default function ProjectsHubPage() {
  const { user, projects, selectProject, refreshProjects, logout } = useAuth();
  const navigate = useNavigate();

  const [localProjects, setLocalProjects] = useState<ProjectListItem[]>(projects);
  const [sortByDue, setSortByDue] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('');
  const [deadlines, setDeadlines] = useState<GlobalDeadlinesResponse | null>(null);
  const [showDeadlines, setShowDeadlines] = useState(false);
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

  // Personal preferences edit modal
  const [editingProject, setEditingProject] = useState<ProjectListItem | null>(null);
  const [prefPriority, setPrefPriority] = useState<TaskPriority>('MEDIUM');
  const [prefDueDate, setPrefDueDate] = useState('');
  const [prefNotes, setPrefNotes] = useState('');
  const [prefCompleted, setPrefCompleted] = useState(false);
  const [savingPrefs, setSavingPrefs] = useState(false);

  const [copiedId, setCopiedId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } })
  );

  useEffect(() => {
    setLocalProjects(projects);
  }, [projects]);

  const loadDeadlines = () => {
    apiFetch<GlobalDeadlinesResponse>('/api/projects/my-deadlines')
      .then((res) => {
        setDeadlines(res);
        if (res.overdueCount > 0 || res.upcomingCount > 0) {
          setShowDeadlines(true);
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    refreshProjects().catch(() => {});
    loadDeadlines();
    apiFetch<ProjectPreset[]>('/api/project/presets')
      .then(setPresets)
      .catch(() => {});
  }, [refreshProjects]);

  const sortedProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const copy = localProjects.filter((p) => {
      if (typeFilter && p.projectType !== typeFilter) return false;
      if (q) {
        const hay = `${p.name} ${p.description} ${p.myNotes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    if (sortByDue) {
      copy.sort((a, b) => {
        if (a.myDueDate && b.myDueDate) {
          return new Date(a.myDueDate).getTime() - new Date(b.myDueDate).getTime();
        }
        if (a.myDueDate) return -1;
        if (b.myDueDate) return 1;
        return new Date(b.joinedAt).getTime() - new Date(a.joinedAt).getTime();
      });
    }
    return copy;
  }, [localProjects, sortByDue, searchQuery, typeFilter]);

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

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;
    const projectId = String(active.id);
    const targetCol = over.id as ProjectColumnId;
    const current = localProjects.find((p) => p.id === projectId);
    if (!current || getProjectColumn(current) === targetCol) return;

    const patchPayload =
      targetCol === 'COMPLETED'
        ? { isCompleted: true }
        : { isCompleted: false, priority: targetCol };

    const snapshot = localProjects;
    setLocalProjects((prev) =>
      prev.map((p) =>
        p.id === projectId
          ? {
              ...p,
              myIsCompleted: patchPayload.isCompleted,
              myPriority: patchPayload.priority ?? p.myPriority,
            }
          : p
      )
    );

    try {
      await apiFetch(`/api/projects/${projectId}/my-preferences`, {
        method: 'PATCH',
        body: JSON.stringify(patchPayload),
      });
      await refreshProjects();
    } catch {
      setLocalProjects(snapshot);
    }
  };

  const openEditPrefs = (p: ProjectListItem) => {
    setEditingProject(p);
    setPrefPriority(p.myPriority);
    setPrefDueDate(p.myDueDate ? p.myDueDate.slice(0, 10) : '');
    setPrefNotes(p.myNotes ?? '');
    setPrefCompleted(p.myIsCompleted);
  };

  const handleSavePrefs = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingProject) return;
    setSavingPrefs(true);
    try {
      await apiFetch(`/api/projects/${editingProject.id}/my-preferences`, {
        method: 'PATCH',
        body: JSON.stringify({
          priority: prefPriority,
          dueDate: prefDueDate ? new Date(`${prefDueDate}T17:00:00`).toISOString() : null,
          notes: prefNotes,
          isCompleted: prefCompleted,
        }),
      });
      setEditingProject(null);
      await refreshProjects();
      loadDeadlines();
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleCopyInvite = async (projectId: string, code: string) => {
    const ok = await copyTextSafe(buildInviteUrl(code));
    if (ok) {
      setCopiedId(projectId);
      setTimeout(() => setCopiedId(null), 2500);
    }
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
            <p className="text-xs text-slate-500">
              Sắp xếp độ ưu tiên cá nhân, ghi chú deadline & quản lý các dự án của bạn
            </p>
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

      <main className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6">
        {/* Join by Link / Code Card */}
        <div className="bg-white rounded-2xl border border-indigo-200 p-4 sm:p-5 shadow-sm space-y-3">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
              <Link2 className="w-4 h-4 text-indigo-600" />
              Tham gia dự án bằng Link dự án (hoặc Mã mời)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Dán đường link dự án do Nhóm trưởng chia sẻ (VD:{' '}
              <code>{window.location.origin}/join/NHOM04IT</code>) hoặc nhập mã 8 ký tự.
            </p>
          </div>

          <form onSubmit={handleJoin} className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              required
              placeholder="Dán link dự án hoặc nhập mã mời..."
              value={joinInput}
              onChange={(e) => setJoinInput(e.target.value)}
              className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <button
              type="submit"
              disabled={joining}
              className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-semibold shrink-0"
            >
              {joining ? 'Đang tham gia...' : 'Tham gia dự án'}
            </button>
          </form>

          {joinError && <p className="text-xs text-rose-600 font-medium">{joinError}</p>}
        </div>

        {/* Global Deadlines Across All Projects (B1) */}
        {deadlines && deadlines.total > 0 && (
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
            <button
              type="button"
              onClick={() => setShowDeadlines((v) => !v)}
              className="w-full px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 transition"
            >
              <div className="flex flex-wrap items-center gap-2">
                <CalendarClock className="w-4 h-4 text-indigo-600" />
                <span className="text-sm font-bold text-slate-900">
                  Lịch Deadline tất cả dự án của tôi ({deadlines.total})
                </span>
                {deadlines.overdueCount > 0 && (
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">
                    {deadlines.overdueCount} quá hạn
                  </span>
                )}
                {deadlines.upcomingCount > 0 && (
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                    {deadlines.upcomingCount} sắp đến hạn
                  </span>
                )}
              </div>
              {showDeadlines ? (
                <ChevronUp className="w-4 h-4 text-slate-500" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-500" />
              )}
            </button>

            {showDeadlines && (
              <div className="border-t border-slate-100 divide-y divide-slate-100 max-h-64 overflow-y-auto">
                {deadlines.items.map((item) => (
                  <button
                    key={`${item.kind}-${item.id}`}
                    type="button"
                    onClick={() => handleOpenProject(item.projectId)}
                    className="w-full text-left px-5 py-2.5 hover:bg-indigo-50/40 flex items-center justify-between gap-3 transition"
                  >
                    <div className="min-w-0 flex items-center gap-2">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                          item.bucket === 'OVERDUE'
                            ? 'bg-rose-100 text-rose-700'
                            : item.bucket === 'TODAY' || item.bucket === 'UPCOMING'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {item.kind === 'PROJECT' ? 'DỰ ÁN' : 'TASK'}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900 truncate">
                          {item.title}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {item.projectName}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`text-xs font-semibold shrink-0 ${
                        item.bucket === 'OVERDUE'
                          ? 'text-rose-600'
                          : item.bucket === 'TODAY' || item.bucket === 'UPCOMING'
                            ? 'text-amber-700'
                            : 'text-slate-600'
                      }`}
                    >
                      {new Date(item.dueDate).toLocaleDateString('vi-VN')}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* My Projects 4-Column Priority Board */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                <FolderKanban className="w-5 h-5 text-indigo-600" />
                Bảng Dự án cá nhân ({localProjects.length})
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Kéo thả dự án giữa các cột Ưu tiên hoặc sang cột Đã hoàn thành — sắp xếp và ghi chú này là của riêng bạn.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Tìm dự án / ghi chú..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs w-48 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
              >
                <option value="">Tất cả loại</option>
                <option value="SOFTWARE">Phần mềm</option>
                <option value="RESEARCH">Nghiên cứu</option>
                <option value="PRESENTATION">Thuyết trình</option>
                <option value="CUSTOM">Tự chỉnh</option>
              </select>
              <button
                type="button"
                onClick={() => setSortByDue((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition ${
                  sortByDue
                    ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                    : 'bg-white border-slate-200 text-slate-600'
                }`}
              >
                <ArrowUpDown className="w-3.5 h-3.5" />
                {sortByDue ? 'Deadline gần nhất' : 'Mặc định'}
              </button>
              <button
                type="button"
                onClick={() => setShowCreate(true)}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold shadow-sm"
              >
                <Plus className="w-4 h-4" /> Tạo dự án mới
              </button>
            </div>
          </div>

          {localProjects.length === 0 ? (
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
            <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
                {COLUMNS.map((col) => (
                  <ProjectColumn
                    key={col.id}
                    column={col}
                    items={sortedProjects.filter((p) => getProjectColumn(p) === col.id)}
                    copiedId={copiedId}
                    onOpen={handleOpenProject}
                    onCopyInvite={handleCopyInvite}
                    onEditPrefs={openEditPrefs}
                  />
                ))}
              </div>
            </DndContext>
          )}
        </div>
      </main>

      {/* Edit Personal Project Preferences Modal */}
      {editingProject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-md w-full overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 truncate">
                Ghi chú & Ưu tiên cá nhân — {editingProject.name}
              </h2>
              <button
                type="button"
                onClick={() => setEditingProject(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSavePrefs} className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Độ ưu tiên của bạn
                  </label>
                  <select
                    value={prefPriority}
                    onChange={(e) => setPrefPriority(e.target.value as TaskPriority)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="HIGH">Ưu tiên Cao</option>
                    <option value="MEDIUM">Ưu tiên Trung bình</option>
                    <option value="LOW">Ưu tiên Thấp</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Deadline dự án
                  </label>
                  <input
                    type="date"
                    value={prefDueDate}
                    onChange={(e) => setPrefDueDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Ghi chú cá nhân (môn học, giảng viên, lịch bảo vệ, link nộp...)
                </label>
                <textarea
                  rows={4}
                  placeholder="VD: Môn CNPM - Thầy Minh, bảo vệ phòng B203 ngày 20/12, nộp bài tại https://..."
                  value={prefNotes}
                  onChange={(e) => setPrefNotes(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefCompleted}
                  onChange={(e) => setPrefCompleted(e.target.checked)}
                  className="rounded text-emerald-600"
                />
                Đánh dấu dự án này Đã hoàn thành (chuyển sang cột Đã hoàn thành)
              </label>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setEditingProject(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-sm text-slate-600"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={savingPrefs}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-semibold"
                >
                  {savingPrefs ? 'Đang lưu...' : 'Lưu thay đổi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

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
                  Chọn loại dự án (mỗi loại có Đảo 2.5D, cột Kanban & công cụ riêng)
                </label>
                <div className="mb-2.5">
                  <IslandSvgScene
                    size="sm"
                    percent={85}
                    weather="SUNNY"
                    overdueCount={0}
                    projectType={newType}
                    showThemeBadge
                    className="rounded-xl border border-slate-200"
                  />
                </div>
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
