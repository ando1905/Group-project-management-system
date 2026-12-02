# Đặc tả MVP — Hệ thống Quản lý Đồ án Nhóm

## 1. Tổng quan & Mục tiêu
- **Sản phẩm:** Ứng dụng web quản lý đồ án nhóm cho một nhóm sinh viên (4–5 thành viên), hỗ trợ linh hoạt nhiều loại đồ án (*Phần mềm, Nghiên cứu khoa học, Thuyết trình/Tiểu luận, hoặc Cơ bản tự chỉnh*) với nhóm mẫu mặc định là đồ án Phần mềm.
- **Mục tiêu MVP:**
  1. **Thiết lập theo loại đồ án (Project Preset):** Tự động gợi ý nhãn cột Kanban, bộ công cụ thường dùng, nội quy nhóm mẫu và ngữ cảnh báo cáo AI theo loại đồ án — hoặc cho phép tự tùy chỉnh.
  2. **Bảng công việc (Backlog / Kanban):** Quản lý task, phân công thành viên, Milestone, hạn hoàn thành (`due_date`) và bình luận (`comments`).
  3. **Minh bạch công cụ & Nội quy nhóm:** Thành viên khai báo công cụ đã dùng & mục đích sử dụng ngay trên từng task; Nhóm trưởng quản lý nội quy nhóm và theo dõi cam kết tuân thủ.
  4. **Lịch Deadline nhóm & Nhắc nhở phân vai:** Xem lịch deadline toàn nhóm/cá nhân, tải lịch `.ics`, nhận cảnh báo quá hạn/sắp hạn tự động và lời nhắc thủ công từ Nhóm trưởng ngay trong ứng dụng.
  5. **Đóng góp, Activity Log, Đánh giá nội bộ & Đảo Tiến Độ:** Thống kê đóng góp cá nhân, sử dụng công cụ, chấm điểm/nhận xét 2 chiều gắn với số liệu thực tế và trực quan hóa tiến trình dự án qua **Đảo Tiến Độ** (ngôi nhà xây dần từ đất trống đến lúc hoàn thiện).
  6. **Báo cáo tiến độ AI (Server-side):** Tự động tổng hợp tiến độ, cập nhật gần đây, công việc quá hạn, minh bạch công cụ, đối chiếu nội quy (và tùy chọn tóm tắt đánh giá nội bộ); xuất được Markdown/PDF và có fallback an toàn khi demo.

---

## 2. Công nghệ sử dụng (Tech Stack)
| Tầng | Công nghệ | Ghi chú |
| :--- | :--- | :--- |
| **Frontend** | React + Vite + TypeScript + Tailwind CSS | Kéo-thả Kanban (`@dnd-kit`), biểu đồ (`recharts`), Đảo Tiến Độ dựng bằng **SVG đa lớp + CSS Animation** |
| **Backend** | Node.js + Express + TypeScript | REST API, validation (Zod), RBAC middleware, sinh file lịch `.ics` chuẩn iCalendar |
| **Database** | PostgreSQL + Prisma ORM | Schema quan hệ rõ ràng, script `seed` dữ liệu mẫu tự động |
| **AI Service** | Google Gemini API (`@google/genai`) | Chỉ gọi ở tầng server, không lộ API key ra client; có rule-based fallback |

---

## 3. Vai trò người dùng, Phân quyền & Xác thực

### 3.1. Xác thực (Hybrid Auth cho MVP Demo)
- **Đăng nhập chuẩn:** Email + mật khẩu (`bcrypt` hash) → trả về JWT để xác thực các API request.
- **Đăng nhập nhanh để demo:** Màn hình Login hiển thị danh sách tài khoản mẫu (1 Nhóm trưởng, 3 Thành viên) cho phép bấm chọn đăng nhập tức thì.

### 3.2. Phân quyền (RBAC nhẹ)
| Chức năng | Nhóm trưởng (`LEADER`) | Thành viên (`MEMBER`) |
| :--- | :---: | :---: |
| Xem Backlog, Kanban, Milestone, Lịch Deadline, Dashboard, Đảo Tiến Độ, Nội quy, Activity Log | Có | Có |
| Cấu hình Loại dự án (Preset), tự chỉnh nhãn cột/công cụ & ngưỡng nhắc deadline | Có | Không |
| Tạo / Sửa / Xóa / Ghim Nội quy nhóm (Team Rules) | Có | Không |
| Bấm *"Đã đọc & Đồng ý"* xác nhận Nội quy nhóm | Có | Có |
| Tạo / Sửa / Xóa Milestone *(đồng thời định hình lộ trình Đảo Tiến Độ)* | Có | Không |
| Tạo công việc (Task) mới | Có | Có |
| Phân công / Sửa / Xóa **mọi** công việc | Có | Không |
| Tự nhận task chưa giao; sửa & đổi trạng thái task của mình | Có | Có |
| Khai báo Nhật ký công cụ & mục đích dùng trên task được giao / tự tạo | Có *(mọi task)* | Có *(task của mình)* |
| Bình luận trên mọi công việc | Có | Có |
| Xem cảnh báo deadline cá nhân, đánh dấu đã đọc lời nhắc & tải lịch `.ics` | Có | Có |
| Xem cảnh báo deadline tổng quan nhóm & bấm **"Gửi nhắc nhở"** trên task | Có | Không |
| Tự đánh giá điểm & tiến độ bản thân | Có | Có |
| Chấm điểm, đánh giá tiến độ & nhận xét từng Thành viên; xem & xuất Bảng Đánh giá toàn nhóm | Có | Không *(chỉ xem/xuất phần của mình)* |
| Chấm điểm & nhận xét Nhóm trưởng *(có tùy chọn Gửi ẩn danh)* | Không *(chỉ xem góp ý nhận được)* | Có |
| Tạo Báo cáo tiến độ AI | Có | Không *(chỉ xem & xuất)* |
| Xem lịch sử báo cáo, Copy Markdown / Tải `.md` / In PDF | Có | Có |

