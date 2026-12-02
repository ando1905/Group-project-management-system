# Hệ thống Quản lý Đồ án Nhóm — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Xây dựng ứng dụng web quản lý đồ án nhóm MVP hoàn chỉnh (React + Express + PostgreSQL + Gemini API server-side) đáp ứng toàn bộ đặc tả tại `docs/spec.md`, kèm dữ liệu seed sẵn sàng demo.

**Architecture:** Kiến trúc monorepo tách biệt rõ `client/` (React + Vite + TypeScript + Tailwind CSS) và `server/` (Node.js + Express + TypeScript + Prisma + PostgreSQL). Toàn bộ nghiệp vụ phân quyền (RBAC), tự động ghi `activity_logs` trong transaction, tính toán đóng góp/đảo tiến độ/deadline và gọi Gemini API (kèm rule-based fallback) đều xử lý tập trung tại `server/`.

**Tech Stack:** React 18, Vite, TypeScript, Tailwind CSS, `@dnd-kit/core`, `recharts`, `lucide-react`, Express 4, Prisma ORM, PostgreSQL 15+, Zod, `bcryptjs`, `jsonwebtoken`, `@google/genai`, Vitest + Supertest.

**Spec:** [docs/spec.md](file:///d:/Hệ_thống_quản_lý_đồ_án_nhóm/docs/spec.md)

## Global Constraints
- Single-project MVP (1 bản ghi dự án mẫu mặc định `SOFTWARE`, hỗ trợ đổi Preset không mất dữ liệu task hiện có).
- `GEMINI_API_KEY` chỉ tồn tại trong `server/.env` (`process.env.GEMINI_API_KEY`); tuyệt đối không khai báo biến `VITE_*` chứa API key và không gọi Gemini từ `client/`.
- 5 mã trạng thái task cố định trong DB: `BACKLOG`, `TODO`, `IN_PROGRESS`, `IN_REVIEW`, `DONE` (nhãn hiển thị đọc từ `projects.kanban_labels`).
- Ngưỡng cảnh báo sắp đến hạn dùng chung 1 nguồn `projects.reminder_lead_days` (mặc định `3` ngày) cho Lịch Deadline, Nhắc nhở, Đảo Tiến Độ và Báo cáo AI.
- Toàn bộ giao diện & nội dung demo sử dụng tiếng Việt nhất quán; không dùng WebSocket, Email/SMTP, Push Notification, upload file nhị phân hay thư viện 3D.

## Review Focus
- **Ẩn danh đánh giá (`is_anonymous = true`):** `GET /api/reviews`, `GET /api/activities` và `POST /api/projects/:id/ai-report` (khi `includeReviews = true`) tuyệt đối không lộ `reviewer_id` hoặc tên thành viên gửi ẩn danh cho Nhóm trưởng *(pinned in Task 7 & Task 8)*.
- **Chuyển Project Preset an toàn:** Đổi `project_type` giữa `SOFTWARE | RESEARCH | PRESENTATION | CUSTOM` không làm thay đổi `tasks.status` và không xóa `project_rules` hiện có *(pinned in Task 4)*.
- **Vòng đời `completed_at`:** Kéo task sang `DONE` gán `completed_at = now()`; kéo task từ `DONE` về trạng thái khác phải reset `completed_at = null` để tính đúng hạn chính xác *(pinned in Task 5)*.
- **Fallback AI khi demo:** Khi `GEMINI_API_KEY` rỗng, sai, timeout hoặc lỗi 429/500, `POST /api/projects/:id/ai-report` phải trả HTTP `200` với `source: "FALLBACK"` đủ 5 phần từ DB thật, không lộ key hay stack trace *(pinned in Task 8)*.
- **Chặn leo thang quyền (RBAC):** `MEMBER` gọi các API chỉ của `LEADER` (`PATCH /api/project`, `POST/DELETE /api/milestones`, `DELETE /api/tasks/:id` của người khác, `POST /api/reminders`, `POST /api/projects/:id/ai-report`, `PUT /api/reviews` loại `LEADER_TO_MEMBER`) phải nhận `403 Forbidden` *(pinned in Task 3, Task 5, Task 7, Task 8)*.

---

## 1. Kiến trúc thư mục dự án

```text
d:\Hệ_thống_quản_lý_đồ_án_nhóm\
├── docs/
│   ├── spec.md                         # Đặc tả MVP đã chốt
│   └── plan.md                         # Kế hoạch triển khai này
├── package.json                        # Root scripts (dev, build, test, db:seed)
├── .gitignore
├── server/
│   ├── package.json
│   ├── tsconfig.json
│   ├── .env.example                    # DATABASE_URL, JWT_SECRET, GEMINI_API_KEY, PORT
│   ├── prisma/
│   │   ├── schema.prisma               # 12 bảng PostgreSQL + Enums + Indexes
│   │   └── seed.ts                     # Seed dữ liệu mẫu động theo ngày hiện tại
│   └── src/
│       ├── index.ts                    # Khởi động HTTP server
│       ├── app.ts                      # Express app, CORS, JSON, error handler, routes
│       ├── config/
│       │   ├── env.ts                  # Validate biến môi trường bằng Zod
│       │   └── presets.ts              # 4 mẫu dự án (SOFTWARE, RESEARCH, PRESENTATION, CUSTOM)
│       ├── lib/
│       │   ├── prisma.ts               # PrismaClient singleton
│       │   └── ics.ts                  # Bộ sinh chuỗi iCalendar (.ics)
│       ├── middleware/
│       │   ├── auth.ts                 # verifyJwt -> req.user
│       │   ├── rbac.ts                 # requireRole('LEADER')
│       │   └── errorHandler.ts         # Chuẩn hóa JSON error { error: { code, message, details? } }
│       ├── services/
│       │   ├── activity.service.ts     # logActivity(tx, input) dùng chung trong transaction
│       │   ├── analytics.service.ts    # Đóng góp thành viên, công cụ, Đảo Tiến Độ, điểm tham khảo
│       │   ├── reminder.service.ts     # Tổng hợp deadline tự động + lời nhắc thủ công
│       │   ├── review.service.ts       # Lọc quyền xem + ẩn danh review + xuất Markdown
│       │   └── aiReport.service.ts     # Truy vấn DB -> gọi Gemini API -> fallback rule-based
│       ├── routes/
│       │   ├── auth.routes.ts          # /api/auth/* & /api/users
│       │   ├── project.routes.ts       # /api/project & /api/project/presets
│       │   ├── milestone.routes.ts     # /api/milestones/*
│       │   ├── task.routes.ts          # /api/tasks/* (kèm comments & tool usages)
│       │   ├── rule.routes.ts          # /api/rules/*
│       │   ├── calendar.routes.ts      # /api/calendar/* & /api/reminders/*
│       │   ├── review.routes.ts        # /api/reviews/*
│       │   ├── analytics.routes.ts     # /api/analytics/* & /api/activities
│       │   └── report.routes.ts        # /api/projects/:id/ai-report & /api/projects/:id/ai-reports/*
│       └── __tests__/                  # Vitest + Supertest integration & unit tests
└── client/
    ├── package.json
    ├── tsconfig.json
    ├── vite.config.ts                  # Proxy /api -> http://localhost:4000
    ├── index.html
    └── src/
        ├── main.tsx
        ├── App.tsx                     # Router & Auth guard
        ├── index.css                   # Tailwind + @media print + Island SVG keyframes
        ├── types/index.ts              # Shared DTO types khớp backend
        ├── api/client.ts               # Fetch wrapper gắn Bearer JWT + parse error
        ├── context/AuthContext.tsx     # Session, quick demo switch, logout
        ├── components/
        │   ├── layout/
        │   │   ├── AppShell.tsx        # Sidebar, Header, ReminderBell, PinnedRulesBar
        │   │   └── ReminderBell.tsx    # Popover 2 tab (Deadline tự động & Nhắc từ Leader)
        │   ├── common/
        │   │   ├── LoadingState.tsx    # Skeleton cards / table / board
        │   │   ├── ErrorState.tsx      # ErrorBanner + nút Thử lại
        │   │   └── EmptyState.tsx      # EmptyState + CTA theo vai trò
        │   ├── board/
        │   │   ├── KanbanBoard.tsx     # 5 cột kéo-thả (@dnd-kit) đọc nhãn từ Preset
        │   │   ├── BacklogTable.tsx    # Bảng lọc theo Milestone/Status/Assignee/Overdue
        │   │   ├── TaskDetailDrawer.tsx# Sửa task, Comments, ToolUsageSection, LeaderRemindBtn
        │   │   └── TaskFormModal.tsx   # Tạo/sửa task
        │   └── island/
        │       └── IslandSvgScene.tsx  # SVG đa lớp 6 giai đoạn + thời tiết + avatar + Preset props
        └── pages/
            ├── LoginPage.tsx           # Đăng nhập email/mật khẩu + Chọn nhanh user demo
            ├── DashboardPage.tsx       # KPIs, Mini Island, biểu đồ đóng góp, bảng công cụ, Activity Log
            ├── IslandPage.tsx          # Đảo Tiến Độ full + chặng Milestone + thanh Preview 0–100%
            ├── BoardPage.tsx           # Chuyển tab Kanban / Backlog + quản lý Milestone
            ├── CalendarPage.tsx        # Lưới lịch tháng + Agenda sắp tới + tải .ics
            ├── RulesPage.tsx           # Nội quy nhóm + Apply Preset + Xác nhận "Đã đọc & Đồng ý"
            ├── ReviewsPage.tsx         # 3 chiều đánh giá + Điểm tham khảo + Ẩn danh + Export
            ├── ReportsPage.tsx         # Tạo Báo cáo AI (5 phần) + Lịch sử + Copy/.md/In PDF
            └── ProjectSettingsPage.tsx # Đổi Preset / Tùy chỉnh CUSTOM / reminder_lead_days
```

---

## 2. Thiết kế Schema PostgreSQL (Prisma)

### 2.1. Enums (Ràng buộc trạng thái ở tầng DB)
- `UserRole`: `LEADER | MEMBER`
- `ProjectType`: `SOFTWARE | RESEARCH | PRESENTATION | CUSTOM`
- `MilestoneStatus`: `PLANNED | ACTIVE | COMPLETED`
- `TaskStatus`: `BACKLOG | TODO | IN_PROGRESS | IN_REVIEW | DONE`
- `TaskPriority`: `LOW | MEDIUM | HIGH`
- `ToolCategory`: `AI | DEV | DESIGN | RESEARCH | OTHER`
- `RuleCategory`: `DEADLINE | REVIEW | AI_TOOL | COMMUNICATION | GENERAL`
- `RuleSeverity`: `REQUIRED | RECOMMENDED`
- `ReviewType`: `SELF | LEADER_TO_MEMBER | MEMBER_TO_LEADER`
- `ProgressRating`: `EXCEEDED | ON_TRACK | SLIGHTLY_BEHIND | AT_RISK`
- `ReportScopeType`: `DATE_RANGE | MILESTONE`
- `ReportSource`: `AI | FALLBACK`

### 2.2. Danh sách bảng, Khóa ngoại & Ràng buộc
| Bảng | Các cột chính | Khóa ngoại & Ràng buộc |
| :--- | :--- | :--- |
| **`users`** *(cốt lõi)* | `id` (UUID PK), `name`, `email` (UNIQUE), `password_hash`, `role` (`UserRole`), `avatar_color`, `created_at` | `email` duy nhất |
| **`projects`** *(cốt lõi)* | `id` (UUID PK), `name`, `description`, `project_type` (`ProjectType`), `kanban_labels` (JSONB), `recommended_tools` (JSONB), `ai_context_note`, `reminder_lead_days` (INT DEFAULT 3), `created_at`, `updated_at` | Check `reminder_lead_days >= 1` |
| **`milestones`** *(cốt lõi)* | `id` (UUID PK), `project_id`, `title`, `description`, `start_date`, `due_date`, `status` (`MilestoneStatus`), `created_at` | FK `project_id -> projects.id` (`ON DELETE CASCADE`) |
| **`tasks`** *(cốt lõi)* | `id` (UUID PK), `project_id`, `milestone_id` (nullable), `title`, `description`, `status` (`TaskStatus`), `priority` (`TaskPriority`), `assignee_id` (nullable), `created_by`, `due_date` (nullable), `completed_at` (nullable), `position` (INT), `created_at`, `updated_at` | FK `project_id -> projects.id` (`CASCADE`), `milestone_id -> milestones.id` (`SET NULL`), `assignee_id -> users.id` (`SET NULL`), `created_by -> users.id` (`RESTRICT`) |
| **`comments`** *(cốt lõi)* | `id` (UUID PK), `task_id`, `author_id`, `content`, `created_at` | FK `task_id -> tasks.id` (`CASCADE`), `author_id -> users.id` (`CASCADE`) |
| **`activity_logs`** *(cốt lõi)* | `id` (UUID PK), `project_id`, `actor_id` (nullable), `entity_type`, `entity_id`, `action`, `summary`, `metadata` (JSONB), `created_at` | FK `project_id -> projects.id` (`CASCADE`), `actor_id -> users.id` (`SET NULL`) |
| **`progress_reports`** *(cốt lõi)* | `id` (UUID PK), `project_id`, `created_by`, `scope_type` (`ReportScopeType`), `milestone_id` (nullable), `date_from` (nullable), `date_to` (nullable), `include_reviews` (BOOL DEFAULT false), `source` (`ReportSource`), `content_json` (JSONB), `content_markdown` (TEXT), `created_at` | FK `project_id -> projects.id` (`CASCADE`), `created_by -> users.id` (`RESTRICT`), `milestone_id -> milestones.id` (`SET NULL`) |
| **`task_tool_usages`** | `id` (UUID PK), `task_id`, `user_id`, `tool_name`, `category` (`ToolCategory`), `purpose`, `result_note` (nullable), `created_at` | FK `task_id -> tasks.id` (`CASCADE`), `user_id -> users.id` (`CASCADE`) |
| **`project_rules`** | `id` (UUID PK), `project_id`, `title`, `description`, `category` (`RuleCategory`), `severity` (`RuleSeverity`), `is_pinned` (BOOL), `is_active` (BOOL), `created_by`, `created_at`, `updated_at` | FK `project_id -> projects.id` (`CASCADE`), `created_by -> users.id` (`RESTRICT`) |
| **`rule_acknowledgements`** | `id` (UUID PK), `rule_id`, `user_id`, `acknowledged_at` | FK `rule_id -> project_rules.id` (`CASCADE`), `user_id -> users.id` (`CASCADE`); `UNIQUE(rule_id, user_id)` |
| **`reminders`** | `id` (UUID PK), `project_id`, `task_id`, `sender_id`, `recipient_id`, `message`, `is_read` (BOOL DEFAULT false), `read_at` (nullable), `created_at` | FK `project_id -> projects.id` (`CASCADE`), `task_id -> tasks.id` (`CASCADE`), `sender_id/recipient_id -> users.id` (`CASCADE`) |
| **`team_reviews`** | `id` (UUID PK), `project_id`, `milestone_id` (nullable), `scope_key` (VARCHAR), `review_type` (`ReviewType`), `reviewer_id`, `target_user_id`, `score` (DECIMAL(3,1)), `progress_rating` (`ProgressRating`), `comment`, `is_anonymous` (BOOL DEFAULT false), `created_at`, `updated_at` | FK `project_id -> projects.id` (`CASCADE`), `milestone_id -> milestones.id` (`SET NULL`), `reviewer_id/target_user_id -> users.id` (`CASCADE`); `UNIQUE(project_id, scope_key, review_type, reviewer_id, target_user_id)`; Check `score >= 0 AND score <= 10` |

### 2.3. Chiến lược Index (tối ưu truy vấn quá hạn & lịch sử cập nhật)
- `tasks`:
  - `@@index([project_id, status, due_date])` — tối ưu truy vấn **task quá hạn** (`status != 'DONE' AND due_date < now()`) và **task sắp đến hạn** cho Lịch Deadline, Nhắc nhở, Đảo Tiến Độ và AI Report.
  - `@@index([project_id, milestone_id, status])` — tối ưu thanh tiến độ Milestone và bộ lọc Backlog.
  - `@@index([project_id, assignee_id, status])` — tối ưu thống kê đóng góp theo thành viên và bộ lọc *"Của tôi"*.
- `activity_logs`:
  - `@@index([project_id, created_at(sort: Desc)])` — tối ưu truy vấn **lịch sử cập nhật gần đây** (Dashboard & AI Report).
  - `@@index([entity_type, entity_id])` — tối ưu xem lịch sử theo từng Task/Milestone.
- `task_tool_usages`: `@@index([task_id])`, `@@index([user_id, created_at(sort: Desc)])`.
- `reminders`: `@@index([recipient_id, is_read, created_at(sort: Desc)])` — tối ưu đếm badge chưa đọc trên Chuông Header.
- `progress_reports`: `@@index([project_id, created_at(sort: Desc)])`.
- `team_reviews`: `@@index([project_id, scope_key, review_type])`.

---

## 3. Thiết kế REST API

### 3.1. Cơ chế tự động ghi `activity_logs`
- Xây dựng hàm dùng chung `logActivity(tx, { projectId, actorId, entityType, entityId, action, summary, metadata })` trong `server/src/services/activity.service.ts`.
- Mọi thao tác ghi ở tầng route/service đều chạy trong `prisma.$transaction(async (tx) => { ... })` để đảm bảo **dữ liệu nghiệp vụ và bản ghi `activity_logs` luôn nhất quán nguyên tử (atomic)**:
  - **Tạo task (`POST /api/tasks`):** ghi `TASK_CREATED` (`{ title, status, assigneeId, dueDate }`).
  - **Đổi trạng thái (`PATCH /api/tasks/:id/status` hoặc `PATCH /api/tasks/:id`):** ghi `TASK_STATUS_CHANGED` (`{ from, to }`), đồng thời tự cập nhật `completed_at`.
  - **Đổi người phụ trách (`PATCH /api/tasks/:id`):** nếu `assigneeId` thay đổi, ghi `TASK_ASSIGNED` (`{ fromAssigneeId, toAssigneeId }`).
  - **Đổi deadline (`PATCH /api/tasks/:id`):** nếu `dueDate` thay đổi, ghi `TASK_DUE_DATE_CHANGED` (`{ fromDueDate, toDueDate }`).
  - **Cập nhật chung / xóa task:** ghi `TASK_UPDATED` / `TASK_DELETED`.
  - **Các sự kiện khác:** `COMMENT_ADDED`, `TOOL_USAGE_LOGGED`, `MILESTONE_CREATED`, `MILESTONE_UPDATED`, `RULE_CREATED`, `RULE_UPDATED`, `RULE_ACKNOWLEDGED`, `REMINDER_SENT`, `REVIEW_SUBMITTED` *(nếu `is_anonymous = true` thì `actorId = null`)*, `PROJECT_PRESET_UPDATED`.

### 3.2. Đặc tả Endpoint AI Report (`POST /api/projects/:id/ai-report`)
- **Quyền:** Yêu cầu JWT + `LEADER` (nếu `MEMBER` gọi trả `403`).
- **Request Payload:**
  ```json
  {
    "scopeType": "DATE_RANGE",
    "days": 7,
    "milestoneId": null,
    "includeReviews": false
  }
  ```
- **Luồng xử lý hoàn toàn ở Server (`server/src/services/aiReport.service.ts`):**
  1. Kiểm tra `project` theo `:id` (404 nếu không tồn tại).
  2. Truy vấn dữ liệu thật từ PostgreSQL song song (`Promise.all`): thông tin `project` (gồm `project_type`, `ai_context_note`, `reminder_lead_days`), thống kê `tasks` + `milestones` + giai đoạn Đảo Tiến Độ, danh sách `overdueTasks` & `upcomingTasks` (trong `reminder_lead_days`), `activity_logs` trong phạm vi lọc, bảng đóng góp thành viên, `task_tool_usages` trong phạm vi, `project_rules` đang hoạt động kèm tỷ lệ xác nhận, và *(nếu `includeReviews = true`)* tóm tắt `team_reviews` đã xóa sạch danh tính người gửi ẩn danh.
  3. Gọi Google Gemini API (`@google/genai`, model `gemini-2.5-flash`) bằng `process.env.GEMINI_API_KEY` (timeout `15s`, `responseMimeType: "application/json"`) với prompt ép chỉ dựa trên JSON dữ liệu thật và trả về cấu trúc 5 phần chuẩn hóa.
  4. **Fallback an toàn:** Nếu thiếu `GEMINI_API_KEY`, lỗi mạng, timeout hoặc JSON không hợp lệ → chuyển ngay sang `buildFallbackReport(snapshot)` sinh đúng 5 phần bằng template từ số liệu DB thật và đặt `source = "FALLBACK"`.
  5. Chuyển `contentJson` sang `contentMarkdown`, lưu vào bảng `progress_reports` và trả `200 OK` kèm bản ghi đầy đủ.
- **Response (`200 OK`):**
  ```json
  {
    "id": "uuid",
    "projectId": "uuid",
    "scopeType": "DATE_RANGE",
    "source": "AI",
    "createdAt": "2026-12-02T12:00:00.000Z",
    "contentJson": {
      "overview": { "summary": "...", "completionRate": 53, "islandStage": 3 },
      "recentUpdates": ["..."],
      "overdueAndUpcoming": { "overdue": [], "upcoming": [] },
      "toolTransparency": [{ "memberName": "...", "toolName": "...", "category": "AI", "taskTitle": "...", "purpose": "..." }],
      "rulesAndNextSteps": { "ruleNotes": ["..."], "reviewSummary": null, "nextActions": ["..."] }
    },
    "contentMarkdown": "# Báo cáo tiến độ..."
  }
  ```

### 3.3. Bảng tổng hợp các REST API Endpoints
| Nhóm | Method & Path | Quyền | Payload chính | Response chính |
| :--- | :--- | :--- | :--- | :--- |
| **Auth** | `POST /api/auth/login` | Public | `{ email, password }` | `{ token, user }` |
| **Auth** | `POST /api/auth/demo-login` | Public | `{ userId }` | `{ token, user }` |
| **Auth** | `GET /api/auth/demo-users` | Public | — | `UserSummary[]` *(cho màn hình Login)* |
| **Auth** | `GET /api/auth/me` | Auth | — | `{ user }` |
| **Users** | `GET /api/users` | Auth | — | `UserSummary[]` |
| **Project** | `GET /api/project` | Auth | — | `ProjectConfig` *(kèm `id`, `project_type`, `kanban_labels`, `recommended_tools`, `reminder_lead_days`)* |
| **Project** | `GET /api/project/presets` | Auth | — | `ProjectPreset[]` *(4 mẫu chuẩn)* |
| **Project** | `PATCH /api/project` | `LEADER` | `{ name?, description?, projectType?, kanbanLabels?, recommendedTools?, aiContextNote?, reminderLeadDays? }` | `ProjectConfig` |
| **Milestones** | `GET /api/milestones` | Auth | — | `MilestoneWithProgress[]` |
| **Milestones** | `POST /api/milestones` | `LEADER` | `{ title, description?, startDate?, dueDate?, status? }` | `Milestone` (`201`) |
| **Milestones** | `PATCH /api/milestones/:id` | `LEADER` | Partial fields | `Milestone` |
| **Milestones** | `DELETE /api/milestones/:id` | `LEADER` | — | `{ deleted: true }` |
| **Tasks** | `GET /api/tasks` | Auth | Query: `milestoneId, status, assigneeId, priority, overdue, search` | `TaskListItem[]` |
| **Tasks** | `POST /api/tasks` | Auth | `{ title, description?, milestoneId?, priority?, assigneeId?, dueDate?, status? }` | `TaskDetail` (`201`) |
| **Tasks** | `GET /api/tasks/:id` | Auth | — | `TaskDetail` *(gồm `comments` & `toolUsages`)* |
| **Tasks** | `PATCH /api/tasks/:id` | `LEADER` / Owner | Partial fields *(Member chỉ sửa task của mình hoặc tự nhận task unassigned)* | `TaskDetail` |
| **Tasks** | `PATCH /api/tasks/:id/status` | `LEADER` / Owner | `{ status, position? }` | `TaskDetail` |
| **Tasks** | `DELETE /api/tasks/:id` | `LEADER` | — | `{ deleted: true }` |
| **Comments** | `POST /api/tasks/:id/comments` | Auth | `{ content }` | `Comment` (`201`) |
| **Tools** | `POST /api/tasks/:id/tools` | `LEADER` / Owner | `{ toolName, category, purpose, resultNote? }` | `ToolUsage` (`201`) |
| **Tools** | `DELETE /api/tasks/:id/tools/:usageId` | `LEADER` / Author | — | `{ deleted: true }` |
| **Rules** | `GET /api/rules` | Auth | — | `ProjectRuleWithAck[]` |
| **Rules** | `POST /api/rules` | `LEADER` | `{ title, description, category, severity, isPinned? }` | `ProjectRule` (`201`) |
| **Rules** | `POST /api/rules/apply-preset` | `LEADER` | `{ projectType? }` | `{ addedCount, rules }` |
| **Rules** | `PATCH /api/rules/:id` | `LEADER` | Partial fields | `ProjectRule` |
| **Rules** | `DELETE /api/rules/:id` | `LEADER` | — | `{ deleted: true }` |
| **Rules** | `POST /api/rules/:id/acknowledge` | Auth | — | `{ acknowledged: true, ackCount, totalMembers }` |
| **Calendar** | `GET /api/calendar` | Auth | Query: `scope=mine\|team, month=YYYY-MM, milestoneId?` | `{ events[], agenda: { overdue, today, upcoming, thisWeek } }` |
| **Calendar** | `GET /api/calendar/export.ics` | Auth | Query: `scope=mine\|team` | `text/calendar` file download |
| **Reminders** | `GET /api/reminders` | Auth | — | `{ autoAlerts: { personal[], teamSummary? }, manualReminders[], unreadCount }` |
| **Reminders** | `POST /api/reminders` | `LEADER` | `{ taskId, recipientId, message }` | `Reminder` (`201`) |
| **Reminders** | `PATCH /api/reminders/:id/read` | Recipient | — | `Reminder` |
| **Reviews** | `GET /api/reviews` | Auth | Query: `milestoneId?` *(bỏ trống = `OVERALL`)* | `{ scopeKey, membersSummary?, mySelfReview, leaderReviewForMe?, memberToLeaderReviews[] }` |
| **Reviews** | `PUT /api/reviews` | Role-based | `{ milestoneId?, reviewType, targetUserId, score, progressRating, comment, isAnonymous? }` | `TeamReview` |
| **Reviews** | `GET /api/reviews/export` | Auth | Query: `milestoneId?` | `{ markdown, filename }` |
| **Analytics** | `GET /api/analytics/contributions` | Auth | Query: `milestoneId?, days?` | `{ summary, members[] }` |
| **Analytics** | `GET /api/analytics/tools` | Auth | Query: `milestoneId?, days?` | `{ topTools[], byCategory[], usages[] }` |
| **Analytics** | `GET /api/analytics/island` | Auth | — | `{ completionRate, stage, weather, overdueCount, projectType, milestones[], builders[] }` |
| **Logs** | `GET /api/activities` | Auth | Query: `limit?, milestoneId?, days?` | `ActivityLogItem[]` |
| **AI Reports** | `POST /api/projects/:id/ai-report` | `LEADER` | `{ scopeType, days?, milestoneId?, includeReviews? }` | `ProgressReport` |
| **AI Reports** | `GET /api/projects/:id/ai-reports` | Auth | — | `ProgressReportSummary[]` |
| **AI Reports** | `GET /api/projects/:id/ai-reports/:reportId` | Auth | — | `ProgressReport` |

---

## 4. Sơ đồ các màn hình UI React & Xử lý trạng thái

### 4.1. Sơ đồ điều hướng (Screen Map)
```mermaid
flowchart LR
    Login["/login\nĐăng nhập JWT +\nChọn nhanh user mẫu"] --> Shell["AppShell\nSidebar + Header\n(Chuông nhắc nhở + User Switcher)\n+ Thanh Nội quy ghim"]
    Shell --> Dash["/dashboard\nTổng quan, Mini Đảo,\nBiểu đồ đóng góp,\nThống kê công cụ & Log"]
    Shell --> Island["/island\nĐảo Tiến Độ (SVG 6 tầng),\nChặng Milestone,\nThanh Preview 0-100%"]
    Shell --> Board["/board\nTab Kanban 5 cột / Backlog\n+ Quản lý Milestone"]
    Board --> Drawer["TaskDetailDrawer\nSửa task, Comments,\nNhật ký công cụ,\nNút Gửi nhắc nhở (Leader)"]
    Shell --> Cal["/calendar\nLịch tháng + Agenda\n+ Xuất .ics"]
    Shell --> Rules["/rules\nNội quy nhóm +\nApply Preset +\nĐã đọc & Đồng ý"]
    Shell --> Reviews["/reviews\nTự đánh giá, Leader chấm\n(+Điểm tham khảo),\nGóp ý Leader (Ẩn danh) + Export"]
    Shell --> Reports["/reports\nTạo Báo cáo AI (5 phần)\n+ Lịch sử + Copy/.md/In PDF"]
    Shell --> Settings["/settings (Leader)\nChọn Preset / Tự chỉnh\n+ Ngưỡng nhắc deadline"]
```

### 4.2. Chuẩn hóa xử lý `loading / error / empty`
Dùng 3 component chuẩn (`LoadingState`, `ErrorState`, `EmptyState`) trên toàn app:
- **`loading`:** Skeleton khớp hình dáng layout (5 cột skeleton cho Kanban, 4 thẻ KPI + khung biểu đồ cho Dashboard, khung đảo nhấp nháy nhẹ cho Đảo Tiến Độ). Riêng nút **Tạo Báo cáo AI** hiển thị trạng thái tiến trình (*"Đang tổng hợp dữ liệu dự án & phân tích bằng AI..."*) và vô hiệu hóa bấm trùng.
- **`error`:** Hiển thị `ErrorState` tại vùng dữ liệu kèm thông điệp tiếng Việt dễ hiểu + nút **"Thử lại"** (gọi lại fetch). Các thao tác mutation (kéo-thả Kanban, lưu comment/review, gửi reminder) dùng toast báo lỗi và **rollback UI lạc quan** nếu API trả lỗi (vd: `403` hoặc mất kết nối).
- **`empty`:** Hiển thị `EmptyState` rõ ngữ cảnh và nút hành động phù hợp vai trò:
  - *Board/Backlog trống hoặc không khớp bộ lọc:* hiện nút **"Xóa bộ lọc"** hoặc **"Tạo công việc đầu tiên"**.
  - *Đảo Tiến Độ ở `0%`:* hiển thị **Stage 0 (Đảo đất trống & cọc bản vẽ)** kèm lời dẫn *"Nhóm trưởng đã vạch lộ trình — hãy hoàn thành task đầu tiên để bắt đầu đổ móng!"*.
  - *Lịch Deadline / Chuông trống:* hiển thị thông điệp tích cực *"Không có công việc quá hạn hoặc sắp đến hạn"*.
  - *Nội quy / Báo cáo AI / Đánh giá chưa có dữ liệu:* Leader thấy nút CTA tạo mới (hoặc *"Áp dụng nội quy mẫu"*); Member thấy thông báo chờ Leader khởi tạo.

---

## 5. Các mốc triển khai độc lập (Milestones & Bite-sized Tasks)

---

### Mốc 1: Setup, Database Schema & Seed Data
**Verification Criteria (Mốc 1):**
- `npm run db:push` (hoặc `prisma migrate dev`) tạo thành công đủ 12 bảng, enums và indexes trên PostgreSQL.
- `npm run db:seed` chạy idempotent thành công, tạo đủ 1 dự án `SOFTWARE`, 4 user, 3 milestone, 16–18 task (có 3 task quá hạn & 2–3 task sắp hạn), 4 rule, 12+ tool usages, 2 reminders, dữ liệu review M1/M2, 25+ activity logs và 1 báo cáo mẫu.

#### Task 1: Khởi tạo Monorepo, Server & Client Scaffolding
**Files:**
- Create: `package.json`, `.gitignore`
- Create: `server/package.json`, `server/tsconfig.json`, `server/.env.example`, `server/vitest.config.ts`
- Create: `server/src/config/env.ts`, `server/src/config/presets.ts`, `server/src/lib/prisma.ts`
- Create: `client/package.json`, `client/tsconfig.json`, `client/vite.config.ts`, `client/index.html`, `client/src/main.tsx`, `client/src/index.css`
- Test: `server/src/__tests__/presets.test.ts`

**Interfaces:**
- Produces: `env` (`{ DATABASE_URL, JWT_SECRET, GEMINI_API_KEY?, PORT }`), `PROJECT_PRESETS: Record<ProjectType, ProjectPresetDefinition>`, `prisma: PrismaClient`.

- [ ] **Step 1:** Khởi tạo `package.json` gốc (cài `concurrently` với scripts `dev`, `build`, `test`, `db:push`, `db:seed`) cùng cấu hình TypeScript/Vite/Tailwind cho `client/` (proxy `/api` sang `http://localhost:4000`) và Express/Vitest cho `server/`.
- [ ] **Step 2:** Viết unit test `server/src/__tests__/presets.test.ts` kiểm tra `PROJECT_PRESETS` có đủ 4 khóa `SOFTWARE | RESEARCH | PRESENTATION | CUSTOM`, mỗi preset có đủ 5 khóa `kanbanLabels` (`BACKLOG`, `TODO`, `IN_PROGRESS`, `IN_REVIEW`, `DONE`), `recommendedTools` và `starterRules`.
- [ ] **Step 3:** Chạy `npm --prefix server test -- presets.test.ts` → xác nhận FAIL vì chưa có `presets.ts`.
- [ ] **Step 4:** Implement `server/src/config/env.ts` (Zod validation), `server/src/config/presets.ts` và `server/src/lib/prisma.ts`.
- [ ] **Step 5:** Chạy `npm --prefix server test -- presets.test.ts` → xác nhận PASS. Commit `chore: scaffold monorepo, env config, and project presets`.

#### Task 2: Prisma Schema (12 bảng + Indexes) & Script Seed động
**Files:**
- Create: `server/prisma/schema.prisma`
- Create: `server/prisma/seed.ts`
- Test: `server/src/__tests__/seed.test.ts`

**Interfaces:**
- Consumes: `PROJECT_PRESETS` from `server/src/config/presets.ts`, `prisma` from `server/src/lib/prisma.ts`.
- Produces: `seedDatabase(prismaClient: PrismaClient): Promise<{ projectId: string }>` và Prisma generated client cho đủ 12 bảng.

- [ ] **Step 1:** Khai báo `server/prisma/schema.prisma` với đầy đủ 12 models, 12 enums, foreign keys, unique constraints và tất cả indexes đã chốt ở Mục 2.
- [ ] **Step 2:** Chạy `npx --prefix server prisma generate` và `npx --prefix server prisma db push` → xác nhận schema đồng bộ không lỗi.
- [ ] **Step 3:** Viết `server/prisma/seed.ts` export hàm `seedDatabase()` sinh dữ liệu mẫu theo mốc thời gian động quanh `new Date()`: 4 user (mật khẩu mặc định `demo1234` hash `bcrypt`), 1 project `SOFTWARE` (`reminder_lead_days: 3`), 3 milestones (M1 Done, M2 Active, M3 Planned), 17 tasks (có 3 task quá hạn, 2–3 task sắp hạn 1–2 ngày, tỷ lệ Done ~47%), 4 rules (2 ghim, xác nhận 4/4 & 3/4), 12+ `task_tool_usages` (chừa 1 task `DONE` chưa khai báo công cụ), 2 `reminders` (1 chưa đọc), `team_reviews` (đủ M1 gồm 1 ẩn danh + 1 phần M2), 25+ `activity_logs`, 10+ `comments`, 1 `progress_reports` mẫu.
- [ ] **Step 4:** Viết test `server/src/__tests__/seed.test.ts` kiểm tra chạy `seedDatabase()` 2 lần liên tiếp (idempotent) vẫn ra đúng số lượng user/milestone/task quá hạn/rule/review mẫu.
- [ ] **Step 5:** Chạy `npm --prefix server test -- seed.test.ts` → xác nhận PASS. Commit `feat(db): add prisma schema with indexes and dynamic demo seed`.

---

### Mốc 2: Backend Core API, RBAC, Activity Logger & Analytics
**Verification Criteria (Mốc 2):**
- Toàn bộ test integration Supertest cho Auth, RBAC, Project Presets, Milestones, Tasks/Comments/Tools, Rules, Calendar/Reminders, Reviews (gồm test ẩn danh), Analytics & Island đều PASS.
- Mọi thao tác tạo task, đổi trạng thái, đổi người phụ trách, đổi deadline đều tự sinh `activity_logs` trong DB.

#### Task 3: Express App, Middleware Auth/RBAC & Auth Routes
**Files:**
- Create: `server/src/app.ts`, `server/src/index.ts`
- Create: `server/src/middleware/auth.ts`, `server/src/middleware/rbac.ts`, `server/src/middleware/errorHandler.ts`
- Create: `server/src/routes/auth.routes.ts`
- Test: `server/src/__tests__/auth.test.ts`

**Interfaces:**
- Produces: `app: Express`, `requireAuth` (gắn `req.user: { id, email, name, role }`), `requireLeader`, `AppError`.

- [ ] **Step 1:** Viết test `server/src/__tests__/auth.test.ts` cho `GET /api/auth/demo-users`, `POST /api/auth/demo-login`, `POST /api/auth/login` (đúng/sai mật khẩu), `GET /api/auth/me` (có/không token) và kiểm tra `requireLeader` trả `403` với `MEMBER`.
- [ ] **Step 2:** Chạy `npm --prefix server test -- auth.test.ts` → xác nhận FAIL.
- [ ] **Step 3:** Implement `errorHandler.ts`, `auth.ts`, `rbac.ts`, `auth.routes.ts`, `app.ts`, `index.ts`.
- [ ] **Step 4:** Chạy `npm --prefix server test -- auth.test.ts` → xác nhận PASS. Commit `feat(server): add auth, demo-login, jwt and rbac middleware`.

#### Task 4: Activity Logger Service, Project Preset Routes & Team Rules Routes
**Files:**
- Create: `server/src/services/activity.service.ts`
- Create: `server/src/routes/project.routes.ts`
- Create: `server/src/routes/rule.routes.ts`
- Modify: `server/src/app.ts`
- Test: `server/src/__tests__/project-rules.test.ts`

**Interfaces:**
- Consumes: `requireAuth`, `requireLeader`, `PROJECT_PRESETS`.
- Produces: `logActivity(tx, input)`, routes `/api/project/*` và `/api/rules/*`.

- [ ] **Step 1:** Viết test `server/src/__tests__/project-rules.test.ts` gồm: (a) Leader đổi `project_type` từ `SOFTWARE` → `RESEARCH` → `CUSTOM` vẫn giữ nguyên `tasks.status` và `project_rules` hiện có (**Review Focus #2**); (b) Member gọi `PATCH /api/project` hoặc `POST /api/rules` nhận `403`; (c) Leader gọi `POST /api/rules/apply-preset` không tạo trùng tiêu đề; (d) Member bấm `POST /api/rules/:id/acknowledge` tăng `ackCount` và sinh `activity_logs`.
- [ ] **Step 2:** Chạy `npm --prefix server test -- project-rules.test.ts` → xác nhận FAIL.
- [ ] **Step 3:** Implement `activity.service.ts`, `project.routes.ts`, `rule.routes.ts` và gắn vào `app.ts`.
- [ ] **Step 4:** Chạy `npm --prefix server test -- project-rules.test.ts` → xác nhận PASS. Commit `feat(server): add activity logger, project presets, and team rules API`.

#### Task 5: Milestones, Tasks, Comments & Tool Usage APIs (kèm Auto Activity Log)
**Files:**
- Create: `server/src/routes/milestone.routes.ts`
- Create: `server/src/routes/task.routes.ts`
- Modify: `server/src/app.ts`
- Test: `server/src/__tests__/tasks-milestones.test.ts`

**Interfaces:**
- Consumes: `requireAuth`, `requireLeader`, `logActivity`.
- Produces: routes `/api/milestones/*` và `/api/tasks/*` (kèm `comments` và `tools`).

- [ ] **Step 1:** Viết test `server/src/__tests__/tasks-milestones.test.ts` kiểm tra: (a) CRUD Milestone (Leader được, Member `403`); (b) Tạo task, đổi trạng thái sang `DONE` gán `completed_at`, kéo ngược về `IN_PROGRESS` reset `completed_at = null` (**Review Focus #3**); (c) Đổi `assigneeId` và `dueDate` tự động sinh đủ 4 loại `activity_logs` (`TASK_CREATED`, `TASK_STATUS_CHANGED`, `TASK_ASSIGNED`, `TASK_DUE_DATE_CHANGED`); (d) Member sửa/xóa task của người khác trả `403` (**Review Focus #5**), nhưng tự nhận task `unassigned`, comment và thêm `task_tool_usages` trên task của mình trả `201`.
- [ ] **Step 2:** Chạy `npm --prefix server test -- tasks-milestones.test.ts` → xác nhận FAIL.
- [ ] **Step 3:** Implement `milestone.routes.ts` và `task.routes.ts` (mọi mutation bọc `prisma.$transaction` + `logActivity`).
- [ ] **Step 4:** Chạy `npm --prefix server test -- tasks-milestones.test.ts` → xác nhận PASS. Commit `feat(server): add milestones, tasks, comments, tool usages and auto activity logs`.

#### Task 6: Calendar, `.ics` Export, In-App Reminders & Analytics/Island APIs
**Files:**
- Create: `server/src/lib/ics.ts`
- Create: `server/src/services/reminder.service.ts`
- Create: `server/src/services/analytics.service.ts`
- Create: `server/src/routes/calendar.routes.ts`
- Create: `server/src/routes/analytics.routes.ts`
- Modify: `server/src/app.ts`
- Test: `server/src/__tests__/calendar-analytics.test.ts`

**Interfaces:**
- Consumes: `requireAuth`, `requireLeader`, `logActivity`.
- Produces: `getContributionMetrics(projectId, filter)`, `getToolAnalytics(projectId, filter)`, `getIslandSnapshot(projectId)`, `getRemindersForUser(projectId, user)`, `buildIcsFeed(events)`.

- [ ] **Step 1:** Viết test `server/src/__tests__/calendar-analytics.test.ts` kiểm tra: (a) `GET /api/calendar` phân loại đúng `overdue/today/upcoming` theo `reminder_lead_days`; (b) `GET /api/calendar/export.ics` trả `text/calendar` có `BEGIN:VCALENDAR` và `VEVENT`; (c) `POST /api/reminders` (Leader gửi được + ghi `REMINDER_SENT`, Member nhận `403`) và `PATCH /api/reminders/:id/read`; (d) `GET /api/analytics/contributions`, `/tools`, `/island` (kiểm tra map 6 stage `0..5` và `weather: 'CLOUDY'` khi có overdue).
- [ ] **Step 2:** Chạy `npm --prefix server test -- calendar-analytics.test.ts` → xác nhận FAIL.
- [ ] **Step 3:** Implement `ics.ts`, `reminder.service.ts`, `analytics.service.ts`, `calendar.routes.ts`, `analytics.routes.ts`.
- [ ] **Step 4:** Chạy `npm --prefix server test -- calendar-analytics.test.ts` → xác nhận PASS. Commit `feat(server): add calendar, ics export, reminders, and analytics/island APIs`.

#### Task 7: Team Reviews & Self-Assessment API (kèm Điểm tham khảo & Bảo vệ Ẩn danh)
**Files:**
- Create: `server/src/services/review.service.ts`
- Create: `server/src/routes/review.routes.ts`
- Modify: `server/src/app.ts`
- Test: `server/src/__tests__/reviews.test.ts`

**Interfaces:**
- Consumes: `getContributionMetrics` from `analytics.service.ts`, `logActivity`.
- Produces: `getReviewsPayload(projectId, user, milestoneId?)`, `getAnonymizedReviewSummary(projectId, milestoneId?)`, routes `/api/reviews/*`.

- [ ] **Step 1:** Viết test `server/src/__tests__/reviews.test.ts` kiểm tra: (a) Công thức `suggestedScore = round((completionRate * 0.6 + onTimeRate * 0.4) * 10, 1)` (trả `null` nếu `assigned === 0`); (b) Member gửi `MEMBER_TO_LEADER` với `isAnonymous: true` → `GET /api/reviews` dưới quyền Leader trả `reviewerId: null, reviewerName: "Thành viên ẩn danh"`, và `activity_logs` tương ứng có `actorId: null` (**Review Focus #1**); (c) Member gọi `PUT /api/reviews` loại `LEADER_TO_MEMBER` trả `403` (**Review Focus #5**); (d) `GET /api/reviews/export` trả Markdown hợp lệ.
- [ ] **Step 2:** Chạy `npm --prefix server test -- reviews.test.ts` → xác nhận FAIL.
- [ ] **Step 3:** Implement `review.service.ts` và `review.routes.ts`.
- [ ] **Step 4:** Chạy `npm --prefix server test -- reviews.test.ts` → xác nhận PASS. Commit `feat(server): add team reviews API with suggested score and strict anonymity`.

---

### Mốc 3: AI Progress Report Service & Fallback
**Verification Criteria (Mốc 3):**
- `POST /api/projects/:id/ai-report` đọc dữ liệu thật từ PostgreSQL, gọi Gemini API ở tầng server khi có `GEMINI_API_KEY`, và tự động trả về `source: "FALLBACK"` đủ 5 phần khi không có key / API lỗi / timeout.
- Lưu lịch sử vào `progress_reports`, đọc lại được qua `GET /api/projects/:id/ai-reports`.

#### Task 8: Server-side AI Report Service (Gemini + Rule-based Fallback) & Routes
**Files:**
- Create: `server/src/services/aiReport.service.ts`
- Create: `server/src/routes/report.routes.ts`
- Modify: `server/src/app.ts`
- Test: `server/src/__tests__/ai-report.test.ts`

**Interfaces:**
- Consumes: `getContributionMetrics`, `getToolAnalytics`, `getIslandSnapshot` (`analytics.service.ts`), `getAnonymizedReviewSummary` (`review.service.ts`), `env.GEMINI_API_KEY`.
- Produces: `generateProjectAiReport(projectId, actorId, options)`, `buildFallbackReport(snapshot)`, routes `POST /api/projects/:id/ai-report`, `GET /api/projects/:id/ai-reports`, `GET /api/projects/:id/ai-reports/:reportId`.

- [ ] **Step 1:** Viết test `server/src/__tests__/ai-report.test.ts` (mock client Gemini) kiểm tra: (a) Member gọi `POST /api/projects/:id/ai-report` trả `403` (**Review Focus #5**); (b) Gemini thành công → lưu DB với `source: "AI"`, đủ 5 phần trong `contentJson` và `contentMarkdown`; (c) Gemini throw lỗi / timeout / thiếu key → trả HTTP `200` với `source: "FALLBACK"`, vẫn liệt kê đúng task quá hạn thật từ DB (**Review Focus #4**); (d) Khi `includeReviews: true`, dữ liệu truyền vào prompt và output tuyệt đối không chứa tên thành viên đã gửi review ẩn danh (**Review Focus #1**).
- [ ] **Step 2:** Chạy `npm --prefix server test -- ai-report.test.ts` → xác nhận FAIL.
- [ ] **Step 3:** Implement `aiReport.service.ts` (tách rõ `collectProjectSnapshot`, `callGeminiWithTimeout`, `buildFallbackReport`, `renderReportMarkdown`) và `report.routes.ts`.
- [ ] **Step 4:** Chạy `npm --prefix server test -- ai-report.test.ts` → xác nhận PASS. Commit `feat(ai): add server-side Gemini progress report endpoint with rule-based fallback`.

---

### Mốc 4: Frontend React Application
**Verification Criteria (Mốc 4):**
- `npm --prefix client run build` biên dịch TypeScript + Vite thành công không lỗi.
- Đăng nhập nhanh chuyển đổi mượt giữa Leader và Member; toàn bộ 9 trang trong Screen Map hiển thị đúng dữ liệu thật, xử lý đủ `loading / error / empty` và kiểm tra phân quyền ẩn/khóa thao tác Leader với Member.

#### Task 9: Frontend Core (API Client, AuthContext, AppShell, ReminderBell & LoginPage)
**Files:**
- Create: `client/src/types/index.ts`, `client/src/api/client.ts`, `client/src/context/AuthContext.tsx`
- Create: `client/src/components/common/LoadingState.tsx`, `ErrorState.tsx`, `EmptyState.tsx`
- Create: `client/src/components/layout/AppShell.tsx`, `ReminderBell.tsx`
- Create: `client/src/pages/LoginPage.tsx`, `client/src/App.tsx`

**Interfaces:**
- Produces: `apiFetch<T>()`, `useAuth()`, `AppShell` (sidebar 8 mục + Header có `ReminderBell` + Quick User Switcher + Pinned Rules Strip).

- [ ] **Step 1:** Định nghĩa toàn bộ DTO types tại `client/src/types/index.ts` và `apiFetch` tại `client/src/api/client.ts` (gắn `Authorization: Bearer`, parse lỗi chuẩn, xử lý `401` tự đẩy về `/login`).
- [ ] **Step 2:** Xây dựng `AuthContext.tsx`, 3 component trạng thái dùng chung (`LoadingState`, `ErrorState`, `EmptyState`), `LoginPage.tsx` (form email/password + lưới thẻ *"Chọn nhanh tài khoản demo"*), `ReminderBell.tsx` (2 tab *Cảnh báo Deadline* & *Nhắc từ Nhóm trưởng* + nút Đánh dấu đã đọc) và `AppShell.tsx` + `App.tsx` (React Router).
- [ ] **Step 3:** Chạy `npm --prefix client run build` → xác nhận build PASS không lỗi TypeScript. Commit `feat(client): add auth flow, app shell, reminder bell, and common states`.

#### Task 10: BoardPage (Kanban 5 cột kéo-thả, Backlog, Milestones & TaskDetailDrawer)
**Files:**
- Create: `client/src/components/board/KanbanBoard.tsx`, `BacklogTable.tsx`, `TaskDetailDrawer.tsx`, `TaskFormModal.tsx`
- Create: `client/src/pages/BoardPage.tsx`

**Interfaces:**
- Consumes: `apiFetch`, `useAuth`, `ProjectConfig.kanbanLabels`, `ProjectConfig.recommendedTools`.
- Produces: `BoardPage` và `TaskDetailDrawer` (tái sử dụng từ Đảo Tiến Độ và Lịch Deadline).

- [ ] **Step 1:** Implement `KanbanBoard.tsx` dùng `@dnd-kit/core` (5 cột hiển thị nhãn động theo `kanbanLabels`, kéo-thả cập nhật lạc quan + rollback khi lỗi) và `BacklogTable.tsx` (tìm kiếm + lọc Milestone/Status/Assignee/Priority/Overdue).
- [ ] **Step 2:** Implement `TaskDetailDrawer.tsx` (chỉnh sửa theo RBAC, dropdown đổi trạng thái, danh sách Comments hỗ trợ link URL click được, mục **Nhật ký công cụ** chọn từ `recommendedTools` hoặc nhập tay + phân loại + mục đích + ghi chú kết quả, nút **"Gửi nhắc nhở"** cho Leader) và `TaskFormModal.tsx`.
- [ ] **Step 3:** Implement `BoardPage.tsx` kết hợp chuyển tab Kanban/Backlog và thanh quản lý Milestone (CRUD cho Leader, progress bar tự động).
- [ ] **Step 4:** Chạy `npm --prefix client run build` → xác nhận PASS. Commit `feat(client): add kanban drag-and-drop, backlog filters, milestones, comments and tool logs`.

#### Task 11: DashboardPage & Đảo Tiến Độ (`IslandPage` + `IslandSvgScene`)
**Files:**
- Create: `client/src/components/island/IslandSvgScene.tsx`
- Create: `client/src/pages/IslandPage.tsx`
- Create: `client/src/pages/DashboardPage.tsx`
- Modify: `client/src/index.css` (thêm keyframes sóng biển, mây trôi, fade-up các tầng nhà)

**Interfaces:**
- Consumes: `GET /api/analytics/contributions`, `/tools`, `/island`, `/activities`, `TaskDetailDrawer`.
- Produces: `IslandSvgScene` (prop `compact?: boolean` để tái sử dụng cho thẻ mini-preview trên Dashboard).

- [ ] **Step 1:** Implement `IslandSvgScene.tsx` bằng SVG đa lớp + CSS Animation cho đủ 6 giai đoạn (`Stage 0..5`), thời tiết (`SUNNY` / `CLOUDY` kèm badge số task quá hạn), avatar thành viên đóng góp và chi tiết trang trí phụ theo `projectType`.
- [ ] **Step 2:** Implement `IslandPage.tsx` gồm `IslandSvgScene`, danh sách chặng Milestone bấm vào mở panel xem nhanh task, và công tắc + thanh trượt **Xem trước Demo `0% → 100%`** (thuần state client).
- [ ] **Step 3:** Implement `DashboardPage.tsx` với bộ lọc Milestone/khoảng thời gian, thẻ KPI + thẻ mini `IslandSvgScene`, biểu đồ cột `recharts` đóng góp thành viên, bảng chi tiết thành viên, bảng **Thống kê sử dụng công cụ** và luồng Activity Log gần nhất.
- [ ] **Step 4:** Chạy `npm --prefix client run build` → xác nhận PASS. Commit `feat(client): add dashboard analytics, tool stats, and animated progress island`.

#### Task 12: CalendarPage (Lịch Deadline + `.ics`), RulesPage & ProjectSettingsPage
**Files:**
- Create: `client/src/pages/CalendarPage.tsx`
- Create: `client/src/pages/RulesPage.tsx`
- Create: `client/src/pages/ProjectSettingsPage.tsx`

**Interfaces:**
- Consumes: `/api/calendar*`, `/api/rules*`, `/api/project*`, `TaskDetailDrawer`.

- [ ] **Step 1:** Implement `CalendarPage.tsx` (2 chế độ Lưới lịch tháng Đỏ/Vàng/Xanh & Danh sách Agenda, lọc *"Của tôi"* / *"Toàn nhóm"*, bấm mở chi tiết, nút tải file `.ics`).
- [ ] **Step 2:** Implement `RulesPage.tsx` (danh sách nội quy nhóm, lọc danh mục, Leader thêm/sửa/xóa/ghim + nút **"Áp dụng gợi ý theo loại đồ án"**, Member bấm *"Đã đọc & Đồng ý"* hiện tiến độ `x/4`).
- [ ] **Step 3:** Implement `ProjectSettingsPage.tsx` (chỉ Leader chỉnh sửa: thẻ chọn 4 Preset có xem trước nhãn cột/công cụ, form tự chỉnh ở chế độ `CUSTOM`, chỉnh `reminder_lead_days`).
- [ ] **Step 4:** Chạy `npm --prefix client run build` → xác nhận PASS. Commit `feat(client): add deadline calendar, team rules, and project preset settings`.

#### Task 13: ReviewsPage (Đánh giá 3 chiều + Điểm tham khảo + Ẩn danh + Export)
**Files:**
- Create: `client/src/pages/ReviewsPage.tsx`

**Interfaces:**
- Consumes: `GET /api/reviews`, `PUT /api/reviews`, `GET /api/reviews/export`.

- [ ] **Step 1:** Implement `ReviewsPage.tsx` với bộ chọn đợt đánh giá (từng Milestone hoặc *"Tổng kết đồ án"*), 3 khu vực rõ ràng: (a) Form **Tự đánh giá** (thang 10 bước 0.5, mức tiến độ, nhận xét); (b) Bảng **Nhóm trưởng chấm Thành viên** (chỉ Leader thấy đủ cả nhóm kèm số liệu thật & cột **Điểm tham khảo tự động**; Member chỉ thấy kết quả của mình); (c) Form **Thành viên nhận xét Nhóm trưởng** (kèm checkbox **"Gửi ẩn danh"**; Leader thấy điểm trung bình & danh sách góp ý hiển thị *"Thành viên ẩn danh"*).
- [ ] **Step 2:** Gắn nút **Copy Markdown**, **Tải `.md`** và **In PDF** (`window.print()`).
- [ ] **Step 3:** Chạy `npm --prefix client run build` → xác nhận PASS. Commit `feat(client): add team reviews and self-assessment page with export`.

#### Task 14: ReportsPage (Báo cáo tiến độ AI 5 phần + Lịch sử + Copy/.md/In PDF)
**Files:**
- Create: `client/src/pages/ReportsPage.tsx`
- Modify: `client/src/index.css` (thêm quy tắc `@media print` ẩn sidebar/header khi in PDF báo cáo & bảng đánh giá)

**Interfaces:**
- Consumes: `POST /api/projects/:id/ai-report`, `GET /api/projects/:id/ai-reports*`.

- [ ] **Step 1:** Implement `ReportsPage.tsx`: thanh điều khiển tạo báo cáo cho Leader (chọn khoảng thời gian 7/14/30 ngày hoặc 1 Milestone, checkbox *"Kèm tóm tắt đánh giá nội bộ"*, nút Tạo báo cáo kèm loading state), danh sách lịch sử báo cáo bên trái, khung hiển thị 5 phần rõ ràng (kèm badge `AI` hoặc `Fallback Mode`), và bộ nút **Copy Markdown**, **Tải `.md`**, **In / Xuất PDF**.
- [ ] **Step 2:** Tinh chỉnh CSS `@media print` trong `client/src/index.css` để bản in PDF sạch, không dính thanh điều hướng.
- [ ] **Step 3:** Chạy `npm --prefix client run build` → xác nhận PASS. Commit `feat(client): add AI progress report generator, history, and print/export`.

---

### Mốc 5: Kiểm thử tổng thể & Chuẩn bị Demo
**Verification Criteria (Mốc 5):**
- Toàn bộ test suite `npm --prefix server test` PASS 100%.
- `npm --prefix client run build` và `npm --prefix server run build` PASS không lỗi.
- Chạy `npm run db:seed` + `npm run dev` và diễn tập trơn tru trọn vẹn 7 bước kịch bản demo trong `docs/spec.md` (kể cả kịch bản tắt `GEMINI_API_KEY` để xác nhận Fallback Mode).

#### Task 15: Kiểm thử End-to-End, Bảo mật Key & Tài liệu chạy Demo (`README.md`)
**Files:**
- Create: `README.md`
- Test: chạy toàn bộ `server/src/__tests__/*.test.ts` + smoke test thủ công theo kịch bản demo 7 bước.

- [ ] **Step 1:** Chạy kiểm tra tĩnh xác nhận không có `GEMINI_API_KEY` trong bất kỳ file nào của `client/`: `git grep -i GEMINI_API_KEY client/` → kết quả rỗng.
- [ ] **Step 2:** Chạy toàn bộ backend tests (`npm --prefix server test`) và build production cả 2 phía (`npm run build`) → xác nhận tất cả PASS.
- [ ] **Step 3:** Viết `README.md` ngắn gọn: yêu cầu môi trường (Node 18+, PostgreSQL), cấu hình `server/.env`, 3 lệnh chạy nhanh (`npm install` → `npm run db:push && npm run db:seed` → `npm run dev`), tài khoản demo mặc định và hướng dẫn kiểm tra Fallback Mode.
- [ ] **Step 4:** Khởi động `npm run dev` và xác minh đủ 7 bước kịch bản demo trong `docs/spec.md` (Đảo Tiến Độ + Preview → Lịch Deadline & Nhắc nhở → Nội quy & Preset → Kanban/Comment/Tool Usage → Đánh giá 3 chiều & Ẩn danh → Dashboard & Activity Log → Báo cáo AI + Xuất PDF). Commit `docs: add README and verify end-to-end demo flow`.
