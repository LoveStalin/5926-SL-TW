# Digital Library

## Tổng quan

Folder `digital-library` chứa toàn bộ giao diện, mã nguồn và tài nguyên của thư viện số A5-K68.

Hệ thống cung cấp:
- Hiển thị, tìm kiếm và lọc tài liệu
- Trình xem sách và tài liệu PDF
- Trình phát podcast/audio
- Trình phát video
- Mã QR cho từng tài liệu
- Đánh giá tài liệu
- Đăng nhập và phân quyền người dùng
- Tải tài liệu qua Cloudflare Worker
- Lưu trữ dữ liệu và metadata bằng Firebase
- Đa ngôn ngữ: Việt, Anh và Trung Quốc giản thể

## Cấu trúc thư mục

```text
digital-library/
├── digital-library.html   # Trang chính của thư viện số
├── README.md              # Tài liệu tổng quan của module
├── pages/                 # Các trang phụ
│   ├── audio-player.html  # Trang phát podcast/audio
│   └── video-player.html  # Trang phát video
├── scripts/               # Mã JavaScript
│   ├── digital-library.js
│   ├── audio-player.js
│   ├── video-player.js
│   ├── video-theme.js
│   ├── view-counter.js
│   ├── formatters.js
│   ├── thumbnail-renderer.js
│   ├── ratings.js
│   ├── account-manager.js
│   ├── library-view.js
│   ├── item-modal.js
│   └── firebase.js
├── styles/                # Tệp CSS
│   ├── digital-library.css
│   ├── audio-player.css
│   ├── video-player.css
│   └── video-theme.css
├── i18n/                  # Đa ngôn ngữ
│   ├── index.js
│   ├── README.md
│   └── locales/
│       ├── vi.js
│       ├── en.js
│       └── zh-CN.js
└── config/                # Cấu hình
    └── firestore.rules
```

## Vai trò từng phần

### `digital-library.html`

Là trang truy cập chính của thư viện. Trang này hiển thị kệ sách, tìm kiếm, tài khoản, tính năng xuất bản và cửa sổ xem chi tiết tài liệu.

### `pages/`

Chứa các trang độc lập:
- `audio-player.html`: phát podcast hoặc tệp âm thanh
- `video-player.html`: phát video

### `scripts/`

Chứa logic ứng dụng:
- `digital-library.js`: điều khiển trang chính
- `audio-player.js`: tải và phát audio/podcast
- `video-player.js`: tải và phát video
- `video-theme.js`: tạo hiệu ứng nền video của trang chính
- `view-counter.js`: ghi nhận và cập nhật lượt xem
- `firebase.js`: khởi tạo Firebase Authentication và Firestore
- `formatters.js`: các hàm định dạng dữ liệu, phân loại tài liệu, tạo chủ đề bìa, escape HTML và sắp xếp tài liệu theo ngày xuất bản
- `thumbnail-renderer.js`: tải và kết xuất thumbnail PDF/video theo vùng hiển thị, có giới hạn số tác vụ đồng thời; đồng thời cung cấp PDF.js loader cho phần xem trước
- `ratings.js`: đọc, hiển thị và lưu đánh giá tài liệu qua Firestore
- `account-manager.js`: xử lý trạng thái đăng nhập, chọn nhóm người dùng và chẩn đoán kết nối Firebase/Cloudflare Worker
- `library-view.js`: dựng kệ sách 3D, khu vực spotlight và lưới tài liệu
- `item-modal.js`: quản lý cửa sổ chi tiết, QR và bản xem trước PDF/audio/video/image

### `styles/`

Chứa CSS cho từng phần giao diện để tránh trộn nhiều kiểu dáng vào một tệp.

### `i18n/`

Chứa lớp đa ngôn ngữ và các từ điển:
- `vi.js`: tiếng Việt
- `en.js`: tiếng Anh
- `zh-CN.js`: tiếng Trung giản thể

### `config/`

- `firestore.rules`: quy tắc bảo mật truy cập Firestore của Digital Library.
- File này được tham chiếu từ `firebase.json` ở thư mục gốc repository; đây là cấu hình bảo mật backend, không phải cấu hình giao diện.
- Mọi thay đổi đối với Security Rules cần được rà soát và kiểm thử riêng trước khi triển khai, không gộp tùy tiện vào các đợt cleanup frontend.

## Thứ tự tài nguyên của trang chính

`digital-library.html` sử dụng các tài nguyên sau:

- CSS: `./styles/digital-library.css`
- CSS chủ đề video: `./styles/video-theme.css`
- JavaScript chính: `./scripts/digital-library.js`
- JavaScript chủ đề: `./scripts/video-theme.js`

## Liên kết trình phát

Trang chính mở trang audio hoặc video bằng các đường dẫn:

- `./pages/audio-player.html`
- `./pages/video-player.html`

Các trang trình phát liên kết trở lại trang thư viện bằng `../digital-library.html`.

## Import JavaScript

Các script trong `scripts/` import lẫn nhau bằng đường dẫn tương đối:

```js
import { libraryAuth, libraryDb } from "./firebase.js";
import { recordLibraryView } from "./view-counter.js";
import { i18n } from "../i18n/index.js";
```

## Quy ước thêm tệp

- Trang HTML mới đặt trong `pages/`
- JavaScript theo chức năng đặt trong `scripts/`
- CSS theo trang hoặc chủ đề đặt trong `styles/`
- Bản dịch đặt trong `i18n/locales/`
- Quy tắc và cấu hình đặt trong `config/`
- Tên tệp dùng dạng kebab-case, ví dụ: `digital-library.js`, `audio-player.css`
