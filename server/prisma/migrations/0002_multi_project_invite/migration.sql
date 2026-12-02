-- Add invite_code to projects (nullable first for safe backfill on existing DBs)
ALTER TABLE "projects" ADD COLUMN "invite_code" VARCHAR(32);

-- Backfill invite_code for any existing projects
UPDATE "projects"
SET "invite_code" = UPPER(SUBSTRING(REPLACE(id::text, '-', ''), 1, 8))
WHERE "invite_code" IS NULL;

ALTER TABLE "projects" ALTER COLUMN "invite_code" SET NOT NULL;
CREATE UNIQUE INDEX "projects_invite_code_key" ON "projects"("invite_code");

-- CreateTable: project_members
CREATE TABLE "project_members" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'MEMBER',
    "joined_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "project_members_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "project_members_project_id_user_id_key" ON "project_members"("project_id", "user_id");
CREATE INDEX "project_members_user_id_idx" ON "project_members"("user_id");

ALTER TABLE "project_members" ADD CONSTRAINT "project_members_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "project_members" ADD CONSTRAINT "project_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill existing users into existing projects so live Render DB stays intact
INSERT INTO "project_members" ("id", "project_id", "user_id", "role", "joined_at")
SELECT
    gen_random_uuid(),
    p."id",
    u."id",
    u."role",
    CURRENT_TIMESTAMP
FROM "projects" p
CROSS JOIN "users" u
ON CONFLICT ("project_id", "user_id") DO NOTHING;
