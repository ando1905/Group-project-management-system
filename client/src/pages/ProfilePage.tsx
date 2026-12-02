import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, KeyRound, CheckCircle2, ArrowLeft } from 'lucide-react';
import { apiFetch } from '../api/client';
import { AppShell } from '../components/layout/AppShell';
import { useAuth } from '../context/AuthContext';

const AVATAR_COLORS = [
  '#4F46E5',
  '#0EA5E9',
  '#10B981',
  '#F59E0B',
  '#EC4899',
  '#8B5CF6',
  '#EF4444',
  '#14B8A6',
  '#F97316',
  '#334155',
];

function ProfileContent({ standalone }: { standalone: boolean }) {
  const { user, refreshUser } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState(user?.name ?? '');
  const [jobTitle, setJobTitle] = useState(user?.jobTitle ?? '');
  const [avatarColor, setAvatarColor] = useState(user?.avatarColor ?? '#4F46E5');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [profileErr, setProfileErr] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);
  const [pwdMsg, setPwdMsg] = useState<string | null>(null);
  const [pwdErr, setPwdErr] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setName(user.name);
      setJobTitle(user.jobTitle);
      setAvatarColor(user.avatarColor);
    }
  }, [user]);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileErr(null);
    setProfileMsg(null);
    try {
      await apiFetch('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          name: name.trim(),
          jobTitle: jobTitle.trim(),
          avatarColor,
        }),
      });
      await refreshUser();
      setProfileMsg('Đã cập nhật hồ sơ cá nhân thành công!');
      setTimeout(() => setProfileMsg(null), 3500);
    } catch (err) {
      setProfileErr(err instanceof Error ? err.message : 'Cập nhật hồ sơ thất bại');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPwdErr(null);
    setPwdMsg(null);

    if (newPassword !== confirmPassword) {
      setPwdErr('Xác nhận mật khẩu mới không khớp');
      return;
    }

    setSavingPwd(true);
    try {
      await apiFetch('/api/auth/password', {
        method: 'PATCH',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwdMsg('Đã đổi mật khẩu thành công!');
      setTimeout(() => setPwdMsg(null), 3500);
    } catch (err) {
      setPwdErr(err instanceof Error ? err.message : 'Đổi mật khẩu thất bại');
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <div className={standalone ? 'max-w-3xl mx-auto p-6 space-y-6' : 'max-w-3xl space-y-6'}>
      {standalone && (
        <button
          type="button"
          onClick={() => navigate('/projects')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-indigo-700"
        >
          <ArrowLeft className="w-4 h-4" /> Quay lại danh sách dự án
        </button>
      )}

      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <User className="w-6 h-6 text-indigo-600" />
          Hồ sơ cá nhân
        </h1>
        <p className="text-sm text-slate-500">
          Cập nhật tên hiển thị, vai trò chuyên môn, màu avatar và mật khẩu tài khoản của bạn.
        </p>
      </div>

      {/* Profile Form */}
      <form
        onSubmit={handleSaveProfile}
        className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5"
      >
        <div className="flex items-center gap-4">
          <div
            className="w-16 h-16 rounded-2xl text-white text-2xl font-bold flex items-center justify-center shadow-sm shrink-0 transition"
            style={{ backgroundColor: avatarColor }}
          >
            {(name || user?.name || 'U').slice(0, 1).toUpperCase()}
          </div>
          <div>
            <p className="text-base font-bold text-slate-900">{name || user?.name}</p>
            <p className="text-xs text-slate-500">{user?.email}</p>
            <p className="text-xs text-indigo-700 font-medium mt-0.5">{jobTitle || 'Thành viên'}</p>
          </div>
        </div>

        {profileMsg && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" /> {profileMsg}
          </div>
        )}
        {profileErr && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700">
            {profileErr}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Họ và tên *
            </label>
            <input
              type="text"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Vai trò chuyên môn
            </label>
            <input
              type="text"
              required
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              placeholder="VD: Backend Developer / QA / Nghiên cứu"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-2">
            Chọn màu Avatar
          </label>
          <div className="flex flex-wrap items-center gap-2.5">
            {AVATAR_COLORS.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => setAvatarColor(hex)}
                className={`w-8 h-8 rounded-full transition ${
                  avatarColor.toLowerCase() === hex.toLowerCase()
                    ? 'ring-2 ring-offset-2 ring-slate-900 scale-110'
                    : 'hover:scale-105'
                }`}
                style={{ backgroundColor: hex }}
                aria-label={`Chọn màu ${hex}`}
              />
            ))}
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingProfile}
            className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-semibold"
          >
            {savingProfile ? 'Đang lưu...' : 'Lưu thông tin hồ sơ'}
          </button>
        </div>
      </form>

      {/* Change Password Form */}
      <form
        onSubmit={handleChangePassword}
        className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4"
      >
        <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-indigo-600" />
          Đổi mật khẩu
        </h2>

        {pwdMsg && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" /> {pwdMsg}
          </div>
        )}
        {pwdErr && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700">
            {pwdErr}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Mật khẩu hiện tại *
            </label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Mật khẩu mới * (≥ 6 ký tự)
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Nhập lại mật khẩu mới *
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingPwd}
            className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-semibold"
          >
            {savingPwd ? 'Đang đổi...' : 'Cập nhật mật khẩu'}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function ProfilePage() {
  const { project } = useAuth();
  if (project) {
    return (
      <AppShell>
        <ProfileContent standalone={false} />
      </AppShell>
    );
  }
  return (
    <div className="min-h-screen bg-slate-50">
      <ProfileContent standalone />
    </div>
  );
}
