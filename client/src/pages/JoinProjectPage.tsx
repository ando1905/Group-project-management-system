import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Loader2, AlertTriangle } from 'lucide-react';
import { apiFetch } from '../api/client';
import { PENDING_JOIN_KEY, useAuth } from '../context/AuthContext';
import type { ProjectConfig } from '../types';

export default function JoinProjectPage() {
  const { code } = useParams<{ code: string }>();
  const { user, loading, selectProject } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (loading) return;
    if (!code) {
      navigate('/projects', { replace: true });
      return;
    }

    if (!user) {
      sessionStorage.setItem(PENDING_JOIN_KEY, code);
      navigate('/login', { replace: true });
      return;
    }

    apiFetch<{ project: ProjectConfig }>('/api/projects/join', {
      method: 'POST',
      body: JSON.stringify({ inviteCodeOrLink: code }),
    })
      .then(async (res) => {
        await selectProject(res.project.id);
        navigate('/dashboard', { replace: true });
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Link mời không hợp lệ hoặc đã hết hạn');
      });
  }, [code, user, loading, selectProject, navigate]);

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-4">
        {error ? (
          <>
            <AlertTriangle className="w-10 h-10 text-rose-600 mx-auto" />
            <h1 className="text-lg font-bold text-slate-900">Không thể tham gia dự án</h1>
            <p className="text-sm text-rose-600">{error}</p>
            <button
              type="button"
              onClick={() => navigate('/projects', { replace: true })}
              className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold"
            >
              Về danh sách dự án
            </button>
          </>
        ) : (
          <>
            <Loader2 className="w-8 h-8 text-indigo-600 animate-spin mx-auto" />
            <p className="text-sm font-medium text-slate-700">
              Đang tham gia dự án bằng mã mời <strong>{code}</strong>...
            </p>
          </>
        )}
      </div>
    </div>
  );
}