---

## 4. Phạm vi chức năng MVP (In Scope)

### 4.1. Loại dự án & Cấu hình mẫu quy trình (Project Type / Preset)
Giữ kiến trúc **Single-project MVP** với màn hình **Cài đặt dự án & Loại đồ án** (chỉ Nhóm trưởng chỉnh sửa, bao gồm cả **ngưỡng cảnh báo sắp đến hạn `reminder_lead_days`** mặc định `3` ngày). Hệ thống luôn giữ nguyên 5 mã trạng thái chuẩn trong DB (`BACKLOG`, `TODO`, `IN_PROGRESS`, `IN_REVIEW`, `DONE`) nên **chuyển mẫu không làm mất hay lỗi dữ liệu task hiện có**, đồng thời cập nhật bộ gợi ý tương ứng:

| Loại dự án (`project_type`) | Nhãn 5 cột Kanban gợi ý | Bộ công cụ gợi ý (`recommended_tools`) | Nội quy mẫu gợi ý (chọn thêm nhanh) | Ngữ cảnh Báo cáo AI |
| :--- | :--- | :--- | :--- | :--- |
| **Phần mềm (`SOFTWARE`)** *(mặc định seed)* | `Backlog` / `To Do` / `In Progress` / `Code Review` / `Done` | ChatGPT, Gemini, Cursor/Copilot, GitHub, VS Code, Figma, Postman | Khai báo AI/tool khi làm task; Báo trễ trước 24h; Review PR trước khi Done | Tập trung tiến độ tính năng, bug, code review & milestone kỹ thuật |
| **Nghiên cứu khoa học (`RESEARCH`)** | `Ý tưởng` / `Đọc tài liệu` / `Thực nghiệm` / `Viết & Phản biện` / `Hoàn thành` | NotebookLM, Gemini, Zotero, Google Scholar, SPSS/Python, LaTeX | Trích dẫn đầy đủ nguồn; Minh bạch công cụ AI hỗ trợ đọc/viết; Chốt số liệu trước khi viết | Tập trung tiến độ tổng quan tài liệu, thực nghiệm, số liệu & phản biện |
| **Thuyết trình / Tiểu luận (`PRESENTATION`)** | `Dàn ý` / `Tìm nội dung` / `Thiết kế Slide` / `Tập duyệt` / `Hoàn thiện` | Canva, PowerPoint, Google Slides, Gemini, Notion, Grammarly | Thống nhất template slide; Ghi rõ nguồn hình/số liệu; Tập duyệt trước deadline 1 ngày | Tập trung tiến độ dàn ý, nội dung, slide & chuẩn bị thuyết trình |
| **Cơ bản / Tự chỉnh (`CUSTOM`)** | Mặc định `Backlog` / `To Do` / `In Progress` / `Review` / `Done` *(tự đổi tên 5 cột)* | Nhóm trưởng tự thêm/xóa danh sách công cụ gợi ý | Nhóm trưởng tự soạn nội quy theo nhu cầu | Nhóm trưởng tự nhập mô tả ngữ cảnh ngắn cho AI |

### 4.2. Bảng công việc (Backlog & Kanban) & Nhật ký công cụ (Tool Usage)
- **5 trạng thái chuẩn:** `BACKLOG` → `TODO` → `IN_PROGRESS` → `IN_REVIEW` → `DONE` *(hiển thị theo nhãn của Preset/Custom hiện hành)*.
- **Thông tin Task:** Tiêu đề, mô tả (hỗ trợ dán link URL tài liệu/PR), trạng thái, độ ưu tiên (`LOW | MEDIUM | HIGH`), Milestone, người phụ trách (`assignee`), hạn hoàn thành (`due_date`), thời điểm hoàn thành thực tế (`completed_at` tự gán khi sang `DONE`, xóa khi chuyển khỏi `DONE`).
- **Backlog & Kanban:** Backlog hỗ trợ tìm kiếm và lọc theo Milestone, trạng thái, thành viên, độ ưu tiên, quá hạn (`overdue`); Kanban hỗ trợ kéo-thả 5 cột (kèm dropdown đổi trạng thái trong chi tiết task).
- **Nhật ký công cụ trên Task (`Tool Usage Logs`):**
  - Nằm ngay trong giao diện chi tiết Task; **1 task có thể ghi nhiều công cụ**.
  - Mỗi bản ghi gồm: **Tên công cụ** (chọn từ gợi ý theo loại dự án hoặc tự nhập), **Nhóm công cụ** (`AI | DEV | DESIGN | RESEARCH | OTHER`), **Mục đích sử dụng** (bắt buộc, vd: *"Sinh boilerplate CRUD API"*, *"Thiết kế wireframe màn Kanban"*), và **Ghi chú kết quả / Link minh chứng** (tùy chọn).

