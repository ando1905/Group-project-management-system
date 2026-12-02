import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Shield, Users, ArrowRight, Loader2, UserPlus, LogIn } from 'lucide-react';
import { apiFetch } from '../api/client';
import { PENDING_JOIN_KEY, useAuth } from '../context/AuthContext';
import type { UserSummary } from '../types';

export default function LoginPage() {
  const { user, enableDemoMode, loginWithEmail, registerWithEmail, loginDemoUser } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [demoUsers, setDemoUsers] = useState<UserSummary[]>([]);

  // Form fields
  const [name, setName] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      navigate('/projects', { replace: true });
    }
  }, [user, navigate]);

  useEffect(() => {
    if (!enableDemoMode) {
      setDemoUsers([]);
      return;
    }
    apiFetch<UserSummary[]>('/api/auth/demo-users')
      .then((list) => {
        setDemoUsers(list);
        if (!email && list[0]) {
          setEmail(list[0].email);
          setPassword('demo1234');
        }
      })
      .catch(() => setDemoUsers([]));
  }, [enableDemoMode]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const autoJoined =
        mode === 'login'
          ? await loginWithEmail(email, password)
          : await registerWithEmail({
              name,
              email,
              password,
              jobTitle: jobTitle.trim() || undefined,
            });
      navigate(autoJoined ? '/dashboard' : '/projects', { replace: true });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : mode === 'login'
            ? 'Đăng nhập thất bại'
            : 'Đăng ký thất bại'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickDemo = async (userId: string) => {
    setSubmitting(true);
    setError(null);
    try {
      await loginDemoUser(userId);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể đăng nhập tài khoản demo');
    } finally {
      setSubmitting(false);
    }
  };

  const showDemoPanel = enableDemoMode && demoUsers.length > 0;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 flex items-center justify-center p-4">
      <div
        className={`w-full bg-white rounded-3xl shadow-2xl overflow-hidden ${
          showDemoPanel ? 'max-w-4xl grid grid-cols-1 md:grid-cols-2' : 'max-w-md'
        }`}
      >
        {/* Left / Main: Standard Login & Registration */}
        <div className="p-8 lg:p-10 flex flex-col justify-center">
          <div className="inline-flex items-center gap-2 text-indigo-600 font-bold text-sm mb-2">
            <Shield className="w-4 h-4" />
            GPMS — Quản lý Đồ án Nhóm
          </div>

          <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-semibold my-3">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg transition ${
                mode === 'login' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600'
              }`}
            >
              <LogIn className="w-3.5 h-3.5" /> Đăng nhập
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg transition ${
                mode === 'register' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" /> Đăng ký
            </button>
          </div>

          <h1 className="text-xl font-bold text-slate-900">
            {mode === 'login' ? 'Đăng nhập hệ thống' : 'Tạo tài khoản thành viên'}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {sessionStorage.getItem(PENDING_JOIN_KEY)
              ? `Đăng nhập hoặc Đăng ký để tự động tham gia dự án (mã mời: ${sessionStorage.getItem(PENDING_JOIN_KEY)}).`
              : mode === 'login'
                ? 'Sử dụng email và mật khẩu để xem các dự án bạn đang tham gia.'
                : 'Sau khi tạo tài khoản, bạn có thể tạo dự án mới hoặc dán link dự án để tham gia.'}
          </p>

          {error && (
            <div className="mt-4 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Họ và tên *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    placeholder="VD: Nguyễn Văn A"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Vai trò chuyên môn (tùy chọn)
                  </label>
                  <input
                    type="text"
                    placeholder="VD: Frontend Developer / QA / Nghiên cứu"
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Email sinh viên *
              </label>
              <input
                type="email"
                required
                placeholder="email@student.edu.vn"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Mật khẩu *{' '}
                {mode === 'register' && (
                  <span className="font-normal text-slate-400">(tối thiểu 6 ký tự)</span>
                )}
              </label>
              <input
                type="password"
                required
                minLength={mode === 'register' ? 6 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-semibold text-sm py-2.5 transition"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              {mode === 'login' ? 'Đăng nhập' : 'Đăng ký & Vào dự án'}
            </button>
          </form>
        </div>

        {/* Right: Quick Demo User Picker (only when ENABLE_DEMO_MODE=true) */}
        {showDemoPanel && (
          <div className="bg-slate-50 border-t md:border-t-0 md:border-l border-slate-200 p-8 lg:p-10 flex flex-col justify-center">
            <div className="flex items-center gap-2 text-slate-800 font-semibold text-sm mb-1">
              <Users className="w-4 h-4 text-indigo-600" />
              Chọn nhanh tài khoản Demo (1-click)
            </div>
            <p className="text-xs text-slate-500 mb-4">
              Chế độ Demo đang bật (mật khẩu mặc định: <code>demo1234</code>)
            </p>

            <div className="space-y-2.5">
              {demoUsers.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  disabled={submitting}
                  onClick={() => handleQuickDemo(u.id)}
                  className="w-full text-left bg-white hover:bg-indigo-50/70 border border-slate-200 hover:border-indigo-300 rounded-2xl p-3.5 flex items-center justify-between gap-3 transition group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-10 h-10 rounded-full text-white font-bold flex items-center justify-center shrink-0"
                      style={{ backgroundColor: u.avatarColor }}
                    >
                      {u.name.slice(0, 1)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {u.name}
                        </p>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            u.role === 'LEADER'
                              ? 'bg-indigo-100 text-indigo-700'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {u.role === 'LEADER' ? 'NHÓM TRƯỞNG' : 'THÀNH VIÊN'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 truncate">{u.jobTitle}</p>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 shrink-0" />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
