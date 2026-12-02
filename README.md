# Hệ thống Quản lý Đồ án Nhóm (GPMS)

Ứng dụng web quản lý đồ án nhóm dành cho sinh viên (React + Express + PostgreSQL + Google Gemini AI), được thiết kế theo đặc tả tại [docs/spec.md](docs/spec.md) và kế hoạch triển khai tại [docs/plan.md](docs/plan.md).

## Hệ thống đang chạy (Live)
- **Web App (Vercel):** https://group-project-management-system.vercel.app
- **Backend API Health (Render + PostgreSQL):** https://gpms-api-bfrx.onrender.com/api/health

## Tính năng nổi bật (MVP)
- **Loại đồ án & Mẫu quy trình (Project Presets):** Hỗ trợ 4 chế độ (*Phần mềm, Nghiên cứu khoa học, Thuyết trình/Tiểu luận, Cơ bản tự chỉnh*) — tự động gợi ý nhãn 5 cột Kanban, công cụ thường dùng, nội quy nhóm và ngữ cảnh AI mà không làm mất dữ liệu task hiện có.
- **Bảng công việc (Kanban 5 cột kéo-thả & Backlog):** Phân công thành viên, Milestone có thanh tiến độ tự động, hạn hoàn thành (`due_date`), bình luận và **Nhật ký công cụ & mục đích sử dụng** trên từng task.
- **Nội quy nhóm (Team Rules):** Nhóm trưởng quản lý, ghim nội quy lên đầu bảng, áp dụng nhanh nội quy mẫu; thành viên xác nhận *"Đã đọc & Đồng ý"*.
- **Lịch Deadline nhóm & Nhắc nhở phân vai:** Lưới lịch tháng Đỏ/Vàng/Xanh, danh sách sắp tới, **xuất file `.ics`**, Chuông nhắc nhở trong ứng dụng (cảnh báo tự động + lời nhắc thủ công từ Nhóm trưởng).
- **Đảo Tiến Độ (Project Progress Island):** Minh họa bằng SVG đa lớp + CSS Animation với 6 giai đoạn xây nhà từ đất trống đến hoàn thiện theo % task `DONE`, thời tiết cảnh báo quá hạn, avatar thành viên và thanh **Xem trước Demo `0% → 100%`**.
- **Tự đánh giá & Chấm điểm nhóm 3 chiều:** Tự đánh giá, Nhóm trưởng chấm Thành viên kèm số liệu thật & **Điểm tham khảo tự động**, Thành viên nhận xét Nhóm trưởng (hỗ trợ **Gửi ẩn danh** bảo vệ cả API lẫn Activity Log), xuất Markdown/PDF.
- **Dashboard & Báo cáo tiến độ AI (Server-side + Fallback):** Biểu đồ đóng góp Recharts, thống kê công cụ, Activity Log tự động và endpoint `POST /api/projects/:id/ai-report` gọi Gemini API ở tầng server (có **Fallback Mode** theo rule để demo an toàn ngay cả khi không có API key).

---

## Yêu cầu môi trường
- **Node.js** `>= 18` (đã xác minh trên Node 26)
- **Docker Desktop** (khuyến nghị, chạy PostgreSQL 16 qua `docker-compose.yml`) hoặc **PostgreSQL 15+** cài sẵn.

---

## Cài đặt & Chạy nhanh

### 1. Cài đặt dependencies
```bash
npm install
npm --prefix server install
npm --prefix client install
```

### 2. Cấu hình biến môi trường
Tạo file `server/.env` từ `server/.env.example`:
```env
DATABASE_URL="postgresql://gpms_user:gpms_pass@localhost:5432/gpms_db?schema=public"
PORT=4000
JWT_SECRET="dev-local-jwt-secret-change-me"
AI_API_KEY=""
AI_MODEL="gemini-2.5-flash"
```
- Để dùng **Google Gemini API thật**, điền khóa vào `AI_API_KEY` trong `server/.env`.
- Để kiểm thử **Fallback Mode**, để trống `AI_API_KEY` — hệ thống sẽ tự động tổng hợp báo cáo đủ 5 phần bám sát dữ liệu PostgreSQL thật.
- **Bảo mật:** `AI_API_KEY` chỉ nằm ở `server/.env` (đã đưa vào `.gitignore`), tuyệt đối không cấu hình ở `client/`.

*(Tùy chọn)* Tạo `client/.env` từ `client/.env.example` nếu muốn đổi `VITE_API_BASE_URL` (mặc định Vite đã proxy `/api` sang `http://localhost:4000`).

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