### 4.3. Quản lý Milestone, Bình luận & Nội quy nhóm (Team Rules)
- **Milestone:** Tên, mô tả, ngày bắt đầu, hạn hoàn thành (`due_date`), trạng thái (`PLANNED | ACTIVE | COMPLETED`), thanh tiến độ tự động theo tỷ lệ `task DONE / tổng task`.
- **Comments:** Danh sách bình luận theo thời gian trên từng task (hỗ trợ dán link URL ngoài).
- **Nội quy nhóm (`Team Rules`):**
  - Tab riêng **"Nội quy nhóm"**, kèm thanh tóm tắt ghim các quy tắc quan trọng (`is_pinned = true`) ngay đầu bảng công việc.
  - Mỗi rule gồm: Tiêu đề, mô tả chi tiết, danh mục (`DEADLINE | REVIEW | AI_TOOL | COMMUNICATION | GENERAL`), mức độ (`REQUIRED | RECOMMENDED`), trạng thái bật/tắt (`is_active`), ghim (`is_pinned`).
  - Nhóm trưởng có thể thêm mới thủ công hoặc bấm **"Áp dụng gợi ý theo loại đồ án"** để thêm nhanh các rule mẫu (không ghi đè rule hiện có).
  - **Cam kết tuân thủ:** Mỗi thành viên bấm **"Đã đọc & Đồng ý"** trên từng rule; hiển thị tỷ lệ xác nhận trực quan (vd: `4/4 thành viên đã đồng ý`).

### 4.4. Lịch Deadline nhóm & Hệ thống Nhắc nhở (Deadline Calendar & In-App Reminders)
- **Trang/Tab "Lịch Deadline":**
  - **2 chế độ xem chuyển nhanh:**
    1. **Lưới lịch tháng:** Hiển thị đồng thời hạn **Milestone** và hạn **Task** theo mã màu trạng thái (**Đỏ:** quá hạn, **Vàng:** sắp đến hạn trong `reminder_lead_days`, **Xanh:** đúng tiến độ / đã hoàn thành).
    2. **Danh sách sắp tới (Agenda):** Gom nhóm theo *Quá hạn / Hôm nay / Trong `N` ngày tới / Tuần này*.
  - Bộ lọc **"Của tôi"** hoặc **"Toàn nhóm"** (và theo Milestone); bấm vào bất kỳ mục nào mở thẳng chi tiết Task/Milestone tương ứng.
  - Nút **"Xuất lịch `.ics`"** để tải nhanh lịch deadline nhóm về Google Calendar / Apple Calendar mà không cần OAuth hay dịch vụ ngoài.
- **Trung tâm Nhắc nhở trong ứng dụng (Biểu tượng Chuông trên Header + Badge):**
  - Hoạt động thuần qua REST API (tự làm mới khi mở app / chuyển trang), gồm 2 phần rõ ràng:
    1. **Cảnh báo Deadline tự động** *(dùng chung ngưỡng `reminder_lead_days` mặc định 3 ngày với Đảo Tiến Độ & Báo cáo AI)*:
       - **Thành viên (`MEMBER`):** Thấy các task của mình đang *Quá hạn / Hôm nay / Sắp đến hạn* và mốc Milestone sắp tới.
       - **Nhóm trưởng (`LEADER`):** Thấy cảnh báo cá nhân + **tổng quan cảnh báo nhóm** (task quá hạn theo từng thành viên, task sắp hạn nhưng chưa giao `unassigned`, Milestone sắp đến hạn).
    2. **Lời nhắc thủ công từ Nhóm trưởng (`Manual Reminders`):**
       - Nhóm trưởng bấm nút **"Gửi nhắc nhở"** ngay trên Task (nhập lời nhắn ngắn hoặc chọn câu nhắc nhanh) để nhắc trực tiếp thành viên phụ trách.
       - Lưu vào DB, hiện badge chưa đọc trên Chuông của thành viên nhận, hỗ trợ bấm **"Đã đọc"** và tự động ghi Activity Log (`REMINDER_SENT`).

### 4.5. Tự đánh giá & Chấm điểm nội bộ nhóm (Team Reviews & Self-Assessment)
- **Tab riêng "Đánh giá nhóm"** hỗ trợ chọn đợt đánh giá theo **từng Milestone** hoặc **"Tổng kết đồ án"**, gồm **3 luồng đánh giá** (thang điểm `0 – 10` bước `0.5`, mức tiến độ `EXCEEDED | ON_TRACK | SLIGHTLY_BEHIND | AT_RISK` và nhận xét văn bản):
  1. **Tự đánh giá bản thân (`SELF`):** Mọi thành viên (kể cả Nhóm trưởng) tự chấm điểm, đánh giá mức tiến độ cá nhân, ghi nhận kết quả nổi bật/khó khăn.
  2. **Nhóm trưởng chấm Thành viên (`LEADER_TO_MEMBER`):** Nhóm trưởng xem từng thành viên kèm **số liệu đóng góp thực tế** trong đợt đó (`task DONE / được giao`, `% đúng hạn`, `task quá hạn`, `số hoạt động`) và cột **"Điểm tham khảo tự động"** để chấm công tâm, kèm nhận xét cụ thể.
     - *Công thức Điểm tham khảo tự động (chỉ mang tính gợi ý, hiển thị rõ trên UI):* `(Tỷ lệ hoàn thành × 60% + Tỷ lệ hoàn thành đúng hạn × 40%) × 10` *(làm tròn 1 chữ số thập phân; hiển thị `N/A` nếu chưa được giao task nào trong đợt)*.
  3. **Thành viên nhận xét Nhóm trưởng (`MEMBER_TO_LEADER`):** Mỗi thành viên chấm điểm điều phối (thang `10`), đánh giá tiến độ điều hành và viết góp ý cho Nhóm trưởng, có tùy chọn tick **"Gửi ẩn danh"** (`is_anonymous`).
