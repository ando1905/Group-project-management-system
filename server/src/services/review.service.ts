import { prisma } from '../lib/prisma.js';
import type { AuthUser } from '../middleware/auth.js';
import { getContributionMetrics } from './analytics.service.js';

export function buildReviewScopeKey(milestoneId?: string | null): string {
  return milestoneId ? `MILESTONE:${milestoneId}` : 'OVERALL';
}

const PROGRESS_LABELS: Record<string, string> = {
  EXCEEDED: 'Vượt tiến độ',
  ON_TRACK: 'Đúng tiến độ',
  SLIGHTLY_BEHIND: 'Chậm nhẹ',
  AT_RISK: 'Cần hỗ trợ',
};

export async function getReviewsPayload(
  projectId: string,
  user: AuthUser,
  milestoneId?: string
) {
  const scopeKey = buildReviewScopeKey(milestoneId);

  const [reviews, contributions, leaderUser, milestone] = await Promise.all([
    prisma.teamReview.findMany({
      where: { projectId, scopeKey },
      include: {
        reviewer: { select: { id: true, name: true, avatarColor: true, role: true } },
        targetUser: { select: { id: true, name: true, avatarColor: true, role: true } },
      },
      orderBy: { updatedAt: 'desc' },
    }),
    getContributionMetrics(projectId, { milestoneId }),
    prisma.projectMember
      .findFirst({
        where: { projectId, role: 'LEADER' },
        include: {
          user: {
            select: { id: true, name: true, email: true, jobTitle: true, avatarColor: true },
          },
        },
      })
      .then((m) => (m ? { ...m.user, role: m.role } : null)),
    milestoneId
      ? prisma.milestone.findUnique({ where: { id: milestoneId }, select: { id: true, title: true } })
      : Promise.resolve(null),
  ]);

  const toDto = (r: (typeof reviews)[number], hideReviewer: boolean) => ({
    id: r.id,
    milestoneId: r.milestoneId,
    scopeKey: r.scopeKey,
    reviewType: r.reviewType,
    reviewerId: hideReviewer ? null : r.reviewerId,
    reviewerName: hideReviewer ? 'Thành viên ẩn danh' : r.reviewer.name,
    reviewerAvatarColor: hideReviewer ? '#64748B' : r.reviewer.avatarColor,
    targetUserId: r.targetUserId,
    targetUserName: r.targetUser.name,
    score: Number(r.score),
    progressRating: r.progressRating,
    comment: r.comment,
    isAnonymous: r.isAnonymous,
    updatedAt: r.updatedAt,
  });

  const mySelfReviewRow = reviews.find(
    (r) => r.reviewType === 'SELF' && r.reviewerId === user.id
  );
  const mySelfReview = mySelfReviewRow ? toDto(mySelfReviewRow, false) : null;

  if (user.role === 'LEADER') {
    const membersSummary = contributions.members.map((m) => {
      const selfRow = reviews.find(
        (r) => r.reviewType === 'SELF' && r.targetUserId === m.user.id
      );
      const leaderRow = reviews.find(
        (r) => r.reviewType === 'LEADER_TO_MEMBER' && r.targetUserId === m.user.id
      );
      return {
        user: m.user,
        stats: {
          assignedTasks: m.assignedTasks,
          completedTasks: m.completedTasks,
          completionRate: m.completionRate,
          onTimeCompleted: m.onTimeCompleted,
          lateCompleted: m.lateCompleted,
          overdueOpen: m.overdueOpen,
          activityCount: m.activityCount,
          suggestedScore: m.suggestedScore,
        },
        selfReview: selfRow ? toDto(selfRow, false) : null,
        leaderReview: leaderRow ? toDto(leaderRow, false) : null,
      };
    });

    const memberToLeaderReviews = reviews
      .filter((r) => r.reviewType === 'MEMBER_TO_LEADER')
      .map((r) => toDto(r, r.isAnonymous));

    const avgLeaderFeedbackScore =
      memberToLeaderReviews.length === 0
        ? null
        : Math.round(
            (memberToLeaderReviews.reduce((acc, r) => acc + r.score, 0) /
              memberToLeaderReviews.length) *
              10
          ) / 10;

    return {
      scopeKey,
      scopeTitle: milestone ? milestone.title : 'Tổng kết đồ án',
      leader: leaderUser,
      mySelfReview,
      membersSummary,
      memberToLeaderReviews,
      avgLeaderFeedbackScore,
    };
  }

  // MEMBER view: strictly scoped to own reviews
  const myStats = contributions.members.find((m) => m.user.id === user.id) ?? null;
  const leaderReviewForMeRow = reviews.find(
    (r) => r.reviewType === 'LEADER_TO_MEMBER' && r.targetUserId === user.id
  );
  const myReviewForLeaderRow = reviews.find(
    (r) => r.reviewType === 'MEMBER_TO_LEADER' && r.reviewerId === user.id
  );

  return {
    scopeKey,
    scopeTitle: milestone ? milestone.title : 'Tổng kết đồ án',
    leader: leaderUser,
    myStats,
    mySelfReview,
    leaderReviewForMe: leaderReviewForMeRow ? toDto(leaderReviewForMeRow, false) : null,
    myReviewForLeader: myReviewForLeaderRow ? toDto(myReviewForLeaderRow, false) : null,
  };
}

