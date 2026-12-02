import { useCallback, useEffect, useState } from 'react';
import {
  Sparkles,
  Copy,
  Download,
  Printer,
  Loader2,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Trash2,
  X,
} from 'lucide-react';
import { apiFetch, downloadTextFile } from '../api/client';
import { ConfirmModal } from '../components/common/ConfirmModal';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorState } from '../components/common/ErrorState';
import { LoadingState } from '../components/common/LoadingState';
import { useAuth } from '../context/AuthContext';
import type { MilestoneItem, ProgressReportItem } from '../types';
import { copyTextSafe } from '../utils/export';

export default function ReportsPage() {
  const { user, project } = useAuth();
  const isLeader = user?.role === 'LEADER';

  const [milestones, setMilestones] = useState<MilestoneItem[]>([]);
  const [history, setHistory] = useState<ProgressReportItem[]>([]);
  const [selected, setSelected] = useState<ProgressReportItem | null>(null);

  const [scopeType, setScopeType] = useState<'DATE_RANGE' | 'MILESTONE'>('DATE_RANGE');
  const [days, setDays] = useState(7);
  const [milestoneId, setMilestoneId] = useState('');
  const [includeReviews, setIncludeReviews] = useState(false);

  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [deletingReport, setDeletingReport] = useState<ProgressReportItem | null>(null);

  const loadDetail = useCallback(
    async (reportId: string) => {
      if (!project) return;
      const detail = await apiFetch<ProgressReportItem>(
        `/api/projects/${project.id}/ai-reports/${reportId}`
      );
      setSelected(detail);
    },
    [project]
  );

  const loadAll = useCallback(async () => {
    if (!project) return;
    setLoadError(null);
    try {
      const [mRes, hRes] = await Promise.all([
        apiFetch<MilestoneItem[]>('/api/milestones'),
        apiFetch<ProgressReportItem[]>(`/api/projects/${project.id}/ai-reports`),
      ]);
      setMilestones(mRes);
      setHistory(hRes);
      if (mRes.length > 0 && !milestoneId) {
        const active = mRes.find((m) => m.status === 'ACTIVE') ?? mRes[0];
        setMilestoneId(active.id);
      }
      if (hRes.length > 0) {
        await loadDetail(hRes[0].id);
      } else {
        setSelected(null);
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Không thể tải lịch sử báo cáo');
    } finally {
      setLoading(false);
    }
  }, [project, loadDetail, milestoneId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleGenerate = async () => {
    if (!project || !isLeader) return;
    setGenerating(true);
    setActionError(null);
    try {
      const created = await apiFetch<ProgressReportItem>(
        `/api/projects/${project.id}/ai-report`,
        {
          method: 'POST',
          body: JSON.stringify({
            scopeType,
            days: scopeType === 'DATE_RANGE' ? days : undefined,
            milestoneId: scopeType === 'MILESTONE' ? milestoneId : null,
            includeReviews,
          }),
        }
      );
      setSelected(created);
      const hRes = await apiFetch<ProgressReportItem[]>(
        `/api/projects/${project.id}/ai-reports`
      );
      setHistory(hRes);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Tạo báo cáo thất bại');
    } finally {
      setGenerating(false);
    }
  };

  const handleDeleteReport = async () => {
    if (!project || !deletingReport) return;
    const target = deletingReport;
    setDeletingReport(null);
    setActionError(null);
    try {
      await apiFetch(`/api/projects/${project.id}/ai-reports/${target.id}`, {
        method: 'DELETE',
      });
      const nextHistory = history.filter((item) => item.id !== target.id);
      setHistory(nextHistory);
      if (selected?.id === target.id) {
        if (nextHistory.length > 0) {
          await loadDetail(nextHistory[0].id);
        } else {
          setSelected(null);
        }
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Không thể xóa báo cáo');
    }
  };

  const handleCopy = async () => {
    if (!selected?.contentMarkdown) return;
    const ok = await copyTextSafe(selected.contentMarkdown);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } else {
      setActionError('Trình duyệt không hỗ trợ copy tự động — bạn hãy dùng nút Tải file .md.');
    }
  };

  const handleDownload = () => {
    if (!selected?.contentMarkdown) return;
    downloadTextFile(
      `bao-cao-tien-do-${selected.createdAt.slice(0, 10)}.md`,
      selected.contentMarkdown
    );
  };

  if (loading) return <LoadingState label="Đang tải Báo cáo tiến độ AI..." />;
  if (loadError) return <ErrorState message={loadError} onRetry={loadAll} />;

  const c = selected?.contentJson;

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-indigo-600" />
            Báo cáo Tiến độ AI
          </h1>
          <p className="text-sm text-slate-500">
            Tổng hợp tự động ở tầng server từ dữ liệu PostgreSQL thật (kèm Fallback Mode an toàn khi demo).
          </p>
        </div>
      </div>

      {actionError && (
        <div className="no-print rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 flex items-center justify-between gap-2 text-xs text-rose-700">
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="text-rose-500 hover:text-rose-700"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Leader Generator Bar */}
      {isLeader && (
        <div className="no-print bg-white rounded-2xl border border-indigo-200 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 text-sm">
            <select
              value={scopeType}
              onChange={(e) => setScopeType(e.target.value as 'DATE_RANGE' | 'MILESTONE')}
              className="rounded-xl border border-slate-300 px-3 py-2 bg-white text-xs font-medium"
            >
              <option value="DATE_RANGE">Theo khoảng thời gian</option>
              <option value="MILESTONE">Theo Milestone</option>
            </select>

            {scopeType === 'DATE_RANGE' ? (
              <select
                value={days}
                onChange={(e) => setDays(Number(e.target.value))}
                className="rounded-xl border border-slate-300 px-3 py-2 bg-white text-xs font-medium"
              >
                <option value={7}>7 ngày gần nhất</option>
                <option value={14}>14 ngày gần nhất</option>
                <option value={30}>30 ngày gần nhất</option>
              </select>
            ) : (
              <select
                value={milestoneId}
                onChange={(e) => setMilestoneId(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2 bg-white text-xs font-medium"
              >
                {milestones.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title}
                  </option>
                ))}
              </select>
            )}

            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 px-2.5 py-2 rounded-xl border border-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={includeReviews}
                onChange={(e) => setIncludeReviews(e.target.checked)}
                className="rounded text-indigo-600"
              />
              Kèm tóm tắt đánh giá nội bộ
            </label>
          </div>

          <button
            type="button"
            disabled={generating}
            onClick={handleGenerate}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-semibold transition"
          >
            {generating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Đang tổng hợp dữ liệu & phân tích AI...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                Tạo Báo cáo AI mới
              </>
            )}
          </button>
        </div>
      )}

      {/* History + Detail Split */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-5">
        <div className="no-print space-y-2">
          <h2 className="text-xs font-bold uppercase text-slate-500 px-1">
            Lịch sử báo cáo ({history.length})
          </h2>
          {history.length === 0 ? (
            <p className="text-xs text-slate-500 px-1">Chưa có báo cáo nào.</p>
          ) : (
            <div className="space-y-2">
              {history.map((item) => (
                <div
                  key={item.id}
                  onClick={() => loadDetail(item.id)}
                  className={`w-full text-left rounded-xl p-3 border transition bg-white cursor-pointer ${
                    selected?.id === item.id
                      ? 'border-indigo-500 ring-2 ring-indigo-100'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        item.source === 'AI'
                          ? 'bg-indigo-100 text-indigo-700'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {item.source === 'AI' ? 'AI (Gemini)' : 'Fallback Mode'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] text-slate-400">
                        {new Date(item.createdAt).toLocaleDateString('vi-VN')}
                      </span>
                      {isLeader && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeletingReport(item);
                          }}
                          className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                          title="Xóa báo cáo này"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-xs font-semibold text-slate-800 mt-1.5 truncate">
                    {item.milestone ? item.milestone.title : 'Báo cáo theo khoảng ngày'}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {new Date(item.createdAt).toLocaleTimeString('vi-VN', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-3">
          {!selected || !c ? (
            <EmptyState
              title="Chưa có báo cáo tiến độ nào"
              description="Nhóm trưởng có thể bấm nút 'Tạo Báo cáo AI mới' ở trên để tổng hợp dữ liệu dự án."
            />
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-6 print-clean">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                        selected.source === 'AI'
                          ? 'bg-indigo-100 text-indigo-700'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {selected.source === 'AI' ? 'AI (Gemini)' : 'Fallback Mode (Rule-based)'}
                    </span>
                    <span className="text-xs text-slate-500">
                      Tạo lúc {new Date(selected.createdAt).toLocaleString('vi-VN')}
                    </span>
                  </div>
                  <h2 className="text-xl font-bold text-slate-900 mt-2">
                    Báo cáo Tiến độ — {project?.name}
                  </h2>
                </div>

                <div className="no-print flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {copied ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Đã copy
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" /> Copy MD
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownload}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Download className="w-3.5 h-3.5" /> Tải .md
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
                  >
                    <Printer className="w-3.5 h-3.5" /> In PDF
                  </button>
                </div>
              </div>

              {/* 1. Overview */}
              <section className="space-y-1.5">
                <h3 className="text-sm font-bold text-indigo-900 uppercase">
                  1. Tổng quan tiến độ
                </h3>
                <p className="text-sm text-slate-700 leading-relaxed">{c.overview.summary}</p>
              </section>

              {/* 2. Recent Updates */}
              <section className="space-y-1.5">
                <h3 className="text-sm font-bold text-indigo-900 uppercase">
                  2. Các cập nhật nổi bật gần đây
                </h3>
                <ul className="list-disc pl-5 text-sm text-slate-700 space-y-1">
                  {c.recentUpdates.map((u, i) => (
                    <li key={i}>{u}</li>
                  ))}
                </ul>
              </section>

              {/* 3. Overdue & Upcoming */}
              <section className="space-y-2.5">
                <h3 className="text-sm font-bold text-indigo-900 uppercase">
                  3. Công việc quá hạn & sắp đến hạn
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-3.5 space-y-1.5">
                    <p className="text-xs font-bold text-rose-800 flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5" /> Quá hạn (
                      {c.overdueAndUpcoming.overdue.length})
                    </p>
                    {c.overdueAndUpcoming.overdue.length === 0 ? (
                      <p className="text-xs text-slate-600">Không có công việc quá hạn.</p>
                    ) : (
                      <ul className="space-y-1 text-xs text-slate-800">
                        {c.overdueAndUpcoming.overdue.map((t, i) => (
                          <li key={i}>
                            • <strong>{t.title}</strong> ({t.assignee} — trễ {t.daysOverdue} ngày)
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5 space-y-1.5">
                    <p className="text-xs font-bold text-amber-800">
                      Sắp đến hạn ({c.overdueAndUpcoming.upcoming.length})
                    </p>
                    {c.overdueAndUpcoming.upcoming.length === 0 ? (
                      <p className="text-xs text-slate-600">Không có công việc sắp đến hạn.</p>
                    ) : (
                      <ul className="space-y-1 text-xs text-slate-800">
                        {c.overdueAndUpcoming.upcoming.map((t, i) => (
                          <li key={i}>
                            • <strong>{t.title}</strong> ({t.assignee} — còn {t.daysRemaining} ngày)
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </section>

              {/* 4. Tool Transparency */}
              <section className="space-y-2">
                <h3 className="text-sm font-bold text-indigo-900 uppercase">
                  4. Minh bạch công cụ & Cách thực hiện
                </h3>
                {c.toolTransparency.length === 0 ? (
                  <p className="text-xs text-slate-500">Chưa có khai báo công cụ nào trong phạm vi này.</p>
                ) : (
                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                        <tr>
                          <th className="px-3 py-2">Thành viên</th>
                          <th className="px-3 py-2">Công cụ</th>
                          <th className="px-3 py-2">Công việc</th>
                          <th className="px-3 py-2">Mục đích sử dụng</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {c.toolTransparency.map((t, i) => (
                          <tr key={i}>
                            <td className="px-3 py-2 font-semibold text-slate-800">{t.memberName}</td>
                            <td className="px-3 py-2">
                              {t.toolName}{' '}
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700">
                                {t.category}
                              </span>
                            </td>
                            <td className="px-3 py-2 text-slate-600">{t.taskTitle}</td>
                            <td className="px-3 py-2 text-slate-700">{t.purpose}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              {/* 5. Rules & Next Steps */}
              <section className="space-y-2">
                <h3 className="text-sm font-bold text-indigo-900 uppercase">
                  5. Tuân thủ nội quy, nhận xét & Gợi ý hành động tiếp theo
                </h3>
                <ul className="list-disc pl-5 text-sm text-slate-700 space-y-1">
                  {c.rulesAndNextSteps.ruleNotes.map((n, i) => (
                    <li key={i}>{n}</li>
                  ))}
                </ul>
                {c.rulesAndNextSteps.reviewSummary && (
                  <p className="text-xs bg-indigo-50 border border-indigo-200 rounded-xl px-3.5 py-2.5 text-indigo-900">
                    <strong>Tóm tắt đánh giá nội bộ:</strong> {c.rulesAndNextSteps.reviewSummary}
                  </p>
                )}
                <div className="pt-1">
                  <p className="text-xs font-bold text-slate-800 mb-1">
                    Hành động ưu tiên tiếp theo:
                  </p>
                  <ol className="list-decimal pl-5 text-sm text-slate-800 space-y-1">
                    {c.rulesAndNextSteps.nextActions.map((a, i) => (
                      <li key={i}>{a}</li>
                    ))}
                  </ol>
                </div>
              </section>
            </div>
          )}
        </div>
      </div>

      <ConfirmModal
        open={Boolean(deletingReport)}
        title="Xóa báo cáo tiến độ"
        description="Bạn chắc chắn muốn xóa bản báo cáo này khỏi lịch sử dự án? Thao tác không thể hoàn tác."
        confirmText="Xóa báo cáo"
        danger
        onCancel={() => setDeletingReport(null)}
        onConfirm={handleDeleteReport}
      />
    </div>
  );
}