- **Quyền xem & Bảo vệ ẩn danh:**
  - **Thành viên (`MEMBER`):** Xem/sửa Tự đánh giá của mình, xem điểm & nhận xét Nhóm trưởng chấm cho mình, và xem/sửa góp ý mình đã gửi cho Nhóm trưởng (không xem điểm của thành viên khác).
  - **Nhóm trưởng (`LEADER`):** Xem bảng tổng hợp đối chiếu cả nhóm (*Số liệu thật ↔ Điểm tham khảo ↔ Tự đánh giá ↔ Nhóm trưởng chấm*) và xem điểm trung bình + danh sách góp ý từ Thành viên. Với phiếu `is_anonymous = true`, API **ẩn hoàn toàn** `reviewer_id`/tên người gửi (trả về *"Thành viên ẩn danh"*), đồng thời Activity Log cũng **không lưu danh tính người gửi**.
- **Xuất Bảng Đánh giá:** Nút **"Copy Markdown"** / **"Tải `.md`"** / **"In PDF"** xuất bảng tổng hợp đánh giá (Leader xuất toàn nhóm, Member xuất phiếu cá nhân) phục vụ nộp đồ án.

### 4.6. Theo dõi đóng góp thành viên, Thống kê công cụ & Activity Log
- **Activity Log (tự động ghi ở server):** Lưu các sự kiện cốt lõi gồm `TASK_CREATED`, `TASK_UPDATED`, `TASK_ASSIGNED`, `TASK_STATUS_CHANGED`, `TASK_DELETED`, `COMMENT_ADDED`, `TOOL_USAGE_LOGGED`, `MILESTONE_CREATED`, `MILESTONE_UPDATED`, `RULE_CREATED`, `RULE_UPDATED`, `RULE_ACKNOWLEDGED`, `REMINDER_SENT`, `REVIEW_SUBMITTED` *(ẩn `actor_id` nếu là đánh giá ẩn danh)*, `PROJECT_PRESET_UPDATED` (kèm mô tả ngắn và `metadata` JSON).
- **Chỉ số "Đóng góp thành viên"** *(lọc theo Milestone hoặc khoảng thời gian)*:
  - `assigned_tasks`, `completed_tasks`, `completion_rate` (`completed_tasks / assigned_tasks × 100%`).
  - `on_time_completed` (`completed_at <= due_date` hoặc không có `due_date`), `late_completed` (`completed_at > due_date`), `overdue_open` (chưa `DONE` và `due_date < now()`).
  - `activity_count` (tổng số lượt cập nhật task + bình luận + ghi nhận công cụ) và `tool_usage_count` (số lượt khai báo công cụ).
- **Dashboard tổng hợp** *(lọc theo Milestone hoặc 7 / 14 / 30 ngày / Toàn dự án)*:
  - Thẻ tổng quan dự án (tổng task, % hoàn thành, task quá hạn, tỷ lệ xác nhận nội quy, tiến độ Milestone hiện tại) + **thẻ mini-preview Đảo Tiến Độ** (bấm vào mở thẳng trang đầy đủ).
  - Biểu đồ cột đóng góp theo thành viên (Đúng hạn / Trễ hạn / Đang làm / Quá hạn) & bảng chi tiết thành viên.
  - **Khu vực Thống kê sử dụng công cụ:** Top công cụ dùng nhiều nhất (phân nhóm AI / Dev / Design / Research) và bảng tra cứu rõ ràng *"Thành viên nào dùng công cụ gì, cho task nào, với mục đích gì"*.
  - Luồng Activity Log gần nhất.

### 4.7. Đảo Tiến Độ — Ngôi nhà xây dựng theo tiến trình dự án (Project Progress Island)
- **Không gian hiển thị & Đồ họa:**
  - Có **trang/tab riêng "Đảo Tiến Độ"** trên thanh điều hướng (kèm thẻ mini-preview ngay trên Dashboard).
  - Dựng bằng **SVG đa lớp kết hợp CSS Animation** (sóng biển, mây trôi, các tầng/bộ phận ngôi nhà mọc lên mượt mà — nhẹ, sắc nét trên mọi màn hình, không cần 3D nặng hay ảnh ngoài).