export async function getAnonymizedReviewSummary(
  projectId: string,
  milestoneId?: string
) {
  const scopeKey = buildReviewScopeKey(milestoneId);
  const reviews = await prisma.teamReview.findMany({
    where: { projectId, scopeKey },
    include: { targetUser: { select: { name: true } } },
  });

  if (reviews.length === 0) return null;

  const selfScores = reviews.filter((r) => r.reviewType === 'SELF').map((r) => Number(r.score));
  const leaderScores = reviews
    .filter((r) => r.reviewType === 'LEADER_TO_MEMBER')
    .map((r) => ({ targetName: r.targetUser.name, score: Number(r.score), rating: r.progressRating }));
  const feedbackToLeader = reviews
    .filter((r) => r.reviewType === 'MEMBER_TO_LEADER')
    .map((r) => ({
      score: Number(r.score),
      rating: r.progressRating,
      // Never include reviewer identity in AI prompt summary
      comment: r.comment,
    }));

  const avg = (nums: number[]) =>
    nums.length === 0
      ? null
      : Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 10) / 10;

  return {
    scopeKey,
    avgSelfScore: avg(selfScores),
    avgLeaderMemberScore: avg(leaderScores.map((s) => s.score)),
    avgLeaderFeedbackScore: avg(feedbackToLeader.map((s) => s.score)),
    memberRatingsCount: leaderScores.length,
    leaderFeedbackCount: feedbackToLeader.length,
    leaderFeedbackComments: feedbackToLeader.map((f) => f.comment).filter(Boolean),
  };
}

export async function exportReviewsMarkdown(
  projectId: string,
  user: AuthUser,
  milestoneId?: string
) {
  const payload = await getReviewsPayload(projectId, user, milestoneId);
  const lines: string[] = [
    `# Bảng Đánh giá Nội bộ Nhóm — ${payload.scopeTitle}`,
    '',
  ];

  if (user.role === 'LEADER' && 'membersSummary' in payload && payload.membersSummary) {
    lines.push('## 1. Đối chiếu Số liệu Thực tế & Điểm Thành viên');
    lines.push('');
    lines.push('| Thành viên | Task Done | % Đúng hạn | Điểm tham khảo | Tự đánh giá | Nhóm trưởng chấm | Mức tiến độ |');
    lines.push('| :--- | :---: | :---: | :---: | :---: | :---: | :--- |');
    for (const row of payload.membersSummary) {
      const onTimePct =
        row.stats.completedTasks === 0
          ? '—'
          : `${Math.round((row.stats.onTimeCompleted / row.stats.completedTasks) * 100)}%`;
      const ref = row.stats.suggestedScore !== null ? row.stats.suggestedScore.toFixed(1) : 'N/A';
      const selfScore = row.selfReview ? row.selfReview.score.toFixed(1) : '—';
      const leaderScore = row.leaderReview ? row.leaderReview.score.toFixed(1) : '—';
      const rating = row.leaderReview
        ? PROGRESS_LABELS[row.leaderReview.progressRating] ?? row.leaderReview.progressRating
        : '—';
      lines.push(
        `| ${row.user.name} | ${row.stats.completedTasks}/${row.stats.assignedTasks} | ${onTimePct} | ${ref} | ${selfScore} | ${leaderScore} | ${rating} |`
      );
    }

    lines.push('');
    lines.push('## 2. Nhận xét chi tiết của Nhóm trưởng');
    for (const row of payload.membersSummary) {
      if (row.leaderReview?.comment) {
        lines.push(`- **${row.user.name} (${row.leaderReview.score.toFixed(1)}/10):** ${row.leaderReview.comment}`);
      }
    }

    lines.push('');
    lines.push(
      `## 3. Góp ý của Thành viên dành cho Nhóm trưởng${
        payload.avgLeaderFeedbackScore !== null
          ? ` (Trung bình: ${payload.avgLeaderFeedbackScore.toFixed(1)}/10)`
          : ''
      }`
    );
    for (const fb of payload.memberToLeaderReviews ?? []) {
      lines.push(`- **${fb.reviewerName} (${fb.score.toFixed(1)}/10):** ${fb.comment}`);
    }
  } else {
    lines.push(`**Thành viên:** ${user.name}`);
    lines.push('');
    lines.push('## 1. Tự đánh giá cá nhân');
    if (payload.mySelfReview) {
      lines.push(
        `- **Điểm tự chấm:** ${payload.mySelfReview.score.toFixed(1)}/10 (${PROGRESS_LABELS[payload.mySelfReview.progressRating]})`
      );
      lines.push(`- **Nhận xét:** ${payload.mySelfReview.comment}`);
    } else {
      lines.push('- Chưa gửi tự đánh giá.');
    }

    lines.push('');
    lines.push('## 2. Đánh giá từ Nhóm trưởng');
    if ('leaderReviewForMe' in payload && payload.leaderReviewForMe) {
      lines.push(
        `- **Điểm Nhóm trưởng chấm:** ${payload.leaderReviewForMe.score.toFixed(1)}/10 (${PROGRESS_LABELS[payload.leaderReviewForMe.progressRating]})`
      );
      lines.push(`- **Nhận xét:** ${payload.leaderReviewForMe.comment}`);
    } else {
      lines.push('- Nhóm trưởng chưa chấm điểm đợt này.');
    }
  }

  return {
    filename: `bang-danh-gia-${payload.scopeKey.toLowerCase().replace(/[^a-z0-9-]/g, '-')}.md`,
    markdown: lines.join('\n'),
  };
}
