import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Shield, Users, ArrowRight, Loader2 } from 'lucide-react';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type { UserSummary } from '../types';

export default function LoginPage() {
  const { user, loginWithEmail, loginDemoUser } = useAuth();
  const navigate = useNavigate();

  const [demoUsers, setDemoUsers] = useState<UserSummary[]>([]);
  const [email, setEmail] = useState('anh.nm@student.edu.vn');
  const [password, setPassword] = useState('demo1234');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      navigate('/dashboard', { replace: true });
    }
  }, [user, navigate]);

  useEffect(() => {
    apiFetch<UserSummary[]>('/api/auth/demo-users')
      .then(setDemoUsers)
      .catch(() => setDemoUsers([]));
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await loginWithEmail(email, password);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đăng nhập thất bại');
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

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 flex items-center justify-center p-4">
      <div className="max-w-4xl w-full grid grid-cols-1 md:grid-cols-2 bg-white rounded-3xl shadow-2xl overflow-hidden">
        {/* Left: Standard Login */}
        <div className="p-8 lg:p-10 flex flex-col justify-center">
          <div className="inline-flex items-center gap-2 text-indigo-600 font-bold text-sm mb-2">
            <Shield className="w-4 h-4" />
            GPMS — Quản lý Đồ án Nhóm
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Đăng nhập hệ thống</h1>
          <p className="text-sm text-slate-500 mt-1">
            Đăng nhập bằng tài khoản nhóm hoặc chọn nhanh tài khoản mẫu bên cạnh để trình diễn demo.
          </p>

          {error && (
            <div className="mt-4 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-sm text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Email sinh viên
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Mật khẩu <span className="font-normal text-slate-400">(mặc định: demo1234)</span>
              </label>
              <input
                type="password"
                required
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
              Đăng nhập
            </button>
          </form>
        </div>

        {/* Right: Quick Demo User Picker */}
        <div className="bg-slate-50 border-t md:border-t-0 md:border-l border-slate-200 p-8 lg:p-10 flex flex-col justify-center">
          <div className="flex items-center gap-2 text-slate-800 font-semibold text-sm mb-1">
            <Users className="w-4 h-4 text-indigo-600" />
            Chọn nhanh tài khoản Demo (1-click)
          </div>
          <p className="text-xs text-slate-500 mb-4">
            Nhóm 04 — Website Quản lý Đồ án Nhóm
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
      </div>
    </div>
  );
}