- **6 giai đoạn phát triển Ngôi nhà** *(tính tự động từ `Task DONE / Tổng Task` thực tế của dự án)*:
  | Giai đoạn | Mức tiến độ | Trạng thái hiển thị trên Đảo |
  | :---: | :---: | :--- |
  | **Stage 0** | `0%` | Đảo đất trống, cọc mốc & bảng bản vẽ *(lúc Nhóm trưởng mới vạch tiến trình)* |
  | **Stage 1** | `1% – 24%` | Đổ nền móng & tập kết vật liệu xây dựng |
  | **Stage 2** | `25% – 49%` | Dựng khung nhà, cột trụ & xây tường |
  | **Stage 3** | `50% – 74%` | Lợp mái, lắp khung cửa sổ & cửa chính |
  | **Stage 4** | `75% – 99%` | Sơn hoàn thiện, trồng cây xanh & lắp đèn vườn |
  | **Stage 5** | `100%` | Ngôi nhà hoàn thiện rực rỡ, đèn sáng ấm & cắm cờ hoàn thành đồ án |
- **Tích hợp trực tiếp với dữ liệu & tính năng hiện có:**
  - **Lộ trình Milestone của Nhóm trưởng:** Các Milestone hiển thị thành các chặng/cột mốc dọc theo hòn đảo (tên, % hoàn thành, trạng thái). Bấm vào từng chặng hoặc bộ phận trên đảo để mở nhanh panel xem danh sách Milestone & Task liên quan (và nhảy thẳng sang chi tiết task).
  - **Đóng góp thành viên:** Hiển thị avatar các thành viên đang cùng làm việc trên đảo (kèm huy hiệu/số task `DONE` của từng người).
  - **Thời tiết sức khỏe dự án:** Dùng chung dữ liệu deadline với Lịch Deadline & Nhắc nhở — trời nắng đẹp khi đúng tiến độ; xuất hiện mây cảnh báo nhẹ + badge số task quá hạn khi `overdue_open > 0`.
  - **Đồng bộ Loại dự án (`Project Preset`):** Giữ hình tượng trung tâm là **Ngôi nhà trên đảo**, đồng thời thay đổi nhẹ chi tiết trang trí phụ theo Preset (vd: ăng-ten/biểu tượng code cho `SOFTWARE`, kính thiên văn/sách cho `RESEARCH`, bảng trình chiếu cho `PRESENTATION`, nhà vườn cơ bản cho `CUSTOM`).
  - **Chế độ Xem trước Demo (`Preview 0% → 100%`):** Công tắc + thanh trượt preview thuần phía client (không thay đổi DB thật) để trình diễn trọn vòng đời từ đất trống → trạng thái thật → nhà hoàn thiện khi demo.

### 4.8. Báo cáo tiến độ AI (Server-side + Fallback)
- **Phạm vi sinh báo cáo:** Lọc theo **Khoảng thời gian** (mặc định 7 ngày; tùy chọn 14/30 ngày) hoặc theo **1 Milestone cụ thể**, kèm tùy chọn bật/tắt **"Kèm tóm tắt đánh giá nội bộ"** (`includeReviews`).
- **Dữ liệu đầu vào từ PostgreSQL:** Ngữ cảnh loại dự án (`project_type`, `ai_context_note`), chỉ số tiến độ (kèm giai đoạn Đảo Tiến Độ hiện tại), Activity Log trong kỳ, danh sách task quá hạn & sắp đến hạn (theo `reminder_lead_days`, mặc định 3 ngày) kèm assignee, bảng đóng góp thành viên, **danh sách Nhật ký công cụ (`task_tool_usages`)**, **danh sách Nội quy đang hiệu lực (`project_rules`) cùng tỷ lệ xác nhận**, và *(nếu bật `includeReviews`)* **tóm tắt đánh giá nội bộ đã ẩn danh**. Prompt ép AI bám sát hoàn toàn dữ liệu DB thật.
- **Cấu trúc đầu ra cố định (5 phần):**
  1. **Tổng quan tiến độ:** Tỷ lệ hoàn thành, tiến độ Milestone và đánh giá nhanh theo ngữ cảnh loại dự án.
  2. **Các cập nhật nổi bật gần đây:** Tóm tắt các thay đổi chính từ Activity Log.
  3. **Công việc quá hạn & sắp đến hạn:** Liệt kê rõ tên task, người phụ trách, hạn chót và số ngày trễ/còn lại.
  4. **Minh bạch công cụ & Cách thực hiện:** Tổng hợp rõ ràng các công cụ (AI & chuyên môn) nhóm đã sử dụng, gắn với từng thành viên, task và mục đích sử dụng cụ thể.
  5. **Tuân thủ nội quy, nhận xét đóng góp & Gợi ý hành động tiếp theo:** Đối chiếu nhẹ với Nội quy nhóm (task trễ hạn, xác nhận rule, task `DONE` chưa khai báo công cụ), tổng hợp nhanh đánh giá nội bộ *(nếu được chọn)*, và 3–5 hành động ưu tiên tiếp theo.
- **Lưu trữ, Xuất & Fallback an toàn:**
  - Lưu lịch sử báo cáo vào DB (JSON + Markdown + nhãn nguồn `AI` hay `FALLBACK`).
  - UI hỗ trợ xem lịch sử, **Copy Markdown**, **Tải file `.md`** và **In / Xuất PDF** (`@media print`).
  - **Rule-based Fallback:** Nếu Gemini API lỗi/timeout/hết quota lúc demo, server tự động tổng hợp đủ 5 phần từ dữ liệu DB thật và gắn nhãn `Fallback Mode`.

---

