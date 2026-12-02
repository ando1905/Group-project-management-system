import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import {
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  Wrench,
  Activity,
  ArrowUpRight,
  RefreshCw,
  Download,
} from 'lucide-react';
import { apiFetch } from '../api/client';
import { useAutoRefresh } from '../hooks/useAutoRefresh';
import { ErrorState } from '../components/common/ErrorState';
import { LoadingState } from '../components/common/LoadingState';
import { IslandSvgScene } from '../components/island/IslandSvgScene';
import { downloadCsv } from '../utils/export';
import type {
  ActivityLogItem,
  ContributionsResponse,
  IslandSnapshot,
  MilestoneItem,
  ToolAnalyticsResponse,
} from '../types';

export default function DashboardPage() {
  const [milestones, setMilestones] = useState<MilestoneItem[]>([]);
  const [milestoneId, setMilestoneId] = useState('');
  const [days, setDays] = useState('');

  const [contrib, setContrib] = useState<ContributionsResponse | null>(null);
  const [tools, setTools] = useState<ToolAnalyticsResponse | null>(null);
  const [island, setIsland] = useState<IslandSnapshot | null>(null);
  const [activities, setActivities] = useState<ActivityLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setError(null);
    try {
      const params = new URLSearchParams();
      if (milestoneId) params.set('milestoneId', milestoneId);
      if (days) params.set('days', days);
      const qs = params.toString() ? `?${params.toString()}` : '';

      const [mRes, cRes, tRes, iRes, aRes] = await Promise.all([
        apiFetch<MilestoneItem[]>('/api/milestones'),
        apiFetch<ContributionsResponse>(`/api/analytics/contributions${qs}`),
        apiFetch<ToolAnalyticsResponse>(`/api/analytics/tools${qs}`),
        apiFetch<IslandSnapshot>('/api/analytics/island'),
        apiFetch<ActivityLogItem[]>(`/api/activities?limit=15${days ? `&days=${days}` : ''}`),
      ]);
      setMilestones(mRes);
      setContrib(cRes);
      setTools(tRes);
      setIsland(iRes);
      setActivities(aRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu Dashboard');
    } finally {
      setLoading(false);
    }
  }, [milestoneId, days]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleManualRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await loadData();
    } finally {
      setRefreshing(false);
    }
  }, [loadData]);

  useAutoRefresh(handleManualRefresh);

  if (loading) return <LoadingState label="Đang tổng hợp Dashboard đóng góp..." />;
  if (error || !contrib || !tools || !island) {
    return <ErrorState message={error ?? 'Thiếu dữ liệu'} onRetry={loadData} />;
  }

  const chartData = contrib.members.map((m) => ({
    name: m.user.name.split(' ').slice(-2).join(' '),
    'Đúng hạn': m.onTimeCompleted,
    'Trễ hạn': m.lateCompleted,
    'Đang làm': m.inProgress,
    'Quá hạn': m.overdueOpen,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dashboard Tiến độ & Đóng góp</h1>
          <p className="text-sm text-slate-500">
            Theo dõi hiệu suất từng thành viên, công cụ sử dụng và dòng hoạt động thực tế.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={refreshing}
            onClick={handleManualRefresh}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            title="Làm mới số liệu Dashboard"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Làm mới</span>
          </button>
          <select
            value={milestoneId}
            onChange={(e) => setMilestoneId(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
          >
            <option value="">Tất cả Milestone</option>
            {milestones.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title}
              </option>
            ))}
          </select>

          <select
            value={days}
            onChange={(e) => setDays(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
          >
            <option value="">Toàn dự án</option>
            <option value="7">7 ngày gần nhất</option>
            <option value="14">14 ngày gần nhất</option>
            <option value="30">30 ngày gần nhất</option>
          </select>
        </div>
      </div>

      {/* KPIs + Mini Island Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 grid grid-cols-2 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
              <span>HOÀN THÀNH</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            </div>
            <p className="text-3xl font-bold text-slate-900 mt-2">
              {contrib.summary.completionRate}%
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {contrib.summary.doneTasks}/{contrib.summary.totalTasks} công việc Done
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
              <span>QUÁ HẠN</span>
              <AlertTriangle className="w-4 h-4 text-rose-600" />
            </div>
            <p className="text-3xl font-bold text-rose-600 mt-2">
              {contrib.summary.overdueTasks}
            </p>
            <p className="text-xs text-slate-500 mt-1">Công việc cần xử lý ngay</p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
              <span>CAM KẾT NỘI QUY</span>
              <ShieldCheck className="w-4 h-4 text-indigo-600" />
            </div>
            <p className="text-3xl font-bold text-indigo-700 mt-2">
              {contrib.summary.ruleAckRate}%
            </p>
            <p className="text-xs text-slate-500 mt-1">Tỷ lệ xác nhận nội quy nhóm</p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
              <span>NHẬT KÝ CÔNG CỤ</span>
              <Wrench className="w-4 h-4 text-sky-600" />
            </div>
            <p className="text-3xl font-bold text-slate-900 mt-2">
              {tools.totalUsages}
            </p>
            <p className="text-xs text-slate-500 mt-1">Lượt khai báo công cụ & AI</p>
          </div>
        </div>

        {/* Mini Island Card */}
        <Link
          to="/island"
          className="bg-white rounded-2xl border border-slate-200 hover:border-indigo-300 p-3 flex flex-col justify-between transition group"
        >
          <IslandSvgScene
            percent={island.completionRate}
            weather={island.weather}
            overdueCount={island.overdueCount}
            projectType={island.projectType}
            compact
            showThemeBadge
          />
          <div className="flex items-center justify-between pt-2.5 px-1">
            <div>
              <p className="text-sm font-bold text-slate-900">Đảo Tiến Độ</p>
              <p className="text-xs text-slate-500">{island.stageLabel}</p>
            </div>
            <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-600" />
          </div>
        </Link>
      </div>

      {/* Contribution Chart + Table */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <h2 className="text-sm font-bold text-slate-900 mb-4">
            Biểu đồ đóng góp theo thành viên
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Đúng hạn" stackId="a" fill="#10B981" />
                <Bar dataKey="Trễ hạn" stackId="a" fill="#F59E0B" />
                <Bar dataKey="Đang làm" stackId="a" fill="#6366F1" />
                <Bar dataKey="Quá hạn" stackId="a" fill="#EF4444" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 overflow-x-auto">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-sm font-bold text-slate-900">
              Chi tiết chỉ số đóng góp thành viên
            </h2>
            <button
              type="button"
              onClick={() =>
                downloadCsv(
                  `dong-gop-thanh-vien-${new Date().toISOString().slice(0, 10)}.csv`,
                  [
                    'Thành viên',
                    'Email',
                    'Vai trò',
                    'Hoàn thành',
                    'Được giao',
                    'Tỷ lệ (%)',
                    'Đúng hạn',
                    'Trễ hạn',
                    'Quá hạn',
                    'Hoạt động',
                    'Điểm gợi ý',
                  ],
                  contrib.members.map((m) => [
                    m.user.name,
                    m.user.email,
                    m.user.role,
                    m.completedTasks,
                    m.assignedTasks,
                    m.completionRate,
                    m.onTimeCompleted,
                    m.lateCompleted,
                    m.overdueOpen,
                    m.activityCount,
                    m.suggestedScore ?? '',
                  ])
                )
              }
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 hover:border-emerald-300 text-xs font-semibold text-slate-700 hover:text-emerald-700"
              title="Xuất bảng đóng góp ra file Excel (.csv)"
            >
              <Download className="w-3.5 h-3.5 text-emerald-600" />
              Xuất CSV
            </button>
          </div>
          <table className="w-full text-xs text-left">
            <thead className="text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-2">Thành viên</th>
                <th className="py-2 text-center">Done/Giao</th>
                <th className="py-2 text-center">Đúng/Trễ</th>
                <th className="py-2 text-center">Quá hạn</th>
                <th className="py-2 text-center">Hoạt động</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {contrib.members.map((m) => (
                <tr key={m.user.id}>
                  <td className="py-2.5 font-semibold text-slate-800">{m.user.name}</td>
                  <td className="py-2.5 text-center">
                    {m.completedTasks}/{m.assignedTasks} ({m.completionRate}%)
                  </td>
                  <td className="py-2.5 text-center">
                    <span className="text-emerald-700 font-semibold">{m.onTimeCompleted}</span> /{' '}
                    <span className="text-amber-700">{m.lateCompleted}</span>
                  </td>
                  <td className="py-2.5 text-center">
                    <span className={m.overdueOpen > 0 ? 'text-rose-600 font-bold' : 'text-slate-400'}>
                      {m.overdueOpen}
                    </span>
                  </td>
                  <td className="py-2.5 text-center text-slate-600">{m.activityCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Tool Usage Transparency + Recent Activity Log */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <Wrench className="w-4 h-4 text-indigo-600" />
              Thống kê sử dụng công cụ & AI
            </h2>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {tools.topTools.slice(0, 8).map((t) => (
              <span
                key={t.toolName}
                className="text-xs px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-800 font-medium"
              >
                {t.toolName} ({t.count})
              </span>
            ))}
          </div>

          <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 text-xs">
            {tools.usages.slice(0, 10).map((u) => (
              <div key={u.id} className="py-2.5 space-y-0.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">
                    {u.user.name} → {u.toolName}{' '}
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                      {u.category}
                    </span>
                  </span>
                  <span className="text-[11px] text-slate-400 truncate max-w-[180px]">
                    {u.task.title}
                  </span>
                </div>
                <p className="text-slate-600">{u.purpose}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
            <Activity className="w-4 h-4 text-indigo-600" />
            Lịch sử hoạt động gần đây (Activity Log)
          </h2>
          <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 text-xs">
            {activities.map((a) => (
              <div key={a.id} className="py-2.5 flex items-start justify-between gap-3">
                <div>
                  <p className="text-slate-800">{a.summary}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {a.actor ? a.actor.name : 'Ẩn danh / Hệ thống'} • {a.action}
                  </p>
                </div>
                <span className="text-[11px] text-slate-400 shrink-0">
                  {new Date(a.createdAt).toLocaleDateString('vi-VN')}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
