export type UserRole = 'LEADER' | 'MEMBER';
export type ProjectType = 'SOFTWARE' | 'RESEARCH' | 'PRESENTATION' | 'CUSTOM';
export type MilestoneStatus = 'PLANNED' | 'ACTIVE' | 'COMPLETED';
export type TaskStatus = 'BACKLOG' | 'TODO' | 'IN_PROGRESS' | 'IN_REVIEW' | 'DONE';
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH';
export type ToolCategory = 'AI' | 'DEV' | 'DESIGN' | 'RESEARCH' | 'OTHER';
export type RuleCategory = 'DEADLINE' | 'REVIEW' | 'AI_TOOL' | 'COMMUNICATION' | 'GENERAL';
export type RuleSeverity = 'REQUIRED' | 'RECOMMENDED';
export type ReviewType = 'SELF' | 'LEADER_TO_MEMBER' | 'MEMBER_TO_LEADER';
export type ProgressRating = 'EXCEEDED' | 'ON_TRACK' | 'SLIGHTLY_BEHIND' | 'AT_RISK';

export const TASK_STATUSES: TaskStatus[] = [
  'BACKLOG',
  'TODO',
  'IN_PROGRESS',
  'IN_REVIEW',
  'DONE',
];

export interface UserSummary {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  jobTitle: string;
  avatarColor: string;
}

export interface RecommendedTool {
  name: string;
  category: ToolCategory;
}

export interface ProjectConfig {
  id: string;
  name: string;
  description: string;
  inviteCode: string;
  myRole?: UserRole;
  projectType: ProjectType;
  kanbanLabels: Record<TaskStatus, string>;
  recommendedTools: RecommendedTool[];
  aiContextNote: string;
  reminderLeadDays: number;
}

export interface ProjectListItem {
  id: string;
  name: string;
  description: string;
  projectType: ProjectType;
  inviteCode: string;
  myRole: UserRole;
  myPriority: TaskPriority;
  myDueDate: string | null;
  myNotes: string;
  myIsCompleted: boolean;
  memberCount: number;
  milestoneCount: number;
  totalTasks: number;
  doneTasks: number;
  overdueTasks?: number;
  progressPercent: number;
  joinedAt: string;
}

export interface ProjectPreset {
  type: ProjectType;
  label: string;
  description: string;
  kanbanLabels: Record<TaskStatus, string>;
  recommendedTools: RecommendedTool[];
  starterRules: Array<{
    title: string;
    description: string;
    category: RuleCategory;
    severity: RuleSeverity;
    isPinned: boolean;
  }>;
  aiContextNote: string;
}

export interface MilestoneItem {
  id: string;
  projectId: string;
  title: string;
  description: string;
  startDate: string | null;
  dueDate: string | null;
  status: MilestoneStatus;
  totalTasks: number;
  doneTasks: number;
  overdueTasks: number;
  progressPercent: number;
}

export interface GlobalDeadlineItem {
  id: string;
  kind: 'PROJECT' | 'TASK';
  projectId: string;
  projectName: string;
  title: string;
  dueDate: string;
  bucket: 'OVERDUE' | 'TODAY' | 'UPCOMING' | 'LATER';
}

export interface GlobalDeadlinesResponse {
  total: number;
  overdueCount: number;
  upcomingCount: number;
  items: GlobalDeadlineItem[];
}

export interface TaskSubtask {
  id: string;
  taskId?: string;
  title: string;
  isDone: boolean;
  position?: number;
}

export interface TaskListItem {
  id: string;
  projectId: string;
  milestoneId: string | null;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  assigneeId: string | null;
  createdById: string;
  dueDate: string | null;
  completedAt: string | null;
  position: number;
  assignee: UserSummary | null;
  milestone: { id: string; title: string; status: MilestoneStatus } | null;
  subtasks?: Array<{ id: string; isDone: boolean }>;
  _count: { comments: number; toolUsages: number };
}

export interface TaskComment {
  id: string;
  taskId: string;
  content: string;
  createdAt: string;
  author: UserSummary;
}

export interface TaskToolUsage {
  id: string;
  taskId: string;
  toolName: string;
  category: ToolCategory;
  purpose: string;
  resultNote: string | null;
  createdAt: string;
  user: UserSummary;
}

export interface TaskDetail extends Omit<TaskListItem, '_count' | 'subtasks'> {
  createdBy: UserSummary;
  comments: TaskComment[];
  toolUsages: TaskToolUsage[];
  subtasks: TaskSubtask[];
}

export interface ProjectRuleItem {
  id: string;
  title: string;
  description: string;
  category: RuleCategory;
  severity: RuleSeverity;
  isPinned: boolean;
  isActive: boolean;
  ackCount: number;
  totalMembers: number;
  acknowledgedByMe: boolean;
  acknowledgements: Array<{ user: { id: string; name: string; avatarColor: string } }>;
}

export interface CalendarEventItem {
  id: string;
  kind: 'TASK' | 'MILESTONE';
  title: string;
  dueDate: string;
  status: string;
  priority: TaskPriority;
  bucket: 'OVERDUE' | 'TODAY' | 'UPCOMING' | 'ON_TRACK' | 'DONE';
  assignee: { id: string; name: string; avatarColor: string } | null;
  milestone: { id: string; title: string } | null;
}

export interface CalendarResponse {
  leadDays: number;
  events: CalendarEventItem[];
  agenda: {
    overdue: CalendarEventItem[];
    today: CalendarEventItem[];
    upcoming: CalendarEventItem[];
    thisWeek: CalendarEventItem[];
  };
}