## 5. Cố tình loại bỏ khỏi MVP (Out of Scope)
Để giữ phạm vi gọn và đảm bảo demo ổn định 100% không phụ thuộc dịch vụ ngoài, bản MVP **không** bao gồm:
- Quản lý nhiều dự án / nhiều nhóm / đa tổ chức (multi-project, multi-tenant) và luồng tạo nhóm / mời qua email.
- Vai trò Giảng viên chấm điểm hoặc quản lý nhiều lớp học *(bảng đánh giá nội bộ hỗ trợ xuất Markdown/PDF để nộp riêng)*.
- Đánh giá chéo toàn ma trận Thành viên ↔ Thành viên phức tạp (MVP tập trung 3 chiều rõ ràng: Tự đánh giá, Nhóm trưởng chấm Thành viên, Thành viên nhận xét Nhóm trưởng).
- Đồ họa 3D nặng (Three.js/WebGL) hoặc cơ chế game hóa phức tạp (cửa hàng vật phẩm, điểm kinh nghiệm, bảng xếp hạng liên nhóm).
- Ràng buộc cứng (workflow blocker) tự động chặn kéo trạng thái task theo rule phức tạp.
- Đồng bộ thời gian thực qua WebSocket / SSE (dùng REST fetch/refresh chuẩn).
- Gửi thông báo qua Email (SMTP) hoặc Push Notification (nhắc nhở hoạt động hoàn toàn trong ứng dụng + hỗ trợ tải file lịch `.ics`).
- Upload & lưu trữ file nhị phân/ảnh đính kèm (chỉ dán link URL ngoài trong mô tả, comment hoặc ghi chú kết quả công cụ).
- Chat nhóm nội bộ và đồng bộ OAuth trực tiếp với bên thứ ba (GitHub, GitLab, Jira, Slack, Discord, Google Calendar API).

---

## 6. Thiết kế dữ liệu & API tóm tắt

### 6.1. Các bảng chính (PostgreSQL / Prisma)
*(Đảo Tiến Độ và cảnh báo deadline tự động được tổng hợp trực tiếp từ `projects`, `milestones`, `tasks`, `users` nên không tạo dữ liệu trùng lặp.)*
1. `projects`: `id`, `name`, `description`, `project_type` (`SOFTWARE | RESEARCH | PRESENTATION | CUSTOM`), `kanban_labels` (JSONB), `recommended_tools` (JSONB), `ai_context_note`, `reminder_lead_days` *(int, mặc định `3`)*, `created_at`, `updated_at` *(MVP dùng 1 bản ghi dự án mẫu)*.
2. `users`: `id`, `name`, `email`, `password_hash`, `role` (`LEADER | MEMBER`), `avatar_color`, `created_at`.
3. `milestones`: `id`, `project_id`, `title`, `description`, `start_date`, `due_date`, `status` (`PLANNED | ACTIVE | COMPLETED`), `created_at`.
4. `tasks`: `id`, `project_id`, `milestone_id`, `title`, `description`, `status`, `priority`, `assignee_id`, `created_by`, `due_date`, `completed_at`, `position`, `created_at`, `updated_at`.
5. `task_tool_usages`: `id`, `task_id`, `user_id`, `tool_name`, `category` (`AI | DEV | DESIGN | RESEARCH | OTHER`), `purpose`, `result_note`, `created_at`.
6. `comments`: `id`, `task_id`, `author_id`, `content`, `created_at`.
7. `project_rules`: `id`, `project_id`, `title`, `description`, `category` (`DEADLINE | REVIEW | AI_TOOL | COMMUNICATION | GENERAL`), `severity` (`REQUIRED | RECOMMENDED`), `is_pinned`, `is_active`, `created_by`, `created_at`, `updated_at`.
8. `rule_acknowledgements`: `id`, `rule_id`, `user_id`, `acknowledged_at` *(unique `[rule_id, user_id]`)*.
9. `reminders`: `id`, `project_id`, `task_id`, `sender_id`, `recipient_id`, `message`, `is_read`, `read_at`, `created_at` *(lưu lời nhắc thủ công từ Nhóm trưởng)*.
10. `team_reviews`: `id`, `project_id`, `milestone_id` *(nullable)*, `scope_key` *(`'OVERALL'` hoặc `'MILESTONE:<id>'`)*, `review_type` (`SELF | LEADER_TO_MEMBER | MEMBER_TO_LEADER`), `reviewer_id`, `target_user_id`, `score` *(Decimal `0.0–10.0`)*, `progress_rating` (`EXCEEDED | ON_TRACK | SLIGHTLY_BEHIND | AT_RISK`), `comment`, `is_anonymous`, `created_at`, `updated_at` *(unique `[project_id, scope_key, review_type, reviewer_id, target_user_id]`)*.
11. `activity_logs`: `id`, `project_id`, `actor_id` *(nullable cho hành động ẩn danh)*, `entity_type`, `entity_id`, `action`, `summary`, `metadata` (JSONB), `created_at`.
12. `progress_reports`: `id`, `project_id`, `created_by`, `scope_type` (`DATE_RANGE | MILESTONE`), `milestone_id`, `date_from`, `date_to`, `include_reviews` *(boolean)*, `source` (`AI | FALLBACK`), `content_json` (JSONB), `content_markdown`, `created_at`.

