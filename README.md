# A5-K68 Website

Website của tập thể 10A5 / 11A5 Trần Phú – K68. Dự án là một website tĩnh kết hợp Firebase và Cloudflare Worker để quản lý lớp, thông báo, sơ đồ chỗ ngồi, hồ sơ thành viên và thư viện số.

## Tính năng chính

- Trang chủ giới thiệu tập thể, kỷ niệm và chuyển đổi theo khối/lớp
- Sơ đồ chỗ ngồi và thông tin học sinh
- Xem ngày sinh và lịch hẹn liên quan
- Hệ thống đăng nhập, tài khoản và phân quyền
- Dashboard dành cho quản trị viên
- Thông báo đẩy bằng Firebase Cloud Messaging
- Thư viện số hỗ trợ PDF, podcast/audio, video và tài liệu khác
- Tìm kiếm, lọc, đánh giá, mã QR và đếm lượt xem tài liệu
- Upload tài liệu thông qua Cloudflare Worker
- Giao diện đa ngôn ngữ và hỗ trợ theme sáng/tối
- Cấu hình PWA để cài đặt và sử dụng như ứng dụng

## Công nghệ

- HTML5, CSS3 và JavaScript thuần
- Firebase Authentication
- Cloud Firestore
- Firebase Cloud Messaging
- Cloudflare Workers
- Cloudflare Pages/Pages hosting
- Backblaze B2/Cloudflare R2 hoặc hạ tầng lưu trữ tương ứng cho file thư viện
- PWA Manifest và Service Worker

## Cấu trúc thư mục

```text
5926-SL-TW/
├── index.html                 # Trang chủ
├── manifest.json              # Cấu hình PWA
├── firebase.json              # Cấu hình Firebase
├── firebase-messaging-sw.js   # Service Worker nhận thông báo Firebase
├── README.md                  # Tài liệu tổng quan dự án
├── assets/
│   └── images/                # Logo, ảnh kỷ niệm và tài nguyên hình ảnh
├── data/
│   └── nhap.json              # Dữ liệu tĩnh/phục vụ phát triển
├── features/                  # Các màn hình và chức năng
│   ├── admin/                 # Quản trị hệ thống
│   ├── auth/                  # Đăng nhập và xác thực lớp
│   ├── dashboard/             # Dashboard thành viên/quản trị
│   ├── digital-library/       # Thư viện số
│   ├── home/                  # Mã nguồn riêng của trang chủ
│   ├── notifications/         # Giao diện và xử lý thông báo
│   ├── profile/               # Trang hồ sơ người dùng
│   └── seatmap/               # Sơ đồ chỗ ngồi và lịch hẹn
├── shared/                    # Mã nguồn dùng chung
│   ├── scripts/               # Firebase, presence và theme chung
│   └── styles/                # Theme và stylesheet dùng chung
└── workers/
    ├── digital-library/       # Worker API của thư viện số
    └── notification-worker.js # Worker/API liên quan đến thông báo
```

## Các trang chính

| Chức năng | Đường dẫn |
|---|---|
| Trang chủ | `index.html` |
| Sơ đồ lớp | `features/seatmap/seatingchart.html` |
| Quản lý/đăng nhập lớp | `features/auth/class-login.html` |
| Dashboard | `features/dashboard/dashboard.html` |
| Thông báo | `features/notifications/notifications.html` |
| Hồ sơ | `features/profile/profile.html` |
| Quản trị | `features/admin/admin.html` |
| Thư viện số | `features/digital-library/digital-library.html` |

## Thư viện số

Thư viện số nằm trong `features/digital-library/` với cấu trúc phân loại:

```text
digital-library/
├── digital-library.html
├── README.md
├── pages/          # Trang phát audio và video
├── scripts/        # Logic thư viện, Firebase và lượt xem
├── styles/         # CSS của trang chính và trình phát
├── i18n/           # Việt, Anh, Trung giản thể
└── config/         # Quy tắc Firestore và cấu hình liên quan
```

Chi tiết xem tại [`features/digital-library/README.md`](features/digital-library/README.md).

## Cloudflare Worker

Worker của thư viện số nằm trong `workers/digital-library/`.

Worker chịu trách nhiệm:

- Xác thực Firebase ID token
- Kiểm tra trạng thái xác minh email
- Quản lý hồ sơ Guest, Student và vai trò nội bộ
- Tạo metadata tài liệu
- Upload và tải file
- Kiểm tra quyền trước khi truy cập API
- Kết nối với dịch vụ lưu trữ file

Cấu trúc và triển khai Worker xem tại [`workers/digital-library/README.md`](workers/digital-library/README.md).

## Cấu hình và biến môi trường

Mỗi môi trường cần cấu hình riêng:

- Firebase project và web configuration
- Cloud Firestore rules
- Cloudflare Worker URL và CORS
- Thông tin lưu trữ file
- Firebase Cloud Messaging keys và service worker scope
- Domain triển khai cho PWA và trang public

Không đặt service-account key, storage secret hoặc credential quản trị trong frontend.

## Chạy website ở môi trường phát triển

Vì website sử dụng ES Modules và Service Worker, nên chạy qua HTTP server thay vì mở trực tiếp `file://`.

```bash
python3 -m http.server 8080
```

Sau đó truy cập:

```text
http://localhost:8080/
```

Khi thay đổi cấu hình hoặc Worker, cần kiểm tra lại:

- Các đường dẫn tài nguyên trong HTML
- CORS của Cloudflare Worker
- Firestore Security Rules
- Scope của Firebase Messaging Service Worker
- URL public của trang thư viện và mã QR

## Triển khai

Website là trang tĩnh và có thể triển khai bằng Firebase Hosting, GitHub Pages hoặc Cloudflare Pages.

Cấu hình root/scope phải được đặt phù hợp vì:

- `manifest.json` được tham chiếu từ `/manifest.json`
- Service Worker thông báo hoạt động ở scope `/`
- Các liên kết nội bộ dùng đường dẫn bắt đầu từ root hoặc tương đối
- Trang thư viện có URL public được dùng để tạo mã QR

## Quy ước phát triển

- Giữ code theo từng feature trong `features/`
- Đặt module hoặc cấu hình dùng chung trong `shared/`
- Tên file ưu tiên kebab-case
- Không lưu credential hoặc bí mật trong repository
- Cập nhật README khi thay đổi cấu trúc thư mục hoặc quy trình chạy/build
