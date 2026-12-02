# Hệ thống Quản lý Đồ án Nhóm (GPMS)

Ứng dụng web quản lý đồ án nhóm dành cho sinh viên (**React + Express + PostgreSQL + Google Gemini AI**), hỗ trợ quản lý nhiều dự án, mời thành viên bằng link dự án, theo dõi đóng góp, Đảo Tiến Độ và Báo cáo tiến độ AI ở tầng server.

- Đặc tả ban đầu: [docs/spec.md](docs/spec.md)
- Kế hoạch triển khai: [docs/plan.md](docs/plan.md)

## Hệ thống đang chạy (Live)
- **Web App (Vercel):** https://group-project-management-system.vercel.app
- **Backend API Health (Render + PostgreSQL):** https://gpms-api-bfrx.onrender.com/api/health

---

## Tính năng nổi bật
- **Không gian Đa dự án & Link mời tham gia (`/projects`, `/join/:code`):**
  - Sau khi đăng ký/đăng nhập, xem danh sách tất cả dự án đang tham gia, bấm **+ Tạo dự án mới** (tự làm Nhóm trưởng kèm link mời riêng) hoặc dán **Link/Mã mời dự án** để tham gia làm Thành viên.
  - Quản lý thành viên theo từng dự án: đổi vai trò (`LEADER ↔ MEMBER`), xóa thành viên, tạo lại link mời, rời dự án (chặn nếu là Nhóm trưởng duy nhất) và xóa dự án.
  - Cô lập dữ liệu chặt theo từng dự án (chống IDOR trên toàn bộ route `:id` và AI report).
- **Loại đồ án & Mẫu quy trình (Project Presets):** 4 chế độ (*Phần mềm, Nghiên cứu khoa học, Thuyết trình/Tiểu luận, Cơ bản tự chỉnh*) — tự động gợi ý nhãn 5 cột Kanban, công cụ thường dùng, nội quy nhóm và ngữ cảnh AI mà không làm mất dữ liệu task hiện có.
- **Bảng công việc (Kanban 5 cột kéo-thả & Backlog):** Hỗ trợ cả chuột & cảm ứng (`TouchSensor`), tạo/sửa/xóa Milestone có thanh tiến độ tự động, sửa tiêu đề/mô tả task, tự nhận diện link URL click mở tab mới, bình luận và **Nhật ký công cụ & mục đích sử dụng** trên từng task.
- **Nội quy nhóm (Team Rules):** Nhóm trưởng quản lý, ghim nội quy lên đầu bảng, áp dụng nhanh nội quy mẫu; thành viên xác nhận *"Đã đọc & Đồng ý"*.
- **Lịch Deadline nhóm & Nhắc nhở phân vai:** Lưới lịch tháng Đỏ/Vàng/Xanh, danh sách sắp tới, **xuất file `.ics`**, Chuông nhắc nhở trong ứng dụng (cảnh báo tự động + lời nhắc thủ công từ Nhóm trưởng).
- **Đảo Tiến Độ (Project Progress Island):** Minh họa bằng SVG đa lớp + CSS Animation với 6 giai đoạn xây nhà từ đất trống đến hoàn thiện theo % task `DONE`, thời tiết cảnh báo quá hạn, avatar thành viên và thanh **Xem trước Demo `0% → 100%`**.
- **Tự đánh giá & Chấm điểm nhóm 3 chiều:** Tự đánh giá, Nhóm trưởng chấm Thành viên kèm số liệu thật & **Điểm tham khảo tự động**, Thành viên nhận xét Nhóm trưởng (hỗ trợ **Gửi ẩn danh** bảo vệ cả API lẫn Activity Log), xuất Markdown/PDF.
- **Dashboard, Tự làm mới & Báo cáo tiến độ AI (Server-side + Fallback):**
  - Biểu đồ đóng góp Recharts, thống kê công cụ, Activity Log tự động, tự làm mới dữ liệu khi quay lại tab (`visibilitychange`) + nút **Làm mới** thủ công.
  - Endpoint `POST /api/projects/:id/ai-report` gọi Gemini API ở tầng server bằng `AI_API_KEY` (có **Fallback Mode** theo rule để luôn ổn định khi không có key hoặc hết quota).
- **Hồ sơ cá nhân (`/profile`):** Đổi họ tên, vai trò chuyên môn, chọn bảng màu Avatar và đổi mật khẩu tài khoản.

---

## Yêu cầu môi trường (Chạy Local)
- **Node.js** `>= 18` (đã xác minh trên Node 26)
- **Docker Desktop** (khuyến nghị, chạy PostgreSQL 16 qua `docker-compose.yml`) hoặc **PostgreSQL 15+** cài sẵn.