export interface ManualReminderItem {
  id: string;
  taskId: string;
  message: string;
  isRead: boolean;
  createdAt: string;
  sender: { id: string; name: string; avatarColor: string };
  task: { id: string; title: string; status: TaskStatus; dueDate: string | null };
}

export interface RemindersResponse {
  leadDays: number;
  autoAlerts: {
    personal: Array<{
      id: string;
      kind: 'TASK' | 'MILESTONE';
      title: string;
      dueDate: string;
      bucket: 'OVERDUE' | 'TODAY' | 'UPCOMING' | 'ON_TRACK' | 'DONE';
    }>;
    teamSummary?: {
      overdueTasks: Array<{
        id: string;
        title: string;
        dueDate: string;
        assignee: { id: string; name: string; avatarColor: string } | null;
      }>;
      unassignedUpcomingTasks: Array<{ id: string; title: string; dueDate: string }>;
    };
  };
  manualReminders: ManualReminderItem[];
  unreadManualCount: number;
  unreadCount: number;
}

export interface MemberContribution {
  user: UserSummary;
  assignedTasks: number;
  completedTasks: number;
  completionRate: number;
  onTimeCompleted: number;
  lateCompleted: number;
  overdueOpen: number;
  inProgress: number;
  activityCount: number;
  toolUsageCount: number;
  suggestedScore: number | null;
}

export interface ContributionsResponse {
  summary: {
    totalTasks: number;
    doneTasks: number;
    completionRate: number;
    overdueTasks: number;
    ruleAckRate: number;
  };
  members: MemberContribution[];
}

export interface ToolAnalyticsResponse {
  totalUsages: number;
  topTools: Array<{ toolName: string; category: string; count: number }>;
  byCategory: Array<{ category: string; count: number }>;
  usages: Array<{
    id: string;
    toolName: string;
    category: ToolCategory;
    purpose: string;
    resultNote: string | null;
    createdAt: string;
    user: { id: string; name: string; avatarColor: string };
    task: { id: string; title: string; status: TaskStatus };
  }>;
}

export interface IslandSnapshot {
  projectId: string;
  projectName: string;
  projectType: ProjectType;
  totalTasks: number;
  doneTasks: number;
  completionRate: number;
  stage: number;
  stageLabel: string;
  weather: 'SUNNY' | 'CLOUDY';
  overdueCount: number;
  milestones: Array<{
    id: string;
    title: string;
    status: MilestoneStatus;
    dueDate: string | null;
    totalTasks: number;
    doneTasks: number;
    progressPercent: number;
    tasks: Array<{
      id: string;
      title: string;
      status: TaskStatus;
      dueDate: string | null;
      isOverdue: boolean;
    }>;
  }>;
  builders: Array<{
    id: string;
    name: string;
    role: UserRole;
    jobTitle: string;
    avatarColor: string;
    doneTasks: number;
    assignedTasks: number;
  }>;
}

export interface ActivityLogItem {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  createdAt: string;
  actor: { id: string; name: string; avatarColor: string; role: UserRole } | null;
}

export interface TeamReviewDto {
  id: string;
  milestoneId: string | null;
  scopeKey: string;
  reviewType: ReviewType;
  reviewerId: string | null;
  reviewerName: string;
  reviewerAvatarColor: string;
  targetUserId: string;
  targetUserName: string;
  score: number;
  progressRating: ProgressRating;
  comment: string;
  isAnonymous: boolean;
  updatedAt: string;
}

export interface ReviewsResponse {
  scopeKey: string;
  scopeTitle: string;
  leader: UserSummary | null;
  mySelfReview: TeamReviewDto | null;
  // Leader fields
  membersSummary?: Array<{
    user: UserSummary;
    stats: {
      assignedTasks: number;
      completedTasks: number;
      completionRate: number;
      onTimeCompleted: number;
      lateCompleted: number;
      overdueOpen: number;
      activityCount: number;
      suggestedScore: number | null;
    };
    selfReview: TeamReviewDto | null;
    leaderReview: TeamReviewDto | null;
  }>;
  memberToLeaderReviews?: TeamReviewDto[];
  avgLeaderFeedbackScore?: number | null;
  // Member fields
  myStats?: MemberContribution | null;
  leaderReviewForMe?: TeamReviewDto | null;
  myReviewForLeader?: TeamReviewDto | null;
}

export interface AiReportContent {
  overview: { summary: string; completionRate: number; islandStage: number };
  recentUpdates: string[];
  overdueAndUpcoming: {
    overdue: Array<{ title: string; assignee: string; daysOverdue: number }>;
    upcoming: Array<{ title: string; assignee: string; daysRemaining: number }>;
  };
  toolTransparency: Array<{
    memberName: string;
    toolName: string;
    category: string;
    taskTitle: string;
    purpose: string;
  }>;
  rulesAndNextSteps: {
    ruleNotes: string[];
    reviewSummary?: string | null;
    nextActions: string[];
  };
}

export interface ProgressReportItem {
  id: string;
  projectId: string;
  scopeType: 'DATE_RANGE' | 'MILESTONE';
  milestoneId: string | null;
  includeReviews: boolean;
  source: 'AI' | 'FALLBACK';
  createdAt: string;
  createdBy: { id: string; name: string; avatarColor: string };
  milestone: { id: string; title: string } | null;
  contentJson?: AiReportContent;
  contentMarkdown?: string;
}
