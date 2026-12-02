-- Add personal project priority, deadline, notes, and completion state per user
ALTER TABLE "project_members"
  ADD COLUMN "priority" "TaskPriority" NOT NULL DEFAULT 'MEDIUM',
  ADD COLUMN "due_date" TIMESTAMP(3),
  ADD COLUMN "notes" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "is_completed" BOOLEAN NOT NULL DEFAULT false;