## Tài khoản Demo mặc định (Mật khẩu: `demo1234`)
Trên màn hình Đăng nhập có sẵn khu vực **Chọn nhanh tài khoản Demo (1-click)** và thanh chuyển nhanh user trên Header:

| Họ tên | Email | Vai trò | Chuyên môn |
| :--- | :--- | :--- | :--- |
| **Nguyễn Minh Anh** | `anh.nm@student.edu.vn` | `LEADER` (Nhóm trưởng) | Full-stack |
| **Trần Quốc Bảo** | `bao.tq@student.edu.vn` | `MEMBER` (Thành viên) | Backend Developer |
| **Lê Thu Hà** | `ha.lt@student.edu.vn` | `MEMBER` (Thành viên) | Frontend Developer |
| **Phạm Đức Huy** | `huy.pd@student.edu.vn` | `MEMBER` (Thành viên) | QA & Database |

---

## Các lệnh hữu ích
| Lệnh | Mô tả |
| :--- | :--- |
| `npm run dev` | Chạy đồng thời Express server (`:4000`) và Vite client (`:5173`) |
| `npm run db:up` | Khởi động container PostgreSQL 16 (`gpms_postgres`) |
| `npm run db:migrate` | Áp dụng SQL migration (`server/prisma/migrations/0001_init/migration.sql`) |
| `npm run db:seed` | Nạp lại dữ liệu mẫu demo (idempotent, ngày tháng tự sinh động quanh ngày hiện tại) |
| `npm test` | Chạy toàn bộ bộ test tích hợp backend (Vitest + Supertest) |
| `npm run build` | Biên dịch production cho cả `server/` và `client/` |

---

## Triển khai lên Production (Render + Vercel)

Dự án đã tích hợp sẵn **Helmet**, **Rate Limiting**, **CORS theo danh sách domain**, **Đăng ký tài khoản thật (`POST /api/auth/register`)**, cờ **`ENABLE_DEMO_MODE`** và sẵn sàng deploy miễn phí từ repo GitHub của bạn:

### Bước 1 — Deploy Backend + PostgreSQL lên Render (1-click Blueprint)
1. Truy cập [Render Dashboard](https://dashboard.render.com/) → **New +** → **Blueprint**.
2. Chọn repo GitHub `ando1905/Group-project-management-system` — Render sẽ tự đọc file [render.yaml](render.yaml) để tạo:
   - Database PostgreSQL `gpms-db` (gói Free)
   - Web Service `gpms-api` tự động chạy `npx prisma migrate deploy` khi khởi động
3. Khi Render hỏi 2 biến môi trường còn thiếu:
   - `AI_API_KEY`: dán Google Gemini API Key của bạn *(hoặc để trống để dùng Fallback Mode)*.
   - `CORS_ORIGIN`: tạm điền `http://localhost:5173` rồi cập nhật lại URL Vercel ở Bước 3.
4. Sau khi deploy xong, kiểm tra `https://<ten-app>.onrender.com/api/health` trả về `{"status":"ok","database":"connected"}`.
   - *(Tùy chọn nạp dữ liệu mẫu lên Render)*: mở tab **Shell** của service `gpms-api` và chạy `npm run db:seed`, sau đó nếu muốn bật nút chọn nhanh user demo thì đặt `ENABLE_DEMO_MODE=true`. Nếu để mặc định `ENABLE_DEMO_MODE=false` trên DB trống, **người đầu tiên đăng ký tài khoản** sẽ tự động trở thành **Nhóm trưởng (`LEADER`)**.

### Bước 2 — Deploy Frontend lên Vercel
1. Truy cập [Vercel](https://vercel.com/new) → Import repo `ando1905/Group-project-management-system`.
2. Cấu hình **Root Directory** = `client` (Vercel tự nhận Vite và đọc [client/vercel.json](client/vercel.json) để hỗ trợ React Router).
3. Thêm Environment Variable:
   - `VITE_API_BASE_URL` = `https://<ten-app>.onrender.com` *(không có dấu `/` ở cuối)*.
4. Bấm **Deploy** để nhận URL công khai `https://<ten-frontend>.vercel.app`.

### Bước 3 — Khóa CORS trên Render
Quay lại Render → `gpms-api` → **Environment** → cập nhật `CORS_ORIGIN` thành `https://<ten-frontend>.vercel.app` → **Save Changes**. Hệ thống đã sẵn sàng hoạt động thực tế!
