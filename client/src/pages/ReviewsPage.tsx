import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Award, Copy, Download, Printer, EyeOff, CheckCircle2 } from 'lucide-react';
import { apiFetch, downloadTextFile } from '../api/client';
import { ErrorState } from '../components/common/ErrorState';
import { LoadingState } from '../components/common/LoadingState';
import { useAuth } from '../context/AuthContext';
import type { MilestoneItem, ProgressRating, ReviewsResponse } from '../types';

const RATING_OPTIONS: Array<{ value: ProgressRating; label: string }> = [
  { value: 'EXCEEDED', label: 'Vượt tiến độ' },
  { value: 'ON_TRACK', label: 'Đúng tiến độ' },
  { value: 'SLIGHTLY_BEHIND', label: 'Chậm nhẹ' },
  { value: 'AT_RISK', label: 'Cần hỗ trợ' },
];

export default function ReviewsPage() {
  const { user } = useAuth();
  const isLeader = user?.role === 'LEADER';

  const [milestones, setMilestones] = useState<MilestoneItem[]>([]);
  const [milestoneId, setMilestoneId] = useState('');
  const [data, setData] = useState<ReviewsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // Self review form
  const [selfScore, setSelfScore] = useState(8.5);
  const [selfRating, setSelfRating] = useState<ProgressRating>('ON_TRACK');
  const [selfComment, setSelfComment] = useState('');

  // Member -> Leader feedback form
  const [fbScore, setFbScore] = useState(9.0);
  const [fbRating, setFbRating] = useState<ProgressRating>('ON_TRACK');
  const [fbComment, setFbComment] = useState('');
  const [fbAnon, setFbAnon] = useState(false);

  // Leader -> Member grading drafts keyed by memberId
  const [gradeDrafts, setGradeDrafts] = useState<
    Record<string, { score: number; rating: ProgressRating; comment: string }>
  >({});

  const loadData = useCallback(async () => {
    setError(null);
    try {
      const qs = milestoneId ? `?milestoneId=${milestoneId}` : '';
      const [mRes, rRes] = await Promise.all([
        apiFetch<MilestoneItem[]>('/api/milestones'),
        apiFetch<ReviewsResponse>(`/api/reviews${qs}`),
      ]);
      setMilestones(mRes);
      setData(rRes);

      if (rRes.mySelfReview) {
        setSelfScore(rRes.mySelfReview.score);
        setSelfRating(rRes.mySelfReview.progressRating);
        setSelfComment(rRes.mySelfReview.comment);
      } else {
        setSelfScore(8.5);
        setSelfRating('ON_TRACK');
        setSelfComment('');
      }

      if (rRes.myReviewForLeader) {
        setFbScore(rRes.myReviewForLeader.score);
        setFbRating(rRes.myReviewForLeader.progressRating);
        setFbComment(rRes.myReviewForLeader.comment);
        setFbAnon(rRes.myReviewForLeader.isAnonymous);
      } else {
        setFbScore(9.0);
        setFbRating('ON_TRACK');
        setFbComment('');
        setFbAnon(false);
      }

      if (rRes.membersSummary) {
        const drafts: Record<string, { score: number; rating: ProgressRating; comment: string }> = {};
        for (const row of rRes.membersSummary) {
          drafts[row.user.id] = {
            score: row.leaderReview?.score ?? row.stats.suggestedScore ?? 8.5,
            rating: row.leaderReview?.progressRating ?? 'ON_TRACK',
            comment: row.leaderReview?.comment ?? '',
          };
        }
        setGradeDrafts(drafts);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu đánh giá');
    } finally {
      setLoading(false);
    }
  }, [milestoneId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const showSaved = (msg: string) => {
    setSavedNotice(msg);
    setTimeout(() => setSavedNotice(null), 3000);
  };

  const handleSaveSelf = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    await apiFetch('/api/reviews', {
      method: 'PUT',
      body: JSON.stringify({
        milestoneId: milestoneId || null,
        reviewType: 'SELF',
        targetUserId: user.id,
        score: selfScore,
        progressRating: selfRating,
        comment: selfComment,
      }),
    });
    showSaved('Đã lưu phiếu Tự đánh giá của bạn!');
    await loadData();
  };

  const handleSaveMemberFeedback = async (e: FormEvent) => {
    e.preventDefault();
    if (!data?.leader) return;
    await apiFetch('/api/reviews', {
      method: 'PUT',
      body: JSON.stringify({
        milestoneId: milestoneId || null,
        reviewType: 'MEMBER_TO_LEADER',
        targetUserId: data.leader.id,
        score: fbScore,
        progressRating: fbRating,
        comment: fbComment,
        isAnonymous: fbAnon,
      }),
    });
    showSaved(
      fbAnon
        ? 'Đã gửi góp ý ẩn danh cho Nhóm trưởng!'
        : 'Đã gửi nhận xét cho Nhóm trưởng!'
    );
    await loadData();
  };

  const handleGradeMember = async (memberId: string, memberName: string) => {
    const draft = gradeDrafts[memberId];
    if (!draft) return;
    await apiFetch('/api/reviews', {
      method: 'PUT',
      body: JSON.stringify({
        milestoneId: milestoneId || null,
        reviewType: 'LEADER_TO_MEMBER',
        targetUserId: memberId,
        score: draft.score,
        progressRating: draft.rating,
        comment: draft.comment,
      }),
    });
    showSaved(`Đã lưu điểm & nhận xét cho ${memberName}!`);
    await loadData();
  };

  const handleExport = async (mode: 'copy' | 'download') => {
    const qs = milestoneId ? `?milestoneId=${milestoneId}` : '';
    const res = await apiFetch<{ markdown: string; filename: string }>(`/api/reviews/export${qs}`);
    if (mode === 'copy') {
      await navigator.clipboard.writeText(res.markdown);
      showSaved('Đã sao chép Bảng Đánh giá dạng Markdown!');
    } else {
      downloadTextFile(res.filename, res.markdown);
    }
  };

  if (loading) return <LoadingState label="Đang tải Bảng Đánh giá nhóm..." />;
  if (error || !data) {
    return <ErrorState message={error ?? 'Thiếu dữ liệu'} onRetry={loadData} />;
  }

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Award className="w-6 h-6 text-indigo-600" />
            Tự đánh giá & Chấm điểm Nhóm
          </h1>
          <p className="text-sm text-slate-500">
            Đối chiếu số liệu thực tế, điểm tham khảo tự động, tự đánh giá và nhận xét 2 chiều (có chế độ ẩn danh).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={milestoneId}
            onChange={(e) => setMilestoneId(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
          >
            <option value="">Tổng kết đồ án</option>
            {milestones.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => handleExport('copy')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Copy className="w-3.5 h-3.5" /> Copy MD
          </button>
          <button
            type="button"
            onClick={() => handleExport('download')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="w-3.5 h-3.5" /> Tải .md
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
          >
            <Printer className="w-3.5 h-3.5" /> In PDF
          </button>
        </div>
      </div>

      {savedNotice && (
        <div className="no-print rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-sm text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {savedNotice}
        </div>
      )}

      {/* Section 1: Self-Assessment (All Roles) */}
      <form
        onSubmit={handleSaveSelf}
        className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 print-clean"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">
            1. Tự đánh giá bản thân — {data.scopeTitle}
          </h2>
          <span className="text-xs text-slate-500">{user?.name}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Điểm tự đánh giá (0 – 10)
            </label>
            <input
              type="number"
              min={0}
              max={10}
              step={0.5}
              value={selfScore}
              onChange={(e) => setSelfScore(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Mức tiến độ cá nhân
            </label>
            <select
              value={selfRating}
              onChange={(e) => setSelfRating(e.target.value as ProgressRating)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              {RATING_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <textarea
          rows={2}
          placeholder="Ghi nhận kết quả đã làm, khó khăn gặp phải và kế hoạch khắc phục..."
          value={selfComment}
          onChange={(e) => setSelfComment(e.target.value)}
          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
        />

        <div className="no-print flex justify-end">
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700"
          >
            Lưu Tự đánh giá
          </button>
        </div>
      </form>

      {/* Section 2: Role-specific */}
      {isLeader && data.membersSummary ? (
        <>
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 print-clean">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                2. Nhóm trưởng chấm điểm & nhận xét từng thành viên
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Công thức <strong>Điểm tham khảo tự động</strong> (chỉ để tham khảo):{' '}
                <code>(Tỷ lệ hoàn thành × 60% + Tỷ lệ đúng hạn × 40%) × 10</code>
              </p>
            </div>

            <div className="space-y-4">
              {data.membersSummary
                .filter((row) => row.user.role === 'MEMBER')
                .map((row) => {
                  const draft = gradeDrafts[row.user.id] ?? {
                    score: row.stats.suggestedScore ?? 8.5,
                    rating: 'ON_TRACK' as ProgressRating,
                    comment: '',
                  };
                  return (
                    <div
                      key={row.user.id}
                      className="rounded-2xl border border-slate-200 p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-slate-900">
                            {row.user.name}{' '}
                            <span className="font-normal text-xs text-slate-500">
                              ({row.user.jobTitle})
                            </span>
                          </p>
                          <p className="text-xs text-slate-600 mt-0.5">
                            Done: <strong>{row.stats.completedTasks}/{row.stats.assignedTasks}</strong> ({row.stats.completionRate}%) • Đúng hạn: <strong>{row.stats.onTimeCompleted}</strong> • Quá hạn: <strong className={row.stats.overdueOpen > 0 ? 'text-rose-600' : ''}>{row.stats.overdueOpen}</strong> • Hoạt động: {row.stats.activityCount}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 text-xs">
                          <span className="px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 font-bold">
                            Điểm tham khảo:{' '}
                            {row.stats.suggestedScore !== null
                              ? `${row.stats.suggestedScore.toFixed(1)}/10`
                              : 'N/A'}
                          </span>
                          {row.selfReview && (
                            <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-semibold">
                              Tự chấm: {row.selfReview.score.toFixed(1)}/10
                            </span>
                          )}
                        </div>
                      </div>

                      {row.selfReview?.comment && (
                        <p className="text-xs text-slate-600 bg-slate-50 rounded-xl px-3 py-2">
                          <strong>Tự nhận xét:</strong> {row.selfReview.comment}
                        </p>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                        <input
                          type="number"
                          min={0}
                          max={10}
                          step={0.5}
                          value={draft.score}
                          onChange={(e) =>
                            setGradeDrafts((prev) => ({
                              ...prev,
                              [row.user.id]: { ...draft, score: Number(e.target.value) },
                            }))
                          }
                          className="rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold"
                        />
                        <select
                          value={draft.rating}
                          onChange={(e) =>
                            setGradeDrafts((prev) => ({
                              ...prev,
                              [row.user.id]: {
                                ...draft,
                                rating: e.target.value as ProgressRating,
                              },
                            }))
                          }
                          className="rounded-xl border border-slate-300 px-3 py-2 text-xs bg-white"
                        >
                          {RATING_OPTIONS.map((o) => (
                            <option key={o.value} value={o.value}>
                              {o.label}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          placeholder="Nhận xét chi tiết của Nhóm trưởng..."
                          value={draft.comment}
                          onChange={(e) =>
                            setGradeDrafts((prev) => ({
                              ...prev,
                              [row.user.id]: { ...draft, comment: e.target.value },
                            }))
                          }
                          className="sm:col-span-2 rounded-xl border border-slate-300 px-3 py-2 text-xs"
                        />
                      </div>

                      <div className="no-print flex justify-end">
                        <button
                          type="button"
                          onClick={() => handleGradeMember(row.user.id, row.user.name)}
                          className="px-3.5 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
                        >
                          Lưu điểm cho {row.user.name.split(' ').slice(-1)[0]}
                        </button>
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>

          {/* Section 3 (Leader View): Feedback received from Members */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 print-clean">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                3. Nhận xét từ Thành viên dành cho Nhóm trưởng
              </h2>
              {data.avgLeaderFeedbackScore !== null &&
                data.avgLeaderFeedbackScore !== undefined && (
                  <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold">
                    Điểm điều phối TB: {data.avgLeaderFeedbackScore.toFixed(1)}/10
                  </span>
                )}
            </div>

            {!data.memberToLeaderReviews || data.memberToLeaderReviews.length === 0 ? (
              <p className="text-sm text-slate-500">Chưa có góp ý nào trong đợt đánh giá này.</p>
            ) : (
              <div className="space-y-2.5">
                {data.memberToLeaderReviews.map((fb) => (
                  <div
                    key={fb.id}
                    className="rounded-xl border border-slate-200 p-3.5 text-sm space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-900 flex items-center gap-1.5">
                        {fb.isAnonymous && <EyeOff className="w-3.5 h-3.5 text-slate-500" />}
                        {fb.reviewerName}
                      </span>
                      <span className="text-xs font-bold text-indigo-700">
                        {fb.score.toFixed(1)}/10
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">{fb.comment}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      ) : (
        <>
          {/* Member View: Leader's review for me */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2 print-clean">
            <h2 className="text-base font-bold text-slate-900">
              2. Đánh giá của Nhóm trưởng dành cho bạn
            </h2>
            {data.leaderReviewForMe ? (
              <div className="rounded-xl bg-indigo-50/70 border border-indigo-200 p-4 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-indigo-900">
                    Điểm: {data.leaderReviewForMe.score.toFixed(1)}/10
                  </span>
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-white text-indigo-700">
                    {RATING_OPTIONS.find(
                      (o) => o.value === data.leaderReviewForMe?.progressRating
                    )?.label}
                  </span>
                </div>
                <p className="text-sm text-slate-700">{data.leaderReviewForMe.comment}</p>
              </div>
            ) : (
              <p className="text-sm text-slate-500">
                Nhóm trưởng chưa chấm điểm cho bạn ở đợt đánh giá này.
              </p>
            )}
          </div>

          {/* Member View: Feedback for Leader (with Anonymous toggle) */}
          <form
            onSubmit={handleSaveMemberFeedback}
            className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 print-clean"
          >
            <div>
              <h2 className="text-base font-bold text-slate-900">
                3. Nhận xét & góp ý dành cho Nhóm trưởng ({data.leader?.name})
              </h2>
              <p className="text-xs text-slate-500">
                Đánh giá mức độ điều phối, phân công và hỗ trợ nhóm. Bạn có thể chọn gửi ẩn danh.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Điểm điều phối (0 – 10)
                </label>
                <input
                  type="number"
                  min={0}
                  max={10}
                  step={0.5}
                  value={fbScore}
                  onChange={(e) => setFbScore(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Đánh giá tiến độ điều hành
                </label>
                <select
                  value={fbRating}
                  onChange={(e) => setFbRating(e.target.value as ProgressRating)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  {RATING_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <textarea
              rows={2}
              required
              placeholder="Góp ý chân thành để Nhóm trưởng điều phối dự án tốt hơn..."
              value={fbComment}
              onChange={(e) => setFbComment(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />

            <div className="no-print flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={fbAnon}
                  onChange={(e) => setFbAnon(e.target.checked)}
                  className="rounded text-indigo-600"
                />
                <EyeOff className="w-3.5 h-3.5 text-slate-500" />
                Gửi ẩn danh (Nhóm trưởng không thấy tên bạn ở cả bảng điểm lẫn Activity Log)
              </label>

              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700"
              >
                Gửi nhận xét Nhóm trưởng
              </button>
            </div>
          </form>
        </>
      )}
    </div>
  );
}
