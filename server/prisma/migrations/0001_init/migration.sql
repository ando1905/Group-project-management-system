-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('LEADER', 'MEMBER');

-- CreateEnum
CREATE TYPE "ProjectType" AS ENUM ('SOFTWARE', 'RESEARCH', 'PRESENTATION', 'CUSTOM');

-- CreateEnum
CREATE TYPE "MilestoneStatus" AS ENUM ('PLANNED', 'ACTIVE', 'COMPLETED');

-- CreateEnum
CREATE TYPE "TaskStatus" AS ENUM ('BACKLOG', 'TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE');

-- CreateEnum
CREATE TYPE "TaskPriority" AS ENUM ('LOW', 'MEDIUM', 'HIGH');

-- CreateEnum
CREATE TYPE "ToolCategory" AS ENUM ('AI', 'DEV', 'DESIGN', 'RESEARCH', 'OTHER');

-- CreateEnum
CREATE TYPE "RuleCategory" AS ENUM ('DEADLINE', 'REVIEW', 'AI_TOOL', 'COMMUNICATION', 'GENERAL');

-- CreateEnum
CREATE TYPE "RuleSeverity" AS ENUM ('REQUIRED', 'RECOMMENDED');

-- CreateEnum
CREATE TYPE "ReviewType" AS ENUM ('SELF', 'LEADER_TO_MEMBER', 'MEMBER_TO_LEADER');

-- CreateEnum
CREATE TYPE "ProgressRating" AS ENUM ('EXCEEDED', 'ON_TRACK', 'SLIGHTLY_BEHIND', 'AT_RISK');

-- CreateEnum
CREATE TYPE "ReportScopeType" AS ENUM ('DATE_RANGE', 'MILESTONE');

-- CreateEnum
CREATE TYPE "ReportSource" AS ENUM ('AI', 'FALLBACK');

-- CreateTable: users
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "password_hash" VARCHAR(255) NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'MEMBER',
    "job_title" VARCHAR(80) NOT NULL DEFAULT 'Thành viên',
    "avatar_color" VARCHAR(20) NOT NULL DEFAULT '#4F46E5',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable: projects
CREATE TABLE "projects" (
    "id" UUID NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "project_type" "ProjectType" NOT NULL DEFAULT 'SOFTWARE',
    "kanban_labels" JSONB NOT NULL,
    "recommended_tools" JSONB NOT NULL,
    "ai_context_note" TEXT NOT NULL DEFAULT '',
    "reminder_lead_days" INTEGER NOT NULL DEFAULT 3,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "projects_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "projects_reminder_lead_days_check" CHECK ("reminder_lead_days" >= 1)
);

-- CreateTable: milestones
CREATE TABLE "milestones" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "start_date" TIMESTAMP(3),
    "due_date" TIMESTAMP(3),
    "status" "MilestoneStatus" NOT NULL DEFAULT 'PLANNED',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "milestones_pkey" PRIMARY KEY ("id")
);

-- CreateTable: tasks
CREATE TABLE "tasks" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "milestone_id" UUID,
    "title" VARCHAR(255) NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "status" "TaskStatus" NOT NULL DEFAULT 'BACKLOG',
    "priority" "TaskPriority" NOT NULL DEFAULT 'MEDIUM',
    "assignee_id" UUID,
    "created_by" UUID NOT NULL,
    "due_date" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "position" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable: comments
CREATE TABLE "comments" (
    "id" UUID NOT NULL,
    "task_id" UUID NOT NULL,
    "author_id" UUID NOT NULL,
    "content" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "comments_pkey" PRIMARY KEY ("id")
);

-- CreateTable: task_tool_usages
CREATE TABLE "task_tool_usages" (
    "id" UUID NOT NULL,
    "task_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "tool_name" VARCHAR(120) NOT NULL,
    "category" "ToolCategory" NOT NULL DEFAULT 'OTHER',
    "purpose" TEXT NOT NULL,
    "result_note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "task_tool_usages_pkey" PRIMARY KEY ("id")
);

-- CreateTable: project_rules
CREATE TABLE "project_rules" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "category" "RuleCategory" NOT NULL DEFAULT 'GENERAL',
    "severity" "RuleSeverity" NOT NULL DEFAULT 'RECOMMENDED',
    "is_pinned" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "project_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable: rule_acknowledgements
CREATE TABLE "rule_acknowledgements" (
    "id" UUID NOT NULL,
    "rule_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "acknowledged_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "rule_acknowledgements_pkey" PRIMARY KEY ("id")
);

-- CreateTable: reminders
CREATE TABLE "reminders" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "task_id" UUID NOT NULL,
    "sender_id" UUID NOT NULL,
    "recipient_id" UUID NOT NULL,
    "message" TEXT NOT NULL,
    "is_read" BOOLEAN NOT NULL DEFAULT false,
    "read_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reminders_pkey" PRIMARY KEY ("id")
);

-- CreateTable: team_reviews
CREATE TABLE "team_reviews" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "milestone_id" UUID,
    "scope_key" VARCHAR(80) NOT NULL,
    "review_type" "ReviewType" NOT NULL,
    "reviewer_id" UUID NOT NULL,
    "target_user_id" UUID NOT NULL,
    "score" DECIMAL(3,1) NOT NULL,
    "progress_rating" "ProgressRating" NOT NULL,
    "comment" TEXT NOT NULL DEFAULT '',
    "is_anonymous" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "team_reviews_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "team_reviews_score_check" CHECK ("score" >= 0 AND "score" <= 10)
);

