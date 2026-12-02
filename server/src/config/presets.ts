export type ProjectTypeKey = 'SOFTWARE' | 'RESEARCH' | 'PRESENTATION' | 'CUSTOM';
export type TaskStatusKey = 'BACKLOG' | 'TODO' | 'IN_PROGRESS' | 'IN_REVIEW' | 'DONE';
export type ToolCategoryKey = 'AI' | 'DEV' | 'DESIGN' | 'RESEARCH' | 'OTHER';
export type RuleCategoryKey = 'DEADLINE' | 'REVIEW' | 'AI_TOOL' | 'COMMUNICATION' | 'GENERAL';
export type RuleSeverityKey = 'REQUIRED' | 'RECOMMENDED';

export interface RecommendedTool {
  name: string;
  category: ToolCategoryKey;
}

export interface StarterRule {
  title: string;
  description: string;
  category: RuleCategoryKey;
  severity: RuleSeverityKey;
  isPinned: boolean;
}

export interface ProjectPresetDefinition {
  type: ProjectTypeKey;
  label: string;
  description: string;
  kanbanLabels: Record<TaskStatusKey, string>;
  recommendedTools: RecommendedTool[];
  starterRules: StarterRule[];
  aiContextNote: string;
}

export const PROJECT_PRESETS: Record<ProjectTypeKey, ProjectPresetDefinition> = {
  SOFTWARE: {
    type: 'SOFTWARE',
    label: 'Đồ án Phần mềm',
    description: 'Phù hợp cho nhóm phát triển web/app, quản lý tính năng, code review và kiểm thử.',
    kanbanLabels: {
      BACKLOG: 'Backlog',
      TODO: 'To Do',
      IN_PROGRESS: 'In Progress',
      IN_REVIEW: 'Code Review',
      DONE: 'Done',
    },
    recommendedTools: [
      { name: 'ChatGPT', category: 'AI' },
      { name: 'Gemini', category: 'AI' },
      { name: 'Cursor / Copilot', category: 'AI' },
      { name: 'GitHub', category: 'DEV' },
      { name: 'VS Code', category: 'DEV' },
      { name: 'Postman', category: 'DEV' },
      { name: 'Figma', category: 'DESIGN' },
    ],
    starterRules: [
      {
        title: 'Khai báo công cụ & AI sử dụng trên từng task',
        description: 'Mỗi task hoàn thành cần ghi rõ công cụ (đặc biệt là công cụ AI) và mục đích sử dụng trong mục Nhật ký công cụ.',
        category: 'AI_TOOL',
        severity: 'REQUIRED',
        isPinned: true,
      },
      {
        title: 'Báo trễ hạn trước 24 giờ',
        description: 'Nếu có nguy cơ không kịp deadline, thành viên phải comment trực tiếp trên task trước ít nhất 24h để nhóm hỗ trợ.',
        category: 'DEADLINE',
        severity: 'REQUIRED',
        isPinned: true,
      },
      {
        title: 'Review chéo trước khi kéo sang Done',
        description: 'Task code hoặc thiết kế cần qua cột Code Review và có ít nhất 1 comment xác nhận trước khi hoàn thành.',
        category: 'REVIEW',
        severity: 'RECOMMENDED',
        isPinned: false,
      },
    ],
    aiContextNote: 'Dự án phát triển phần mềm sinh viên; ưu tiên đánh giá tiến độ tính năng, bug, code review và milestone kỹ thuật.',
  },
  RESEARCH: {
    type: 'RESEARCH',
    label: 'Nghiên cứu khoa học',
    description: 'Phù hợp cho nhóm đọc tài liệu, thực nghiệm, xử lý số liệu và viết bài báo/báo cáo nghiên cứu.',
    kanbanLabels: {
      BACKLOG: 'Ý tưởng',
      TODO: 'Đọc tài liệu',
      IN_PROGRESS: 'Thực nghiệm',
      IN_REVIEW: 'Viết & Phản biện',
      DONE: 'Hoàn thành',
    },
    recommendedTools: [
      { name: 'NotebookLM', category: 'AI' },
      { name: 'Gemini', category: 'AI' },
      { name: 'Zotero', category: 'RESEARCH' },
      { name: 'Google Scholar', category: 'RESEARCH' },
      { name: 'Python / SPSS', category: 'RESEARCH' },
      { name: 'Overleaf / LaTeX', category: 'OTHER' },
    ],
    starterRules: [
      {
        title: 'Trích dẫn đầy đủ nguồn tài liệu',
        description: 'Mọi số liệu và trích dẫn đưa vào báo cáo phải đính kèm đường dẫn bài báo hoặc mục Zotero rõ ràng.',
        category: 'REVIEW',
        severity: 'REQUIRED',
        isPinned: true,
      },
      {
        title: 'Minh bạch công cụ AI hỗ trợ đọc/viết',
        description: 'Ghi nhận đầy đủ các công cụ AI dùng để tóm tắt tài liệu hoặc hỗ trợ diễn đạt trong Nhật ký công cụ.',
        category: 'AI_TOOL',
        severity: 'REQUIRED',
        isPinned: true,
      },
    ],
    aiContextNote: 'Dự án nghiên cứu khoa học; ưu tiên theo dõi tiến độ tổng quan tài liệu, thực nghiệm, phân tích số liệu và phản biện nội bộ.',
  },
  PRESENTATION: {
    type: 'PRESENTATION',
    label: 'Thuyết trình / Tiểu luận nhóm',
    description: 'Phù hợp cho bài tập lớn môn học, thiết kế slide, biên soạn nội dung và tập duyệt thuyết trình.',
    kanbanLabels: {
      BACKLOG: 'Dàn ý',
      TODO: 'Tìm nội dung',
      IN_PROGRESS: 'Thiết kế Slide',
      IN_REVIEW: 'Tập duyệt',
      DONE: 'Hoàn thiện',
    },
    recommendedTools: [
      { name: 'Canva', category: 'DESIGN' },
      { name: 'PowerPoint / Google Slides', category: 'DESIGN' },
      { name: 'Gemini', category: 'AI' },
      { name: 'Notion', category: 'OTHER' },
      { name: 'Grammarly', category: 'AI' },
    ],
    starterRules: [
      {
        title: 'Thống nhất mẫu slide chung của nhóm',
        description: 'Toàn bộ slide sử dụng chung bộ font, bảng màu và bố cục mà nhóm đã chốt ở Milestone 1.',
        category: 'GENERAL',
        severity: 'REQUIRED',
        isPinned: true,
      },
      {
        title: 'Tập duyệt trước hạn thuyết trình 1 ngày',
        description: 'Cả nhóm chạy thử kịch bản và canh thời lượng trước ngày thuyết trình ít nhất 24 giờ.',
        category: 'DEADLINE',
        severity: 'REQUIRED',
        isPinned: true,
      },
    ],
    aiContextNote: 'Dự án thuyết trình/tiểu luận nhóm; ưu tiên theo dõi tiến độ chốt dàn ý, nội dung, thiết kế slide và lịch tập duyệt.',
  },
  CUSTOM: {
    type: 'CUSTOM',
    label: 'Cơ bản / Tự tùy chỉnh',
    description: 'Bắt đầu với cấu trúc cơ bản và cho phép Nhóm trưởng tự đặt tên cột Kanban, công cụ gợi ý và nội quy.',
    kanbanLabels: {
      BACKLOG: 'Backlog',
      TODO: 'To Do',
      IN_PROGRESS: 'In Progress',
      IN_REVIEW: 'Review',
      DONE: 'Done',
    },
    recommendedTools: [
      { name: 'Google Docs', category: 'OTHER' },
      { name: 'Canva', category: 'DESIGN' },
      { name: 'Gemini', category: 'AI' },
    ],
    starterRules: [
      {
        title: 'Cập nhật trạng thái công việc đúng hạn',
        description: 'Thành viên chủ động cập nhật tiến độ task mỗi khi có thay đổi để cả nhóm nắm tình hình.',
        category: 'COMMUNICATION',
        severity: 'RECOMMENDED',
        isPinned: true,
      },
    ],
    aiContextNote: 'Dự án nhóm tự tùy chỉnh; đánh giá tiến độ tổng quan, công việc quá hạn và sự phối hợp giữa các thành viên.',
  },
};
