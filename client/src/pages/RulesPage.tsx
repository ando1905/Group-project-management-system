import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  ShieldCheck,
  Pin,
  Plus,
  CheckCircle2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { apiFetch } from '../api/client';
import { ConfirmModal } from '../components/common/ConfirmModal';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorState } from '../components/common/ErrorState';
import { LoadingState } from '../components/common/LoadingState';
import { useAuth } from '../context/AuthContext';
import type { ProjectRuleItem, RuleCategory, RuleSeverity } from '../types';

export default function RulesPage() {
  const { user, project } = useAuth();
  const isLeader = user?.role === 'LEADER';

  const [rules, setRules] = useState<ProjectRuleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Create form
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<RuleCategory>('GENERAL');
  const [severity, setSeverity] = useState<RuleSeverity>('REQUIRED');
  const [isPinned, setIsPinned] = useState(true);
  const [deletingRule, setDeletingRule] = useState<ProjectRuleItem | null>(null);

  const loadRules = useCallback(async () => {
    setError(null);
    try {
      const res = await apiFetch<ProjectRuleItem[]>('/api/rules');
      setRules(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải nội quy nhóm');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRules();
  }, [loadRules]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/rules', {
        method: 'POST',
        body: JSON.stringify({ title, description, category, severity, isPinned }),
      });
      setTitle('');
      setDescription('');
      setShowForm(false);
      await loadRules();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể thêm nội quy');
    }
  };

  const handleApplyPreset = async () => {
    try {
      const res = await apiFetch<{ addedCount: number }>('/api/rules/apply-preset', {
        method: 'POST',
        body: JSON.stringify({ projectType: project?.projectType }),
      });
      setNotice(
        res.addedCount > 0
          ? `Đã thêm ${res.addedCount} nội quy gợi ý theo mẫu ${project?.projectType}.`
          : 'Tất cả nội quy mẫu của loại dự án này đã tồn tại.'
      );
      setTimeout(() => setNotice(null), 3500);
      await loadRules();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể áp dụng nội quy mẫu');
    }
  };

  const handleAcknowledge = async (ruleId: string) => {
    await apiFetch(`/api/rules/${ruleId}/acknowledge`, { method: 'POST' });
    await loadRules();
  };

  const handleTogglePin = async (r: ProjectRuleItem) => {
    await apiFetch(`/api/rules/${r.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isPinned: !r.isPinned }),
    });
    await loadRules();
  };

  const handleDelete = async () => {
    if (!deletingRule) return;
    const ruleId = deletingRule.id;
    setDeletingRule(null);
    await apiFetch(`/api/rules/${ruleId}`, { method: 'DELETE' });
    await loadRules();
  };

  if (loading) return <LoadingState label="Đang tải Nội quy nhóm..." />;
  if (error) return <ErrorState message={error} onRetry={loadRules} />;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Nội quy nhóm (Team Rules)</h1>
          <p className="text-sm text-slate-500">
            Quy ước làm việc chung do Nhóm trưởng thiết lập; thành viên xác nhận cam kết tuân thủ.
          </p>
        </div>

        {isLeader && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleApplyPreset}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-700 text-xs font-semibold hover:bg-indigo-100"
            >
              <Sparkles className="w-4 h-4" />
              Áp dụng gợi ý theo loại đồ án
            </button>
            <button
              type="button"
              onClick={() => setShowForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700"
            >
              <Plus className="w-4 h-4" /> Thêm nội quy
            </button>
          </div>
        )}
      </div>

      {notice && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-sm text-emerald-800">
          {notice}
        </div>
      )}

      {showForm && isLeader && (
        <form
          onSubmit={handleCreate}
          className="bg-white rounded-2xl border border-indigo-200 p-5 space-y-3"
        >
          <h2 className="text-sm font-bold text-slate-900">Thêm nội quy mới</h2>
          <input
            type="text"
            required
            placeholder="Tiêu đề nội quy *"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <textarea
            rows={2}
            placeholder="Mô tả chi tiết cách tuân thủ..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as RuleCategory)}
              className="rounded-xl border border-slate-300 px-3 py-2 bg-white"
            >
              <option value="DEADLINE">Deadline</option>
              <option value="REVIEW">Review</option>
              <option value="AI_TOOL">Dùng AI & Công cụ</option>
              <option value="COMMUNICATION">Giao tiếp</option>
              <option value="GENERAL">Chung</option>
            </select>
            <select
              value={severity}
              onChange={(e) => setSeverity(e.target.value as RuleSeverity)}
              className="rounded-xl border border-slate-300 px-3 py-2 bg-white"
            >
              <option value="REQUIRED">Bắt buộc</option>
              <option value="RECOMMENDED">Khuyến nghị</option>
            </select>
            <label className="inline-flex items-center gap-1.5 font-medium text-slate-700">
              <input
                type="checkbox"
                checked={isPinned}
                onChange={(e) => setIsPinned(e.target.checked)}
              />
              Ghim lên đầu bảng công việc
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-3.5 py-2 text-xs text-slate-600"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold"
            >
              Lưu nội quy
            </button>
          </div>
        </form>
      )}

      {rules.length === 0 ? (
        <EmptyState
          title="Chưa có nội quy nhóm nào"
          description="Nhóm trưởng có thể thêm nội quy thủ công hoặc áp dụng bộ nội quy gợi ý theo loại đồ án."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {rules.map((r) => (
            <div
              key={r.id}
              className={`bg-white rounded-2xl border p-5 flex flex-col justify-between gap-4 ${
                r.isPinned ? 'border-indigo-300 ring-1 ring-indigo-100' : 'border-slate-200'
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        r.severity === 'REQUIRED'
                          ? 'bg-rose-100 text-rose-700'
                          : 'bg-sky-100 text-sky-700'
                      }`}
                    >
                      {r.severity === 'REQUIRED' ? 'BẮT BUỘC' : 'KHUYẾN NGHỊ'}
                    </span>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                      {r.category}
                    </span>
                    {r.isPinned && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-indigo-700">
                        <Pin className="w-3 h-3" /> Đang ghim
                      </span>
                    )}
                  </div>

                  {isLeader && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleTogglePin(r)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50"
                        title={r.isPinned ? 'Bỏ ghim' : 'Ghim lên đầu bảng'}
                      >
                        <Pin className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingRule(r)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                        title="Xóa nội quy"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                <h3 className="text-base font-bold text-slate-900">{r.title}</h3>
                {r.description && (
                  <p className="text-sm text-slate-600">{r.description}</p>
                )}
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                <div className="flex items-center gap-1.5 text-xs text-slate-600">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <span>
                    <strong>
                      {r.ackCount}/{r.totalMembers}
                    </strong>{' '}
                    thành viên đã đồng ý
                  </span>
                </div>

                {r.acknowledgedByMe ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-xl">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Đã cam kết
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleAcknowledge(r.id)}
                    className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700"
                  >
                    Đã đọc & Đồng ý
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmModal
        open={Boolean(deletingRule)}
        title="Xóa nội quy nhóm"
        description={`Bạn chắc chắn muốn xóa nội quy "${deletingRule?.title ?? ''}"?`}
        confirmText="Xóa nội quy"
        onConfirm={handleDelete}
        onCancel={() => setDeletingRule(null)}
      />
    </div>
  );
}