---

## Cài đặt & Chạy nhanh ở Local

### 1. Cài đặt dependencies
```bash
npm install
npm --prefix server install
npm --prefix client install
```

### 2. Cấu hình biến môi trường
Tạo file `server/.env` từ [server/.env.example](server/.env.example):
```env
NODE_ENV="development"
DATABASE_URL="postgresql://gpms_user:gpms_pass@localhost:5432/gpms_db?schema=public"
PORT=4000
JWT_SECRET="dev-local-jwt-secret-change-me"
CORS_ORIGIN="http://localhost:5173,http://localhost:5174"
ENABLE_DEMO_MODE="true"
AI_API_KEY=""
AI_MODEL="gemini-2.5-flash"
```
- Để dùng **Google Gemini API thật**, lấy khóa `AIza...` tại Google AI Studio và điền vào `AI_API_KEY` trong `server/.env`.
- Để dùng **Fallback Mode**, để trống `AI_API_KEY`.
- **Bảo mật:** `AI_API_KEY` chỉ nằm ở `server/.env` (đã đưa vào `.gitignore`), tuyệt đối không cấu hình ở `client/`.

### 3. Khởi động PostgreSQL, chạy Migration & Seed dữ liệu mẫu
```bash
npm run db:up
npm run db:migrate
npm run db:seed
```

### 4. Chạy ứng dụng (Backend + Frontend cùng lúc)
```bash
npm run dev
```
- **Frontend:** http://localhost:5173
- **Backend API:** http://localhost:4000/api/health

*(Trên Windows PowerShell nếu hệ thống chặn script `npm.ps1`, thay `npm` bằng `npm.cmd`, ví dụ: `npm.cmd run dev`.)*

---

## Tài khoản Demo mặc định (Local khi `ENABLE_DEMO_MODE="true"`, mật khẩu: `demo1234`)
| Họ tên | Email | Vai trò | Chuyên môn |
| :--- | :--- | :--- | :--- |
| **Nguyễn Minh Anh** | `anh.nm@student.edu.vn` | `LEADER` (Nhóm trưởng) | Full-stack |
| **Trần Quốc Bảo** | `bao.tq@student.edu.vn` | `MEMBER` (Thành viên) | Backend Developer |
| **Lê Thu Hà** | `ha.lt@student.edu.vn` | `MEMBER` (Thành viên) | Frontend Developer |
| **Phạm Đức Huy** | `huy.pd@student.edu.vn` | `MEMBER` (Thành viên) | QA & Database |

*(Mã mời mẫu của dự án seed: `NHOM04IT`.)*

---

## Các lệnh hữu ích
| Lệnh | Mô tả |
| :--- | :--- |
| `npm run dev` | Chạy đồng thời Express server (`:4000`) và Vite client (`:5173`) |
| `npm run db:up` | Khởi động container PostgreSQL 16 (`gpms_postgres`) |
| `npm run db:migrate` | Áp dụng toàn bộ SQL migrations (`0001_init`, `0002_multi_project_invite`) |
| `npm run db:seed` | Nạp lại dữ liệu mẫu demo (idempotent, ngày tháng tự sinh động quanh ngày hiện tại) |
| `npm test` | Chạy toàn bộ 8 bộ test tích hợp backend (25 tests — Vitest + Supertest) |
| `npm run build` | Biên dịch production cho cả `server/` và `client/` |

---

## Triển khai lên Production (Render + Vercel)

Dự án đã tích hợp sẵn **Helmet**, **Rate Limiting** (chung + riêng cho Auth & AI Report), **CORS theo domain**, **chống IDOR Multi-Project**, cờ **`ENABLE_DEMO_MODE`** và sẵn sàng deploy tự động từ GitHub:

1. **Render (Backend + PostgreSQL):** Import repo qua Blueprint [render.yaml](render.yaml) → tự tạo `gpms-db` & `gpms-api` (tự chạy `npx prisma migrate deploy` khi khởi động). Điền `AI_API_KEY` (khóa `AIza...` từ Google AI Studio hoặc để trống dùng Fallback Mode) và `CORS_ORIGIN`.
2. **Vercel (Frontend):** Import repo với **Root Directory = `client`** (đã có [client/vercel.json](client/vercel.json) cho React Router) và thêm `VITE_API_BASE_URL=https://<ten-app>.onrender.com`.
3. **Nối CORS:** Đặt `CORS_ORIGIN=https://<ten-frontend>.vercel.app` trong mục **Environment** của `gpms-api` trên Render → **Save Changes**.
