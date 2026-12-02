import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import { PROJECT_PRESETS } from '../src/config/presets.js';

function daysFromNow(days: number, hours = 17): Date {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hours, 0, 0, 0);
  return d;
}

export async function seedDatabase(client: PrismaClient) {
  const preset = PROJECT_PRESETS.SOFTWARE;
  const passwordHash = await bcrypt.hash('demo1234', 10);

  // Idempotent reset of demo data
  await client.$transaction([
    client.progressReport.deleteMany(),
    client.activityLog.deleteMany(),
    client.teamReview.deleteMany(),
    client.reminder.deleteMany(),
    client.ruleAcknowledgement.deleteMany(),
    client.projectRule.deleteMany(),
    client.taskToolUsage.deleteMany(),
    client.comment.deleteMany(),
    client.task.deleteMany(),
    client.milestone.deleteMany(),
    client.projectMember.deleteMany(),
    client.project.deleteMany(),
    client.user.deleteMany(),
  ]);

  // 1. Users (4 thành viên rõ vai trò)
  const [leader, backend, frontend, qa] = await Promise.all([
    client.user.create({
      data: {
        name: 'Nguyễn Minh Anh',
        email: 'anh.nm@student.edu.vn',
        passwordHash,
        role: 'LEADER',
        jobTitle: 'Nhóm trưởng / Full-stack',
        avatarColor: '#4F46E5',
      },
    }),
    client.user.create({
      data: {
        name: 'Trần Quốc Bảo',
        email: 'bao.tq@student.edu.vn',
        passwordHash,
        role: 'MEMBER',
        jobTitle: 'Backend Developer',
        avatarColor: '#0EA5E9',
      },
    }),
    client.user.create({
      data: {
        name: 'Lê Thu Hà',
        email: 'ha.lt@student.edu.vn',
        passwordHash,
        role: 'MEMBER',
        jobTitle: 'Frontend Developer',
        avatarColor: '#10B981',
      },
    }),
    client.user.create({
      data: {
        name: 'Phạm Đức Huy',
        email: 'huy.pd@student.edu.vn',
        passwordHash,
        role: 'MEMBER',
        jobTitle: 'QA & Database',
        avatarColor: '#F59E0B',
      },
    }),
  ]);

  // 2. Sample Project
  const project = await client.project.create({
    data: {
      name: 'Website Quản lý Đồ án Nhóm - Nhóm 04',
      description:
        'Hệ thống quản lý công việc (Backlog/Kanban), Milestone, minh bạch công cụ AI, Đảo Tiến Độ và Báo cáo tiến độ tự động cho đồ án môn Công nghệ Phần mềm.',
      inviteCode: 'NHOM04IT',
      projectType: 'SOFTWARE',
      kanbanLabels: preset.kanbanLabels,
      recommendedTools: preset.recommendedTools,
      aiContextNote: preset.aiContextNote,
      reminderLeadDays: 3,
    },
  });

  // 2b. Project Memberships
  await client.projectMember.createMany({
    data: [
      { projectId: project.id, userId: leader.id, role: 'LEADER' },
      { projectId: project.id, userId: backend.id, role: 'MEMBER' },
      { projectId: project.id, userId: frontend.id, role: 'MEMBER' },
      { projectId: project.id, userId: qa.id, role: 'MEMBER' },
    ],
  });

  // 3. Milestones (1 Completed, 1 Active, 1 Planned)
  const [m1, m2, m3] = await Promise.all([
    client.milestone.create({
      data: {
        projectId: project.id,
        title: 'M1 — Phân tích & Thiết kế hệ thống',
        description: 'Chốt đặc tả MVP, ERD PostgreSQL, wireframe Figma và khởi tạo repository.',
        startDate: daysFromNow(-21),
        dueDate: daysFromNow(-8),
        status: 'COMPLETED',
      },
    }),
    client.milestone.create({
      data: {
        projectId: project.id,
        title: 'M2 — Xây dựng tính năng cốt lõi',
        description: 'Triển khai Auth/RBAC, Kanban kéo-thả, Activity Log, Nội quy, Lịch Deadline và Đảo Tiến Độ.',
        startDate: daysFromNow(-7),
        dueDate: daysFromNow(4),
        status: 'ACTIVE',
      },
    }),
    client.milestone.create({
      data: {
        projectId: project.id,
        title: 'M3 — Kiểm thử, AI Report & Bàn giao',
        description: 'Tích hợp Gemini AI Report + Fallback, kiểm thử E2E, hoàn thiện báo cáo và diễn tập demo.',
        startDate: daysFromNow(5),
        dueDate: daysFromNow(14),
        status: 'PLANNED',
      },
    }),
  ]);

  // 4. Tasks (16 tasks: 7 DONE, 3 OVERDUE open, 2 UPCOMING <=2 days, 4 other open)
  const taskSpecs = [
    // M1 (4 DONE: 3 đúng hạn, 1 trễ nhẹ)
    {
      milestoneId: m1.id,
      title: 'Chốt đặc tả yêu cầu & phân rã MVP',
      description: 'Tài liệu spec: https://docs.google.com/document/d/demo-spec',
      status: 'DONE' as const,
      priority: 'HIGH' as const,
      assigneeId: leader.id,
      dueDate: daysFromNow(-14),
      completedAt: daysFromNow(-15),
      position: 0,
    },
    {
      milestoneId: m1.id,
      title: 'Thiết kế ERD & Schema PostgreSQL 12 bảng',
      description: 'Định nghĩa khóa ngoại, enums và indexes tối ưu truy vấn quá hạn.',
      status: 'DONE' as const,
      priority: 'HIGH' as const,
      assigneeId: qa.id,
      dueDate: daysFromNow(-12),
      completedAt: daysFromNow(-12),
      position: 1,
    },
    {
      milestoneId: m1.id,
      title: 'Thiết kế Wireframe giao diện Kanban & Đảo Tiến Độ',
      description: 'Figma link: https://figma.com/file/demo-gpms-ui',
      status: 'DONE' as const,
      priority: 'MEDIUM' as const,
      assigneeId: frontend.id,
      dueDate: daysFromNow(-10),
      completedAt: daysFromNow(-9), // hoàn thành trễ 1 ngày
      position: 2,
    },
    {
      milestoneId: m1.id,
      title: 'Khởi tạo Monorepo Express + Vite + Docker PostgreSQL',
      description: 'Cấu hình script dev/migrate/seed và biến môi trường tách biệt.',
      status: 'DONE' as const,
      priority: 'HIGH' as const,
      assigneeId: backend.id,
      dueDate: daysFromNow(-9),
      completedAt: daysFromNow(-10),
      position: 3,
    },

    // M2 (3 DONE, 3 OVERDUE open, 2 UPCOMING, 1 IN_REVIEW)
    {
      milestoneId: m2.id,
      title: 'Xây dựng API Đăng nhập JWT & Chọn nhanh user demo',
      description: 'Hỗ trợ email/mật khẩu hash bcrypt và nút demo-login.',
      status: 'DONE' as const,
      priority: 'HIGH' as const,
      assigneeId: backend.id,
      dueDate: daysFromNow(-5),
      completedAt: daysFromNow(-5),
      position: 4,
    },
    {
      milestoneId: m2.id,
      title: 'Xây dựng giao diện AppShell, Sidebar & Thanh Nội quy ghim',
      description: 'Hoàn thiện layout responsive kèm bộ chuyển nhanh user demo.',
      status: 'DONE' as const,
      priority: 'MEDIUM' as const,
      assigneeId: frontend.id,
      dueDate: daysFromNow(-4),
      completedAt: daysFromNow(-4),
      position: 5,
    },
    {
      // Cố tình KHÔNG khai báo tool usage cho task DONE này để AI đối chiếu rule
      milestoneId: m2.id,
      title: 'Viết bộ test phân quyền RBAC Leader vs Member',
      description: 'Kiểm tra chặn HTTP 403 cho các endpoint quản trị.',
      status: 'DONE' as const,
      priority: 'MEDIUM' as const,
      assigneeId: qa.id,
      dueDate: daysFromNow(-3),
      completedAt: daysFromNow(-2), // hoàn thành trễ 1 ngày
      position: 6,
    },
    {
      // OVERDUE #1
      milestoneId: m2.id,
      title: 'Hoàn thiện API tự động ghi Activity Log cho mọi thay đổi task',
      description: 'Bọc prisma.$transaction khi tạo task, đổi trạng thái, đổi assignee, đổi due_date.',
      status: 'IN_PROGRESS' as const,
      priority: 'HIGH' as const,
      assigneeId: backend.id,
      dueDate: daysFromNow(-2),
      completedAt: null,
      position: 0,
    },
    {
      // OVERDUE #2
      milestoneId: m2.id,
      title: 'Triển khai kéo-thả Kanban 5 cột với @dnd-kit',
      description: 'Cập nhật trạng thái lạc quan và tự rollback khi API trả lỗi.',
      status: 'IN_REVIEW' as const,
      priority: 'HIGH' as const,
      assigneeId: frontend.id,
      dueDate: daysFromNow(-1),
      completedAt: null,
      position: 0,
    },
    {
      // OVERDUE #3
      milestoneId: m2.id,
      title: 'Kiểm thử truy vấn task quá hạn & xuất lịch .ics',
      description: 'Xác minh định dạng VCALENDAR tương thích Google Calendar.',
      status: 'TODO' as const,
      priority: 'MEDIUM' as const,
      assigneeId: qa.id,
      dueDate: daysFromNow(-1),
      completedAt: null,
      position: 0,
    },
    {
      // UPCOMING #1 (còn 1 ngày)
      milestoneId: m2.id,
      title: 'Thiết kế SVG đa lớp 6 giai đoạn cho Đảo Tiến Độ',
      description: 'Hiệu ứng sóng biển, mây cảnh báo quá hạn và thanh Preview 0-100%.',
      status: 'IN_PROGRESS' as const,
      priority: 'HIGH' as const,
      assigneeId: frontend.id,
      dueDate: daysFromNow(1),
      completedAt: null,
      position: 1,
    },
    {
      // UPCOMING #2 (còn 2 ngày)
      milestoneId: m2.id,
      title: 'Xây dựng API Đánh giá nhóm 3 chiều & bảo vệ ẩn danh',
      description: 'Tính Điểm tham khảo tự động và ẩn reviewer_id khi is_anonymous = true.',
      status: 'TODO' as const,
      priority: 'HIGH' as const,
      assigneeId: leader.id,
      dueDate: daysFromNow(2),
      completedAt: null,
      position: 1,
    },
    {
      milestoneId: m2.id,
      title: 'Kết nối Dashboard thống kê đóng góp & công cụ với Recharts',
      description: 'Biểu đồ cột đúng hạn/trễ hạn/quá hạn và bảng tra cứu Tool Usage.',
      status: 'IN_REVIEW' as const,
      priority: 'MEDIUM' as const,
      assigneeId: leader.id,
      dueDate: daysFromNow(4),
      completedAt: null,
      position: 1,
    },

    // M3 (3 open tasks in BACKLOG/TODO)
    {
      milestoneId: m3.id,
      title: 'Tích hợp Gemini API tầng server & Rule-based Fallback cho AI Report',
      description: 'Endpoint POST /api/projects/:id/ai-report đọc dữ liệu thật từ PostgreSQL.',
      status: 'TODO' as const,
      priority: 'HIGH' as const,
      assigneeId: backend.id,
      dueDate: daysFromNow(7),
      completedAt: null,
      position: 2,
    },
    {
      milestoneId: m3.id,
      title: 'Tối ưu CSS @media print để xuất PDF báo cáo tiến độ & bảng điểm',
      description: 'Ẩn sidebar/header và ngắt trang sạch sẽ khi in PDF.',
      status: 'BACKLOG' as const,
      priority: 'LOW' as const,
      assigneeId: frontend.id,
      dueDate: daysFromNow(10),
      completedAt: null,
      position: 0,
    },
    {
      milestoneId: m3.id,
      title: 'Diễn tập kịch bản demo 7 phút & đóng gói README bàn giao',
      description: 'Kiểm thử toàn bộ luồng từ seed, đổi Preset đến tạo báo cáo AI.',
      status: 'BACKLOG' as const,
      priority: 'MEDIUM' as const,
      assigneeId: null, // unassigned để Nhóm trưởng demo phân công/cảnh báo
      dueDate: daysFromNow(13),
      completedAt: null,
      position: 1,
    },
  ];

  const tasks = [];
  for (const spec of taskSpecs) {
    const t = await client.task.create({
      data: {
        projectId: project.id,
        milestoneId: spec.milestoneId,
        title: spec.title,
        description: spec.description,
        status: spec.status,
        priority: spec.priority,
        assigneeId: spec.assigneeId,
        createdById: leader.id,
        dueDate: spec.dueDate,
        completedAt: spec.completedAt,
        position: spec.position,
      },
    });
    tasks.push(t);
  }

  // 5. Comments (10 comments trải nhiều ngày)
  const commentData = [
    { taskIdx: 0, authorId: leader.id, content: 'Đã chốt spec v1 với cả nhóm: https://docs.google.com/document/d/demo-spec', daysAgo: 15 },
    { taskIdx: 1, authorId: qa.id, content: 'Đã thêm composite index (project_id, status, due_date) để truy vấn task quá hạn nhanh.', daysAgo: 12 },
    { taskIdx: 2, authorId: frontend.id, content: 'Cập nhật bản Figma cuối cho 5 cột Kanban và Đảo Tiến Độ.', daysAgo: 9 },
    { taskIdx: 4, authorId: backend.id, content: 'PR #12 đã merge, hỗ trợ cả JWT login chuẩn và demo-login 1 click.', daysAgo: 5 },
    { taskIdx: 5, authorId: leader.id, content: 'Giao diện Sidebar rất gọn, đã kiểm tra responsive trên màn hình 1366px.', daysAgo: 4 },
    { taskIdx: 7, authorId: backend.id, content: 'Đang bổ sung log đổi due_date và kiểm tra transaction rollback, sẽ xong tối nay.', daysAgo: 1 },
    { taskIdx: 7, authorId: leader.id, content: 'Bảo ưu tiên đẩy xong phần này trong hôm nay để không chặn Dashboard nhé.', daysAgo: 1 },
    { taskIdx: 8, authorId: frontend.id, content: 'Đã mở PR #19 cho kéo-thả Kanban, nhờ Minh Anh review giúp phần rollback khi 403.', daysAgo: 1 },
    { taskIdx: 9, authorId: qa.id, content: 'Đang viết test case cho timezone Asia/Ho_Chi_Minh khi xuất file .ics.', daysAgo: 0 },
    { taskIdx: 10, authorId: frontend.id, content: 'Đã vẽ xong Stage 0 đến Stage 3 của Đảo Tiến Độ bằng SVG thuần.', daysAgo: 0 },
  ];

  for (const c of commentData) {
    await client.comment.create({
      data: {
        taskId: tasks[c.taskIdx].id,
        authorId: c.authorId,
        content: c.content,
        createdAt: daysFromNow(-c.daysAgo, 14),
      },
    });
  }

  // 6. Task Tool Usages (12 bản ghi minh bạch công cụ; task[6] cố tình bỏ trống để AI nhắc rule)
  const toolUsagesData = [
    { taskIdx: 0, userId: leader.id, toolName: 'Gemini', category: 'AI' as const, purpose: 'Brainstorm phạm vi MVP và rà soát tiêu chí nghiệm thu', resultNote: 'Hoàn thiện docs/spec.md' },
    { taskIdx: 1, userId: qa.id, toolName: 'ChatGPT', category: 'AI' as const, purpose: 'Đề xuất composite index tối ưu truy vấn task quá hạn', resultNote: 'Áp dụng vào schema.prisma' },
    { taskIdx: 1, userId: qa.id, toolName: 'VS Code', category: 'DEV' as const, purpose: 'Viết Prisma schema và migration SQL', resultNote: 'Đã chạy migrate sạch' },
    { taskIdx: 2, userId: frontend.id, toolName: 'Figma', category: 'DESIGN' as const, purpose: 'Thiết kế wireframe Kanban, Dashboard và Đảo Tiến Độ', resultNote: 'https://figma.com/file/demo-gpms-ui' },
    { taskIdx: 3, userId: backend.id, toolName: 'GitHub', category: 'DEV' as const, purpose: 'Thiết lập nhánh main và chuẩn commit nhóm', resultNote: 'Repo đã sẵn sàng' },
    { taskIdx: 4, userId: backend.id, toolName: 'Cursor / Copilot', category: 'AI' as const, purpose: 'Sinh khung middleware JWT và Zod schema validation', resultNote: 'Đã rà soát thủ công toàn bộ logic bảo mật' },
    { taskIdx: 4, userId: backend.id, toolName: 'Postman', category: 'DEV' as const, purpose: 'Kiểm thử endpoint /api/auth/login và /api/auth/demo-login', resultNote: 'Pass 100% test cases' },
    { taskIdx: 5, userId: frontend.id, toolName: 'Cursor / Copilot', category: 'AI' as const, purpose: 'Gợi ý utility class Tailwind cho AppShell responsive', resultNote: 'Tinh chỉnh lại màu sắc theo Figma' },
    { taskIdx: 7, userId: backend.id, toolName: 'Postman', category: 'DEV' as const, purpose: 'Kiểm thử ghi log tự động khi đổi trạng thái task', resultNote: 'Đang hoàn tất case đổi due_date' },
    { taskIdx: 8, userId: frontend.id, toolName: 'Gemini', category: 'AI' as const, purpose: 'Tra cứu mẫu optimistic update với @dnd-kit/core', resultNote: 'Áp dụng vào KanbanBoard.tsx' },
    { taskIdx: 10, userId: frontend.id, toolName: 'Figma', category: 'DESIGN' as const, purpose: 'Phác thảo vector 6 giai đoạn xây nhà trên đảo', resultNote: 'Export tọa độ SVG sạch' },
    { taskIdx: 12, userId: leader.id, toolName: 'ChatGPT', category: 'AI' as const, purpose: 'Gợi ý cấu trúc biểu đồ cột xếp chồng bằng Recharts', resultNote: 'Đã tích hợp vào Dashboard' },
  ];

  for (const tu of toolUsagesData) {
    await client.taskToolUsage.create({
      data: {
        taskId: tasks[tu.taskIdx].id,
        userId: tu.userId,
        toolName: tu.toolName,
        category: tu.category,
        purpose: tu.purpose,
        resultNote: tu.resultNote,
      },
    });
  }

  // 7. Project Rules (4 nội quy mẫu) + Acknowledgements
  const rules = await Promise.all([
    client.projectRule.create({
      data: {
        projectId: project.id,
        title: 'Khai báo công cụ & AI sử dụng trên từng task',
        description: 'Mỗi task hoàn thành phải ghi rõ công cụ (đặc biệt AI) và mục đích sử dụng trong mục Nhật ký công cụ.',
        category: 'AI_TOOL',
        severity: 'REQUIRED',
        isPinned: true,
        isActive: true,
        createdById: leader.id,
      },
    }),
    client.projectRule.create({
      data: {
        projectId: project.id,
        title: 'Báo trễ hạn trước 24 giờ',
        description: 'Nếu có nguy cơ trễ deadline, thành viên phải comment trực tiếp trên task trước 24h để cả nhóm kịp điều phối.',
        category: 'DEADLINE',
        severity: 'REQUIRED',
        isPinned: true,
        isActive: true,
        createdById: leader.id,
      },
    }),
    client.projectRule.create({
      data: {
        projectId: project.id,
        title: 'Review chéo trước khi kéo sang Done',
        description: 'Task code hoặc UI cần qua cột Code Review và có ít nhất 1 nhận xét trước khi hoàn thành.',
        category: 'REVIEW',
        severity: 'RECOMMENDED',
        isPinned: false,
        isActive: true,
        createdById: leader.id,
      },
    }),
    client.projectRule.create({
      data: {
        projectId: project.id,
        title: 'Cập nhật tiến độ trước buổi họp tối Thứ 5',
        description: 'Tất cả thành viên cập nhật trạng thái Kanban và log công việc trước 20h00 Thứ 5 hàng tuần.',
        category: 'COMMUNICATION',
        severity: 'RECOMMENDED',
        isPinned: false,
        isActive: true,
        createdById: leader.id,
      },
    }),
  ]);

  const allUsers = [leader, backend, frontend, qa];
  // Rule 0 & 1: 4/4 ack; Rule 2: 3/4 ack; Rule 3: 2/4 ack
  for (const u of allUsers) {
    await client.ruleAcknowledgement.create({ data: { ruleId: rules[0].id, userId: u.id } });
    await client.ruleAcknowledgement.create({ data: { ruleId: rules[1].id, userId: u.id } });
  }
  for (const u of [leader, backend, frontend]) {
    await client.ruleAcknowledgement.create({ data: { ruleId: rules[2].id, userId: u.id } });
  }
  for (const u of [leader, frontend]) {
    await client.ruleAcknowledgement.create({ data: { ruleId: rules[3].id, userId: u.id } });
  }

  // 8. Reminders (2 lời nhắc từ Nhóm trưởng: 1 đã đọc, 1 chưa đọc)
  await client.reminder.create({
    data: {
      projectId: project.id,
      taskId: tasks[8].id,
      senderId: leader.id,
      recipientId: frontend.id,
      message: 'Thu Hà ơi, nhớ kiểm tra lại case rollback kéo-thả Kanban để kịp chốt M2 nhé!',
      isRead: true,
      readAt: daysFromNow(-1, 18),
      createdAt: daysFromNow(-1, 15),
    },
  });
  await client.reminder.create({
    data: {
      projectId: project.id,
      taskId: tasks[7].id,
      senderId: leader.id,
      recipientId: backend.id,
      message: 'Task Activity Log đã quá hạn 2 ngày — Bảo cập nhật tiến độ và chốt PR trong hôm nay nhé.',
      isRead: false,
      createdAt: daysFromNow(0, 9),
    },
  });

  // 9. Team Reviews (Đầy đủ 3 chiều cho M1 gồm 1 ẩn danh + 1 phần M2)
  const m1Scope = `MILESTONE:${m1.id}`;
  const m2Scope = `MILESTONE:${m2.id}`;

  const reviewRows = [
    // M1 SELF (4)
    { milestoneId: m1.id, scopeKey: m1Scope, reviewType: 'SELF' as const, reviewerId: leader.id, targetUserId: leader.id, score: 9.0, progressRating: 'ON_TRACK' as const, comment: 'Chốt spec đúng hạn và điều phối phân công rõ ràng cho cả nhóm.', isAnonymous: false },
    { milestoneId: m1.id, scopeKey: m1Scope, reviewType: 'SELF' as const, reviewerId: backend.id, targetUserId: backend.id, score: 9.0, progressRating: 'EXCEEDED' as const, comment: 'Dựng xong monorepo và Docker PostgreSQL sớm hơn kế hoạch 1 ngày.', isAnonymous: false },
    { milestoneId: m1.id, scopeKey: m1Scope, reviewType: 'SELF' as const, reviewerId: frontend.id, targetUserId: frontend.id, score: 8.0, progressRating: 'SLIGHTLY_BEHIND' as const, comment: 'Hoàn thiện wireframe đầy đủ nhưng trễ hạn 1 ngày do chỉnh sửa Đảo Tiến Độ.', isAnonymous: false },
    { milestoneId: m1.id, scopeKey: m1Scope, reviewType: 'SELF' as const, reviewerId: qa.id, targetUserId: qa.id, score: 8.5, progressRating: 'ON_TRACK' as const, comment: 'Thiết kế ERD và các composite index bám sát spec.', isAnonymous: false },
    // M1 LEADER_TO_MEMBER (3)
    { milestoneId: m1.id, scopeKey: m1Scope, reviewType: 'LEADER_TO_MEMBER' as const, reviewerId: leader.id, targetUserId: backend.id, score: 9.5, progressRating: 'EXCEEDED' as const, comment: 'Bảo chủ động, bàn giao sớm và tài liệu cài đặt rất dễ chạy.', isAnonymous: false },
    { milestoneId: m1.id, scopeKey: m1Scope, reviewType: 'LEADER_TO_MEMBER' as const, reviewerId: leader.id, targetUserId: frontend.id, score: 8.5, progressRating: 'ON_TRACK' as const, comment: 'Thiết kế UI đẹp, lần sau báo sớm hơn nếu cần thêm thời gian vẽ minh họa.', isAnonymous: false },
    { milestoneId: m1.id, scopeKey: m1Scope, reviewType: 'LEADER_TO_MEMBER' as const, reviewerId: leader.id, targetUserId: qa.id, score: 9.0, progressRating: 'ON_TRACK' as const, comment: 'Schema sạch, tư duy index và ràng buộc dữ liệu chắc chắn.', isAnonymous: false },
    // M1 MEMBER_TO_LEADER (3 — gồm 1 phiếu ẩn danh)
    { milestoneId: m1.id, scopeKey: m1Scope, reviewType: 'MEMBER_TO_LEADER' as const, reviewerId: backend.id, targetUserId: leader.id, score: 9.0, progressRating: 'ON_TRACK' as const, comment: 'Phân chia task rõ ràng, phản hồi câu hỏi kỹ thuật nhanh.', isAnonymous: false },
    { milestoneId: m1.id, scopeKey: m1Scope, reviewType: 'MEMBER_TO_LEADER' as const, reviewerId: frontend.id, targetUserId: leader.id, score: 8.5, progressRating: 'ON_TRACK' as const, comment: 'Điều phối tốt, mong nhóm trưởng chốt deadline sớm hơn 1 chút trước mỗi tuần.', isAnonymous: true },
    { milestoneId: m1.id, scopeKey: m1Scope, reviewType: 'MEMBER_TO_LEADER' as const, reviewerId: qa.id, targetUserId: leader.id, score: 9.0, progressRating: 'EXCEEDED' as const, comment: 'Minh bạch tiến độ và giữ nhịp họp nhóm rất hiệu quả.', isAnonymous: false },
    // M2 Partial (2 phiếu để demo chấm tiếp)
    { milestoneId: m2.id, scopeKey: m2Scope, reviewType: 'SELF' as const, reviewerId: frontend.id, targetUserId: frontend.id, score: 8.0, progressRating: 'ON_TRACK' as const, comment: 'Đã xong AppShell và đang hoàn thiện PR Kanban kéo-thả.', isAnonymous: false },
    { milestoneId: m2.id, scopeKey: m2Scope, reviewType: 'LEADER_TO_MEMBER' as const, reviewerId: leader.id, targetUserId: frontend.id, score: 8.5, progressRating: 'ON_TRACK' as const, comment: 'Tiến độ UI ổn định, chỉ cần xử lý dứt điểm task Kanban quá hạn 1 ngày.', isAnonymous: false },
  ];

  for (const r of reviewRows) {
    await client.teamReview.create({
      data: {
        projectId: project.id,
        milestoneId: r.milestoneId,
        scopeKey: r.scopeKey,
        reviewType: r.reviewType,
        reviewerId: r.reviewerId,
        targetUserId: r.targetUserId,
        score: r.score,
        progressRating: r.progressRating,
        comment: r.comment,
        isAnonymous: r.isAnonymous,
      },
    });
  }

  // 10. Activity Logs (26 sự kiện trải dài 10 ngày gần nhất)
  const logRows = [
    { actorId: leader.id, entityType: 'MILESTONE', entityId: m1.id, action: 'MILESTONE_UPDATED', summary: 'Hoàn thành Milestone M1 — Phân tích & Thiết kế hệ thống', metadata: { status: 'COMPLETED' }, daysAgo: 8 },
    { actorId: leader.id, entityType: 'RULE', entityId: rules[0].id, action: 'RULE_CREATED', summary: 'Thêm nội quy bắt buộc: Khai báo công cụ & AI sử dụng trên từng task', metadata: { severity: 'REQUIRED' }, daysAgo: 8 },
    { actorId: leader.id, entityType: 'RULE', entityId: rules[1].id, action: 'RULE_CREATED', summary: 'Thêm nội quy bắt buộc: Báo trễ hạn trước 24 giờ', metadata: { severity: 'REQUIRED' }, daysAgo: 8 },
    { actorId: backend.id, entityType: 'RULE', entityId: rules[0].id, action: 'RULE_ACKNOWLEDGED', summary: 'Trần Quốc Bảo đã xác nhận đồng ý nội quy khai báo công cụ', metadata: {}, daysAgo: 7 },
    { actorId: frontend.id, entityType: 'RULE', entityId: rules[0].id, action: 'RULE_ACKNOWLEDGED', summary: 'Lê Thu Hà đã xác nhận đồng ý nội quy khai báo công cụ', metadata: {}, daysAgo: 7 },
    { actorId: qa.id, entityType: 'RULE', entityId: rules[0].id, action: 'RULE_ACKNOWLEDGED', summary: 'Phạm Đức Huy đã xác nhận đồng ý nội quy khai báo công cụ', metadata: {}, daysAgo: 7 },
    { actorId: null, entityType: 'REVIEW', entityId: m1.id, action: 'REVIEW_SUBMITTED', summary: 'Có một đánh giá ẩn danh gửi tới Nhóm trưởng cho đợt M1', metadata: { anonymous: true }, daysAgo: 7 },
    { actorId: leader.id, entityType: 'MILESTONE', entityId: m2.id, action: 'MILESTONE_CREATED', summary: 'Kích hoạt Milestone M2 — Xây dựng tính năng cốt lõi', metadata: { status: 'ACTIVE' }, daysAgo: 7 },
    { actorId: leader.id, entityType: 'TASK', entityId: tasks[4].id, action: 'TASK_CREATED', summary: 'Tạo công việc: Xây dựng API Đăng nhập JWT & Chọn nhanh user demo', metadata: { status: 'TODO' }, daysAgo: 6 },
    { actorId: leader.id, entityType: 'TASK', entityId: tasks[4].id, action: 'TASK_ASSIGNED', summary: 'Phân công task API Đăng nhập JWT cho Trần Quốc Bảo', metadata: { toAssigneeId: backend.id }, daysAgo: 6 },
    { actorId: backend.id, entityType: 'TASK', entityId: tasks[4].id, action: 'TASK_STATUS_CHANGED', summary: 'Chuyển task API Đăng nhập JWT sang DONE', metadata: { from: 'IN_REVIEW', to: 'DONE' }, daysAgo: 5 },
    { actorId: backend.id, entityType: 'TASK', entityId: tasks[4].id, action: 'TOOL_USAGE_LOGGED', summary: 'Khai báo sử dụng Cursor / Copilot & Postman cho task API Đăng nhập JWT', metadata: { toolName: 'Cursor / Copilot' }, daysAgo: 5 },
    { actorId: frontend.id, entityType: 'TASK', entityId: tasks[5].id, action: 'TASK_STATUS_CHANGED', summary: 'Chuyển task AppShell & Sidebar sang DONE', metadata: { from: 'IN_PROGRESS', to: 'DONE' }, daysAgo: 4 },
    { actorId: frontend.id, entityType: 'TASK', entityId: tasks[5].id, action: 'TOOL_USAGE_LOGGED', summary: 'Khai báo sử dụng Cursor / Copilot cho task AppShell & Sidebar', metadata: { toolName: 'Cursor / Copilot' }, daysAgo: 4 },
    { actorId: leader.id, entityType: 'TASK', entityId: tasks[7].id, action: 'TASK_ASSIGNED', summary: 'Phân công task Activity Log tự động cho Trần Quốc Bảo', metadata: { toAssigneeId: backend.id }, daysAgo: 4 },
    { actorId: qa.id, entityType: 'TASK', entityId: tasks[6].id, action: 'TASK_STATUS_CHANGED', summary: 'Chuyển task Viết bộ test phân quyền RBAC sang DONE', metadata: { from: 'IN_REVIEW', to: 'DONE' }, daysAgo: 2 },
    { actorId: backend.id, entityType: 'TASK', entityId: tasks[7].id, action: 'TASK_STATUS_CHANGED', summary: 'Chuyển task Activity Log tự động sang IN_PROGRESS', metadata: { from: 'TODO', to: 'IN_PROGRESS' }, daysAgo: 2 },
    { actorId: frontend.id, entityType: 'TASK', entityId: tasks[8].id, action: 'TASK_STATUS_CHANGED', summary: 'Chuyển task kéo-thả Kanban 5 cột sang IN_REVIEW', metadata: { from: 'IN_PROGRESS', to: 'IN_REVIEW' }, daysAgo: 1 },
    { actorId: frontend.id, entityType: 'TASK', entityId: tasks[8].id, action: 'COMMENT_ADDED', summary: 'Lê Thu Hà bình luận trên task kéo-thả Kanban 5 cột', metadata: {}, daysAgo: 1 },
    { actorId: leader.id, entityType: 'REMINDER', entityId: tasks[8].id, action: 'REMINDER_SENT', summary: 'Nhóm trưởng gửi nhắc nhở cho Lê Thu Hà về task kéo-thả Kanban', metadata: { recipientId: frontend.id }, daysAgo: 1 },
    { actorId: backend.id, entityType: 'TASK', entityId: tasks[7].id, action: 'COMMENT_ADDED', summary: 'Trần Quốc Bảo cập nhật tiến độ trên task Activity Log tự động', metadata: {}, daysAgo: 1 },
    { actorId: leader.id, entityType: 'TASK', entityId: tasks[12].id, action: 'TASK_STATUS_CHANGED', summary: 'Chuyển task Dashboard Recharts sang IN_REVIEW', metadata: { from: 'IN_PROGRESS', to: 'IN_REVIEW' }, daysAgo: 1 },
    { actorId: leader.id, entityType: 'TASK', entityId: tasks[11].id, action: 'TASK_DUE_DATE_CHANGED', summary: 'Điều chỉnh hạn hoàn thành task API Đánh giá nhóm sang 2 ngày tới', metadata: {}, daysAgo: 1 },
    { actorId: frontend.id, entityType: 'TASK', entityId: tasks[10].id, action: 'TOOL_USAGE_LOGGED', summary: 'Khai báo sử dụng Figma phác thảo SVG 6 giai đoạn Đảo Tiến Độ', metadata: { toolName: 'Figma' }, daysAgo: 0 },
    { actorId: qa.id, entityType: 'TASK', entityId: tasks[9].id, action: 'COMMENT_ADDED', summary: 'Phạm Đức Huy bình luận tiến độ kiểm thử xuất lịch .ics', metadata: {}, daysAgo: 0 },
    { actorId: leader.id, entityType: 'REMINDER', entityId: tasks[7].id, action: 'REMINDER_SENT', summary: 'Nhóm trưởng gửi nhắc nhở cho Trần Quốc Bảo về task Activity Log quá hạn', metadata: { recipientId: backend.id }, daysAgo: 0 },
  ];

  for (const log of logRows) {
    await client.activityLog.create({
      data: {
        projectId: project.id,
        actorId: log.actorId,
        entityType: log.entityType,
        entityId: log.entityId,
        action: log.action,
        summary: log.summary,
        metadata: log.metadata,
        createdAt: daysFromNow(-log.daysAgo, 11),
      },
    });
  }

  // 11. Sample Progress Report (1 báo cáo mẫu sẵn sàng mở xem ngay)
  const sampleReportJson = {
    overview: {
      summary: 'Dự án Website Quản lý Đồ án Nhóm - Nhóm 04 đã hoàn thành 7/16 công việc (43.8%), Milestone M1 đạt 100%, Milestone M2 đang triển khai và Đảo Tiến Độ ở Giai đoạn 2 (Dựng khung & xây tường).',
      completionRate: 43.8,
      islandStage: 2,
    },
    recentUpdates: [
      'Trần Quốc Bảo hoàn thành API Đăng nhập JWT & demo-login (đúng hạn).',
      'Lê Thu Hà hoàn thiện AppShell/Sidebar và đã đẩy PR kéo-thả Kanban sang Code Review.',
      'Phạm Đức Huy hoàn thành bộ test phân quyền RBAC và đang kiểm thử xuất lịch .ics.',
    ],
    overdueAndUpcoming: {
      overdue: [
        { title: tasks[7].title, assignee: backend.name, daysOverdue: 2 },
        { title: tasks[8].title, assignee: frontend.name, daysOverdue: 1 },
        { title: tasks[9].title, assignee: qa.name, daysOverdue: 1 },
      ],
      upcoming: [
        { title: tasks[10].title, assignee: frontend.name, daysRemaining: 1 },
        { title: tasks[11].title, assignee: leader.name, daysRemaining: 2 },
      ],
    },
    toolTransparency: [
      { memberName: backend.name, toolName: 'Cursor / Copilot', category: 'AI', taskTitle: tasks[4].title, purpose: 'Sinh khung middleware JWT và Zod schema validation' },
      { memberName: frontend.name, toolName: 'Figma', category: 'DESIGN', taskTitle: tasks[10].title, purpose: 'Phác thảo vector 6 giai đoạn xây nhà trên đảo' },
      { memberName: qa.name, toolName: 'ChatGPT', category: 'AI', taskTitle: tasks[1].title, purpose: 'Đề xuất composite index tối ưu truy vấn task quá hạn' },
    ],
    rulesAndNextSteps: {
      ruleNotes: [
        'Tỷ lệ xác nhận 2 nội quy bắt buộc đạt 4/4 (100%).',
        'Lưu ý: Task "Viết bộ test phân quyền RBAC Leader vs Member" đã Done nhưng chưa khai báo Nhật ký công cụ theo nội quy nhóm.',
      ],
      reviewSummary: null,
      nextActions: [
        'Hoàn tất 3 công việc quá hạn thuộc Milestone M2 trong 24–48 giờ tới.',
        'Bổ sung Nhật ký công cụ cho task test RBAC để đảm bảo minh bạch 100%.',
        'Phân công người phụ trách cho task diễn tập demo ở Milestone M3.',
      ],
    },
  };

  const sampleMarkdown = [
    '# Báo cáo Tiến độ Dự án — Website Quản lý Đồ án Nhóm - Nhóm 04',
    '',
    '## 1. Tổng quan tiến độ',
    sampleReportJson.overview.summary,
    '',
    '## 2. Các cập nhật nổi bật gần đây',
    ...sampleReportJson.recentUpdates.map((u) => `- ${u}`),
    '',
    '## 3. Công việc quá hạn & sắp đến hạn',
    '### Quá hạn',
    ...sampleReportJson.overdueAndUpcoming.overdue.map(
      (t) => `- **${t.title}** — Phụ trách: ${t.assignee} *(trễ ${t.daysOverdue} ngày)*`
    ),
    '### Sắp đến hạn',
    ...sampleReportJson.overdueAndUpcoming.upcoming.map(
      (t) => `- **${t.title}** — Phụ trách: ${t.assignee} *(còn ${t.daysRemaining} ngày)*`
    ),
    '',
    '## 4. Minh bạch công cụ & Cách thực hiện',
    ...sampleReportJson.toolTransparency.map(
      (t) => `- **${t.memberName}** dùng **${t.toolName}** (${t.category}) cho *${t.taskTitle}*: ${t.purpose}`
    ),
    '',
    '## 5. Tuân thủ nội quy & Gợi ý hành động tiếp theo',
    ...sampleReportJson.rulesAndNextSteps.ruleNotes.map((n) => `- ${n}`),
    '',
    '### Hành động ưu tiên',
    ...sampleReportJson.rulesAndNextSteps.nextActions.map((a, idx) => `${idx + 1}. ${a}`),
  ].join('\n');

  await client.progressReport.create({
    data: {
      projectId: project.id,
      createdById: leader.id,
      scopeType: 'DATE_RANGE',
      dateFrom: daysFromNow(-7),
      dateTo: daysFromNow(0),
      includeReviews: false,
      source: 'FALLBACK',
      contentJson: sampleReportJson,
      contentMarkdown: sampleMarkdown,
      createdAt: daysFromNow(-1, 20),
    },
  });

  return {
    projectId: project.id,
    usersCount: 4,
    milestonesCount: 3,
    tasksCount: tasks.length,
  };
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const prisma = new PrismaClient();
  seedDatabase(prisma)
    .then((summary) => {
      console.log('[seed] Completed successfully:', summary);
    })
    .catch((err) => {
      console.error('[seed] Failed:', err);
      process.exitCode = 1;
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