-- CreateTable: activity_logs
CREATE TABLE "activity_logs" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "actor_id" UUID,
    "entity_type" VARCHAR(50) NOT NULL,
    "entity_id" UUID NOT NULL,
    "action" VARCHAR(60) NOT NULL,
    "summary" TEXT NOT NULL,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "activity_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable: progress_reports
CREATE TABLE "progress_reports" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "created_by" UUID NOT NULL,
    "scope_type" "ReportScopeType" NOT NULL,
    "milestone_id" UUID,
    "date_from" TIMESTAMP(3),
    "date_to" TIMESTAMP(3),
    "include_reviews" BOOLEAN NOT NULL DEFAULT false,
    "source" "ReportSource" NOT NULL DEFAULT 'AI',
    "content_json" JSONB NOT NULL,
    "content_markdown" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "progress_reports_pkey" PRIMARY KEY ("id")
);

-- Unique Indexes
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");
CREATE UNIQUE INDEX "rule_acknowledgements_rule_id_user_id_key" ON "rule_acknowledgements"("rule_id", "user_id");
CREATE UNIQUE INDEX "team_reviews_project_id_scope_key_review_type_reviewer_id_t_key" ON "team_reviews"("project_id", "scope_key", "review_type", "reviewer_id", "target_user_id");

-- Performance Indexes (Overdue tasks, Milestone/Assignee filters, Activity history, Reminders)
CREATE INDEX "milestones_project_id_status_idx" ON "milestones"("project_id", "status");
CREATE INDEX "tasks_project_id_status_due_date_idx" ON "tasks"("project_id", "status", "due_date");
CREATE INDEX "tasks_project_id_milestone_id_status_idx" ON "tasks"("project_id", "milestone_id", "status");
CREATE INDEX "tasks_project_id_assignee_id_status_idx" ON "tasks"("project_id", "assignee_id", "status");
CREATE INDEX "comments_task_id_created_at_idx" ON "comments"("task_id", "created_at");
CREATE INDEX "task_tool_usages_task_id_idx" ON "task_tool_usages"("task_id");
CREATE INDEX "task_tool_usages_user_id_created_at_idx" ON "task_tool_usages"("user_id", "created_at" DESC);
CREATE INDEX "project_rules_project_id_is_active_is_pinned_idx" ON "project_rules"("project_id", "is_active", "is_pinned");
CREATE INDEX "reminders_recipient_id_is_read_created_at_idx" ON "reminders"("recipient_id", "is_read", "created_at" DESC);
CREATE INDEX "team_reviews_project_id_scope_key_review_type_idx" ON "team_reviews"("project_id", "scope_key", "review_type");
CREATE INDEX "activity_logs_project_id_created_at_idx" ON "activity_logs"("project_id", "created_at" DESC);
CREATE INDEX "activity_logs_entity_type_entity_id_idx" ON "activity_logs"("entity_type", "entity_id");
CREATE INDEX "progress_reports_project_id_created_at_idx" ON "progress_reports"("project_id", "created_at" DESC);

-- Foreign Keys
ALTER TABLE "milestones" ADD CONSTRAINT "milestones_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "tasks" ADD CONSTRAINT "tasks_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_milestone_id_fkey" FOREIGN KEY ("milestone_id") REFERENCES "milestones"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_assignee_id_fkey" FOREIGN KEY ("assignee_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "comments" ADD CONSTRAINT "comments_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "comments" ADD CONSTRAINT "comments_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "task_tool_usages" ADD CONSTRAINT "task_tool_usages_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "task_tool_usages" ADD CONSTRAINT "task_tool_usages_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "project_rules" ADD CONSTRAINT "project_rules_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "project_rules" ADD CONSTRAINT "project_rules_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "rule_acknowledgements" ADD CONSTRAINT "rule_acknowledgements_rule_id_fkey" FOREIGN KEY ("rule_id") REFERENCES "project_rules"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "rule_acknowledgements" ADD CONSTRAINT "rule_acknowledgements_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "reminders" ADD CONSTRAINT "reminders_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "reminders" ADD CONSTRAINT "reminders_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "reminders" ADD CONSTRAINT "reminders_sender_id_fkey" FOREIGN KEY ("sender_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "reminders" ADD CONSTRAINT "reminders_recipient_id_fkey" FOREIGN KEY ("recipient_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "team_reviews" ADD CONSTRAINT "team_reviews_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "team_reviews" ADD CONSTRAINT "team_reviews_milestone_id_fkey" FOREIGN KEY ("milestone_id") REFERENCES "milestones"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "team_reviews" ADD CONSTRAINT "team_reviews_reviewer_id_fkey" FOREIGN KEY ("reviewer_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "team_reviews" ADD CONSTRAINT "team_reviews_target_user_id_fkey" FOREIGN KEY ("target_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "activity_logs" ADD CONSTRAINT "activity_logs_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "activity_logs" ADD CONSTRAINT "activity_logs_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "progress_reports" ADD CONSTRAINT "progress_reports_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "progress_reports" ADD CONSTRAINT "progress_reports_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "progress_reports" ADD CONSTRAINT "progress_reports_milestone_id_fkey" FOREIGN KEY ("milestone_id") REFERENCES "milestones"("id") ON DELETE SET NULL ON UPDATE CASCADE;