### 6.2. Các nhóm REST API chính
- **Auth & Users:** `POST /api/auth/login`, `POST /api/auth/demo-login`, `GET /api/auth/me`, `GET /api/users`.
- **Project & Presets:** `GET /api/project`, `GET /api/project/presets`, `PATCH /api/project` *(Leader đổi Preset, tùy chỉnh `CUSTOM` hoặc đổi `reminder_lead_days`)*.
- **Team Rules:** `GET /api/rules`, `POST /api/rules`, `POST /api/rules/apply-preset`, `PATCH /api/rules/:id`, `DELETE /api/rules/:id`, `POST /api/rules/:id/acknowledge`.
- **Milestones:** `GET /api/milestones`, `POST /api/milestones`, `PATCH /api/milestones/:id`, `DELETE /api/milestones/:id`.
- **Tasks, Comments & Tool Usage:** `GET/POST /api/tasks`, `GET/PATCH/DELETE /api/tasks/:id`, `PATCH /api/tasks/:id/status`, `GET/POST /api/tasks/:id/comments`, `GET/POST /api/tasks/:id/tools`, `DELETE /api/tasks/:id/tools/:toolUsageId`.
- **Calendar & Reminders:** `GET /api/calendar`, `GET /api/calendar/export.ics`, `GET /api/reminders`, `POST /api/reminders`, `PATCH /api/reminders/:id/read`.
- **Team Reviews:** `GET /api/reviews`, `PUT /api/reviews`, `GET /api/reviews/export`.
- **Analytics, Island & Logs:** `GET /api/analytics/contributions`, `GET /api/analytics/tools`, `GET /api/analytics/island`, `GET /api/activities`.
- **AI Reports:** `GET /api/reports`, `GET /api/reports/:id`, `POST /api/reports/generate`.

---

## 7. Dữ liệu mẫu & Kịch bản Demo bàn giao

### 7.1. Dữ liệu Seed mặc định
Script `seed` sinh ngày tháng **tương đối theo ngày hiện tại (`now()`)** để demo bất cứ lúc nào cũng luôn có dữ liệu sát thực tế:
- **1 Nhóm mẫu (4 thành viên, loại dự án mặc định `SOFTWARE`, ngưỡng nhắc `3` ngày):** 1 Nhóm trưởng (Nguyễn Minh Anh) + 3 Thành viên (Trần Quốc Bảo — Backend, Lê Thu Hà — Frontend, Phạm Đức Huy — QA/Database).
- **3 Milestones:**
  - *M1 — Phân tích & Thiết kế hệ thống* (`COMPLETED`, 100% Done).
  - *M2 — Xây dựng tính năng cốt lõi* (`ACTIVE`, gồm task hoàn thành đúng hạn, hoàn thành trễ, đang làm, chờ review, **3 task quá hạn** và **2–3 task sắp đến hạn trong 1–2 ngày tới**).
  - *M3 — Kiểm thử, AI Report & Bàn giao* (`PLANNED`, nằm ở Backlog / To Do).
- **16–18 Tasks** trải đều 5 cột Kanban (tỷ lệ hoàn thành ban đầu khoảng **45%–55%** — tức Đảo Tiến Độ đang ở **Stage 2/3** dựng khung tường/lợp mái kèm mây cảnh báo nhẹ vì 3 task quá hạn).
- **4 Nội quy nhóm mẫu** (2 rule ghim trên đầu bảng, gồm rule *"Khai báo rõ công cụ & AI sử dụng trên từng task"* và *"Báo trễ hạn trước 24 giờ"*), kèm dữ liệu xác nhận thực tế (vd: 4/4 và 3/4).
- **12+ Nhật ký công cụ (`task_tool_usages`)** thực tế trên các task (cố tình để 1 task `DONE` chưa khai báo công cụ để AI đối chiếu rule khi demo).
- **2 Lời nhắc mẫu từ Nhóm trưởng (`reminders`)** (1 đã đọc, 1 chưa đọc gửi tới 1 Thành viên mẫu).
- **Dữ liệu Đánh giá mẫu (`team_reviews`):** Đầy đủ 3 chiều cho đợt **Milestone M1** (4 phiếu tự đánh giá, 3 phiếu Nhóm trưởng chấm thành viên, 3 phiếu thành viên nhận xét Nhóm trưởng — gồm **1 phiếu ẩn danh**) và 1 phần dữ liệu cho **Milestone M2** để trình diễn chấm trực tiếp.
- **25+ Activity Logs**, **10+ Comments** trong 7–14 ngày gần nhất và **1 Báo cáo tiến độ mẫu** đã lưu sẵn.

