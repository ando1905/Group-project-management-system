import { useEffect, useState, type ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  KanbanSquare,
  Palmtree,
  CalendarClock,
  ShieldCheck,
  Award,
  Sparkles,
  Settings,
  LogOut,
  Pin,
  Menu,
  X,
  ArrowLeft,
  Link2,
  CheckCircle2,
  UserCircle,
} from 'lucide-react';
import { apiFetch } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import type { ProjectRuleItem } from '../../types';
import { ReminderBell } from './ReminderBell';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/island', label: 'Đảo Tiến Độ', icon: Palmtree },
  { to: '/board', label: 'Công việc & Kanban', icon: KanbanSquare },
  { to: '/calendar', label: 'Lịch Deadline', icon: CalendarClock },
  { to: '/rules', label: 'Nội quy nhóm', icon: ShieldCheck },
  { to: '/reviews', label: 'Đánh giá nhóm', icon: Award },
  { to: '/reports', label: 'Báo cáo AI', icon: Sparkles },
  { to: '/settings', label: 'Cài đặt dự án', icon: Settings },
  { to: '/profile', label: 'Hồ sơ cá nhân', icon: UserCircle },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { user, users, project, enableDemoMode, loginDemoUser, clearActiveProject, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [pinnedRules, setPinnedRules] = useState<ProjectRuleItem[]>([]);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);

  const handleCopyInvite = async () => {
    if (!project?.inviteCode) return;
    await navigator.clipboard.writeText(`${window.location.origin}/join/${project.inviteCode}`);
    setCopiedInvite(true);
    setTimeout(() => setCopiedInvite(false), 2500);
  };

  useEffect(() => {
    apiFetch<ProjectRuleItem[]>('/api/rules')
      .then((rules) => setPinnedRules(rules.filter((r) => r.isActive && r.isPinned)))
      .catch(() => setPinnedRules([]));
  }, [location.pathname, user?.id]);

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Sidebar Desktop */}
      <aside className="no-print hidden lg:flex lg:flex-col w-64 bg-white border-r border-slate-200 shrink-0">
        <div className="px-4 py-4 border-b border-slate-100 space-y-2.5">
          <button
            type="button"
            onClick={() => {
              clearActiveProject();
              navigate('/projects');
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-indigo-700"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Tất cả dự án
          </button>

          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white font-bold flex items-center justify-center shadow-sm shrink-0">
              GP
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900 truncate">
                {project?.name ?? 'Đồ án Nhóm'}
              </p>
              <span className="inline-block text-[11px] font-medium px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 mt-0.5">
                {project?.projectType ?? 'SOFTWARE'}
              </span>
            </div>
          </div>

          {project?.inviteCode && (
            <button
              type="button"
              onClick={handleCopyInvite}
              className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-50 hover:bg-indigo-50 border border-slate-200 hover:border-indigo-200 text-xs font-medium text-slate-700 hover:text-indigo-700 transition"
            >
              {copiedInvite ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Đã copy link mời!
                </>
              ) : (
                <>
                  <Link2 className="w-3.5 h-3.5" /> Copy link mời ({project.inviteCode})
                </>
              )}
            </button>
          )}
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
                  isActive
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-3 border-t border-slate-100">
          <button
            type="button"
            onClick={logout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-sm font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-700 transition"
          >
            <LogOut className="w-4 h-4" />
            Đăng xuất
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenu && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/40" onClick={() => setMobileMenu(false)} />
          <div className="relative w-64 bg-white h-full flex flex-col p-4 z-10">
            <div className="flex items-center justify-between mb-3">
              <span className="font-bold text-slate-900">Menu dự án</span>
              <button type="button" onClick={() => setMobileMenu(false)}>
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>
            <div className="space-y-2 pb-3 mb-3 border-b border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setMobileMenu(false);
                  clearActiveProject();
                  navigate('/projects');
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-indigo-700"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Tất cả dự án
              </button>
              {project?.inviteCode && (
                <button
                  type="button"
                  onClick={handleCopyInvite}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700"
                >
                  {copiedInvite ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Đã copy link mời!
                    </>
                  ) : (
                    <>
                      <Link2 className="w-3.5 h-3.5" /> Copy link mời ({project.inviteCode})
                    </>
                  )}
                </button>
              )}
            </div>
            <nav className="flex-1 space-y-1">
              {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  onClick={() => setMobileMenu(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium ${
                      isActive ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                    }`
                  }
                >
                  <Icon className="w-4 h-4" />
                  <span>{label}</span>
                </NavLink>
              ))}
            </nav>
            <button
              type="button"
              onClick={logout}
              className="flex items-center justify-center gap-2 py-2 rounded-xl text-sm text-rose-600 hover:bg-rose-50"
            >
              <LogOut className="w-4 h-4" /> Đăng xuất
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="no-print sticky top-0 z-20 bg-white/90 backdrop-blur border-b border-slate-200 px-4 lg:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenu(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-600"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="hidden sm:block truncate">
              <p className="text-sm font-semibold text-slate-800 truncate">
                {project?.name}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <ReminderBell refreshKey={`${location.pathname}-${user?.id}`} />

            {/* Profile / Quick Demo User Switcher */}
            <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
              <div
                className="w-8 h-8 rounded-full text-white text-xs font-bold flex items-center justify-center shrink-0"
                style={{ backgroundColor: user?.avatarColor ?? '#4F46E5' }}
              >
                {user?.name?.slice(0, 1)}
              </div>
              {enableDemoMode ? (
                <select
                  aria-label="Chuyển nhanh tài khoản demo"
                  value={user?.id ?? ''}
                  onChange={(e) => {
                    if (e.target.value) loginDemoUser(e.target.value);
                  }}
                  className="text-xs sm:text-sm font-medium bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.role === 'LEADER' ? 'Nhóm trưởng' : 'Thành viên'})
                    </option>
                  ))}
                </select>
              ) : (
                <div className="hidden sm:block leading-tight">
                  <p className="text-xs font-semibold text-slate-900">{user?.name}</p>
                  <p className="text-[11px] text-slate-500">
                    {user?.role === 'LEADER' ? 'Nhóm trưởng' : 'Thành viên'}
                  </p>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Pinned Team Rules Strip */}
        {pinnedRules.length > 0 && (
          <div className="no-print bg-indigo-50/80 border-b border-indigo-100 px-4 lg:px-6 py-2 flex items-center gap-2 text-xs text-indigo-900 overflow-x-auto">
            <Pin className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
            <span className="font-semibold shrink-0">Nội quy ghim:</span>
            <div className="flex items-center gap-3">
              {pinnedRules.map((r) => (
                <NavLink
                  key={r.id}
                  to="/rules"
                  className="shrink-0 px-2.5 py-0.5 rounded-full bg-white border border-indigo-200 hover:border-indigo-400 transition"
                >
                  {r.title}
                </NavLink>
              ))}
            </div>
          </div>
        )}

        <main className="flex-1 p-4 lg:p-6 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
