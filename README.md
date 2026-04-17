# 📈 Daily Marketing Report Bot

Bot Node.js tự động gửi báo cáo hiệu quả Marketing hàng ngày qua Telegram lúc 8:00 sáng. Báo cáo tự động tổng hợp dữ liệu chi tiêu quảng cáo (CPQC), chi phí cho từng lượt mess, số lượng kết nối thật sự từ khách hàng thông qua CRM và tỷ lệ chuyển đổi, tỷ lệ chốt ROAS.

## 📁 Cấu trúc dự án
- src/index.js: File thực thi chính để tổng hợp luồng báo cáo.
- src/facebook.js: Kết nối với Facebook Marketing API (Graph API) để lấy chi phí (Spend) hôm qua và các metrics tracking như total `messaging_conversation_started_7d` và `lead`.
- src/crm.js: Giả lập kết nối CRM cho việc chốt doanh số và số người dùng thực tế gửi lại số điện thoại.
- src/telegram.js: Gửi báo cáo thông qua Telegram Bot API.
- src/formatter.js: Căn lề số liệu, tiền tệ, chuyển đổi thời gian.
- .github/workflows/daily-report.yml: Cấu hình tự động chạy theo lịch bằng GH actions vào 01:00 UTC (8:00 UTC+7).

## 🚀 Hướng dẫn cài đặt cấu hình local
1. Cài đặt các thư viện Node.js cần thiết với:
   ```bash
   npm install
   ```
2. Copy một bản `.env.example` vào trong dự án và đổi tên thành `.env`:
   ```bash
   cp .env.example .env
   ```
3. Truy cập vào tài khoản Telegram, tạo một bot với `@BotFather` để lấy `TELEGRAM_BOT_TOKEN`.
4. Tìm và lưu trữ `TELEGRAM_CHAT_ID` bằng cách trò chuyện với bot trong group và sử dụng `@RawDataBot` hoặc bot tương tự để lấy được `chat_id`.
5. Tạo Access Token với quyền đọc quảng cáo Facebook (`ads_read`) qua Graph API Explorer.
6. Thay các credentials của bạn vào file `.env`.
   
## 💻 Chạy kịch bản
Mở terminal và gõ:
```bash
npm start
```

## ☁️ Cấu hình GitHub Actions để chạy tự động
1. Tải project lên Github
2. Khai báo 4 Environment Secrets bên trong tab **Settings** -> **Secrets and variables** -> **Actions** -> **Repository secrets**:
   - `FB_ACCESS_TOKEN`
   - `FB_AD_ID` (Mặc định được lấy từ code setup nếu project chỉ ghim 1 ID, bạn có thể thiết lập thêm trên Secret nhé)
   - `TELEGRAM_BOT_TOKEN`
   - `TELEGRAM_CHAT_ID`
3. Qua tab Actions và vào "Daily Marketing Report", bấm **Run workflow** -> **Run workflows** để test. Xong! 🎉 Bot sẽ chạy nhắc việc lúc 8h sáng UTC+7 mỗi ngày.
