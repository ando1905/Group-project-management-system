import { useEffect, useState } from 'react';
import { CheckCircle2, Database, Loader2, XCircle } from 'lucide-react';

interface HealthStatus {
  status: string;
  database: string;
  timestamp: string;
}

const API_BASE = import.meta.env.VITE_API_BASE_URL || '';

export default function App() {
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${API_BASE}/api/health`)
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return (await res.json()) as HealthStatus;
      })
      .then((data) => {
        setHealth(data);
        setError(null);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'Không thể kết nối máy chủ');
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <div className="max-w-lg w-full bg-white rounded-2xl shadow-sm border border-slate-200 p-8 space-y-5">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-600">
            <Database className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Hệ thống Quản lý Đồ án Nhóm
            </h1>
            <p className="text-sm text-slate-500">
              Giai đoạn Chuẩn bị (React + Express + PostgreSQL)
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          {loading ? (
            <div className="flex items-center gap-2 text-slate-600 text-sm">
              <Loader2 className="w-4 h-4 animate-spin" />
              Đang kiểm tra kết nối backend & PostgreSQL...
            </div>
          ) : error ? (
            <div className="flex items-center gap-2 text-rose-600 text-sm">
              <XCircle className="w-4 h-4 shrink-0" />
              <span>Chưa kết nối được API: {error}</span>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-emerald-700 text-sm font-medium">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                Backend: {health?.status} • PostgreSQL: {health?.database}
              </span>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