### 7.2. Kịch bản Demo đề xuất (7–8 phút)
1. **Đăng nhập nhanh & Đảo Tiến Độ:** Chọn *Nhóm trưởng* → mở **Đảo Tiến Độ** xem ngôi nhà ở tiến độ thật (~50%, có avatar nhóm & mây cảnh báo 3 task quá hạn) → bật **Xem trước 0% → 100%** minh họa trọn vòng đời từ đất trống đến hoàn thiện, bấm chặng Milestone M2 xem nhanh task.
2. **Lịch Deadline & Nhắc nhở Nhóm trưởng:** Mở **Lịch Deadline** (lưới lịch tháng Đỏ/Vàng/Xanh + danh sách sắp tới, thử tải `.ics`) → mở Chuông tổng quan nhóm và bấm **"Gửi nhắc nhở"** trên 1 task quá hạn cho thành viên phụ trách.
3. **Nội quy nhóm & Loại dự án (Preset):** Xem dải Nội quy ghim và tab **Nội quy nhóm** (thêm 1 rule mới); vào **Cài đặt dự án** thử đổi Preset (*Nghiên cứu khoa học / Cơ bản tự chỉnh*) để thấy nhãn cột Kanban và chi tiết trên đảo đổi theo mà không mất task, rồi giữ lại *Phần mềm*.
4. **Kanban, Comment & Khai báo công cụ:** Kéo 1–2 task sang `DONE`, mở chi tiết task thêm comment và ghi **Nhật ký công cụ** (công cụ + mục đích dùng) → quay lại **Đảo Tiến Độ** thấy % và ngôi nhà tự tăng trực tiếp theo dữ liệu thật.
5. **Đánh giá nhóm (Góc nhìn Nhóm trưởng & Thành viên):**
   - Ở vai *Nhóm trưởng*: Mở tab **Đánh giá nhóm** (đợt M2) → xem số liệu thật & **Điểm tham khảo tự động** cạnh từng thành viên → chấm điểm, chọn mức tiến độ & viết nhận xét; xem các góp ý nhận được từ thành viên (thấy rõ phiếu *"Thành viên ẩn danh"*).
   - Chuyển sang *Thành viên*: Bấm **Chuông** thấy lời nhắc mới từ Nhóm trưởng & đánh dấu *"Đã đọc"*, xác nhận Nội quy mới → vào tab **Đánh giá nhóm** tự đánh giá bản thân, xem điểm Nhóm trưởng vừa chấm cho mình và gửi nhận xét cho Nhóm trưởng ở chế độ **"Gửi ẩn danh"**.
6. **Dashboard Đóng góp & Thống kê công cụ:** Lọc theo Milestone M2 → xem biểu đồ đóng góp, bảng công cụ đã dùng theo thành viên/task và Activity Log (xác nhận log đánh giá ẩn danh không lộ tên người gửi).
7. **Tạo & Xuất Báo cáo tiến độ AI:** Quay lại *Nhóm trưởng* → bấm tạo báo cáo 7 ngày gần nhất (tick *"Kèm tóm tắt đánh giá nội bộ"*) → AI trả về đủ 5 phần sát dữ liệu DB thật → Copy Markdown hoặc In PDF (kèm nút xuất riêng **Bảng Đánh giá nhóm**).

---

## 8. Tiêu chí nghiệm thu MVP (Acceptance Criteria)
- [ ] Đăng nhập được bằng JWT và nút chọn nhanh tài khoản demo; phân quyền Leader/Member được kiểm tra chặt ở cả UI lẫn Backend API.
- [ ] Leader có thể chuyển đổi giữa 4 loại dự án (`SOFTWARE`, `RESEARCH`, `PRESENTATION`, `CUSTOM`), tùy chỉnh chế độ `CUSTOM` và chỉnh ngưỡng nhắc deadline mà không làm mất dữ liệu task hiện có.
- [ ] Tạo, sửa, phân công, lọc Backlog và kéo-thả Kanban 5 cột hoạt động ổn định; hỗ trợ Milestone, bình luận và khai báo nhiều **Nhật ký công cụ & mục đích dùng** trên từng task.
- [ ] Leader quản lý được **Nội quy nhóm** (kèm ghim & áp dụng gợi ý theo loại đồ án); Thành viên xác nhận *"Đã đọc & Đồng ý"* và hiển thị đúng tỷ lệ cam kết.
- [ ] Trang **Lịch Deadline** hiển thị chính xác Lưới lịch tháng & Danh sách sắp tới (lọc Của tôi / Toàn nhóm, xuất được `.ics`); Chuông nhắc nhở phân biệt rõ cảnh báo cho Thành viên vs Nhóm trưởng và hỗ trợ Leader gửi lời nhắc thủ công (có trạng thái đã đọc & Activity Log).
- [ ] Tab **Đánh giá nhóm** hỗ trợ đủ 3 chiều (Tự đánh giá, Leader chấm Member kèm số liệu thật & Điểm tham khảo tự động, Member nhận xét Leader kèm tùy chọn ẩn danh), bảo toàn ẩn danh ở cả API lẫn Activity Log, và xuất được Bảng Đánh giá (Markdown/PDF).
- [ ] Trang **Đảo Tiến Độ** (và thẻ mini-preview trên Dashboard) dựng bằng SVG đa lớp + CSS Animation phản ánh chính xác 6 giai đoạn xây nhà theo % task `DONE`, hiển thị chặng Milestone bấm xem được task, avatar thành viên, thời tiết cảnh báo quá hạn, đồng bộ nhẹ theo Preset và có thanh Xem trước 0%–100%.
- [ ] Mọi thao tác chính đều sinh Activity Log và phản ánh ngay trên Dashboard (biểu đồ đóng góp + bảng thống kê công cụ theo bộ lọc Milestone / thời gian).
- [ ] Báo cáo tiến độ AI ở tầng server trả về đủ 5 phần bám sát dữ liệu DB thật (gồm công việc quá hạn/sắp hạn, minh bạch công cụ, đối chiếu nội quy và tùy chọn tóm tắt đánh giá nội bộ), lưu lịch sử, xuất được Markdown/PDF và tự chuyển sang Fallback mượt mà khi AI API lỗi.
- [ ] Chạy 1 lệnh seed duy nhất là có ngay đầy đủ dữ liệu mẫu sẵn sàng demo.
