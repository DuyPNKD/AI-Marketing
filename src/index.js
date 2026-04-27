import 'dotenv/config';
import schedule from 'node-schedule';
import { getFacebookData } from './facebook.js';
import { getLeadCountFromAPI } from './crm.js';
import { formatPageDetails, formatTotalSummary, formatDate } from './formatter.js';
import { sendTelegramMessage } from './telegram.js';
import { PAGES } from './config.js';
import { runMonthlyReport } from './monthly.js';

async function runReport() {
  try {
    console.log('Bắt đầu sinh báo cáo ngày hôm qua...');
    const fbAccessToken = process.env.FB_ACCESS_TOKEN;
    const telegramBotToken = process.env.TELEGRAM_BOT_TOKEN;
    const mainTelegramChatId = process.env.MAIN_TELEGRAM_CHAT_ID;

    if (!fbAccessToken || !telegramBotToken || !mainTelegramChatId) {
      throw new Error('Thiếu biến môi trường (FB_ACCESS_TOKEN, TELEGRAM_BOT_TOKEN, MAIN_TELEGRAM_CHAT_ID). Vui lòng cấu hình.');
    }

    // Tính toán ngày hôm qua theo múi giờ UTC+7
    const now = new Date();
    // UTC+7 offset milliseconds
    const utc7Time = new Date(now.getTime() + (now.getTimezoneOffset() * 60000) + (7 * 3600000));
    const yesterdayDate = new Date(utc7Time);
    yesterdayDate.setDate(yesterdayDate.getDate() - 1);

    const dateStr = formatDate(yesterdayDate);
    let finalMessage = `📊 <b>BÁO CÁO TỔNG HỢP NGÀY ${dateStr}</b>\n\n`;

    let totalSpend = 0;
    let totalMess = 0;
    let totalMessKetNoi = 0;

    for (const page of PAGES) {
      console.log(`\n--- Bắt đầu xử lý Page: ${page.displayName} ---`);
      
      // 1. Lấy dữ liệu từ Facebook
      console.log(`Đang lấy dữ liệu Facebook cho tài khoản: ${page.adAccountId}, page: ${page.pageId}`);
      const fbData = await getFacebookData(page.pageId, fbAccessToken, page.adAccountId);
      
      // 2. Lấy dữ liệu từ CRM
      console.log(`Đang lấy dữ liệu CRM từ API cho MKTName: ${page.mktName}...`);
      const crmData = await getLeadCountFromAPI(page.mktName, 2);

      // 3. Tổng hợp dữ liệu
      const messKetNoi = crmData.messKetNoiThucTe;

      const pageData = {
        displayName: page.displayName,
        spend: fbData.spend,
        mess: fbData.messagingStarted,
        messKetNoi: messKetNoi,
        doanhSo: crmData.doanhSo
      };

      // Cộng dồn vào tổng
      totalSpend += pageData.spend;
      totalMess += pageData.mess;
      totalMessKetNoi += pageData.messKetNoi;

      // 4. Format và nối vào báo cáo
      finalMessage += formatPageDetails(pageData) + '\n\n';
    }

    // 5. Thêm phần tổng kết
    const summaryData = {
      totalSpend,
      totalMess,
      totalMessKetNoi
    };
    finalMessage += formatTotalSummary(summaryData) + '\n\n';
    finalMessage += `📌 Nguồn: Facebook Ads + Telegram`;

    console.log('\n--- NỘI DUNG BÁO CÁO ---\n', finalMessage, '\n-------------------------\n');

    // 6. Gửi lên Telegram Group chung
    console.log('Đang gửi tin nhắn Telegram...');
    await sendTelegramMessage(telegramBotToken, mainTelegramChatId, finalMessage);
    console.log('Hoàn thành lấy dữ liệu và gửi báo cáo!');
  } catch (error) {
    console.error('Lỗi trong quá trình chạy script báo cáo:', error.message);
    // Không dùng process.exit(1) nữa vì nếu lỗi 1 ngày bot tắt luôn không chạy ngày hôm sau
  }
}

// Lập lịch chạy tự động vào đúng 8h00 sáng mỗi ngày giờ VN
function scheduleJobs() {
  console.log('⏳ Tiến trình Lập Lịch đã bắt đầu. Đang chờ đến 8:00 AM sáng...');

  schedule.scheduleJob({ hour: 8, minute: 0, tz: 'Asia/Ho_Chi_Minh' }, async () => {
    console.log(`\n⏰ [${new Date().toLocaleString()}] Tới giờ lên bài! Đang gọi hàm tạo báo cáo...`);
    await runReport();
    await runMonthlyReport();
  });
}

// Kiểm tra môi trường để quyết định cách chạy
const isLocal = process.env.NODE_ENV === 'development';
const isRunNowFlag = process.env.GITHUB_ACTIONS || process.argv.includes('--run-now');

if (isLocal || isRunNowFlag) {
  console.log('⚙️ Môi trường thiết lập chạy lập tức (Local / Run-Now). Đang tổng hợp báo cáo...');
  runReport().then(async () => {
    
    console.log('Chạy báo cáo tháng...');
    await runMonthlyReport();

    console.log('✅ Hoàn thành test gửi báo cáo ở Local/Run-Now. Thoát tiến trình...');
    process.exit(0);
  });
} else {
  // Nếu là môi trường production (thường trực trên server) thì cài đặt lập lịch
  console.log('🌍 Môi trường Server. Đang chạy thử 1 bản báo cáo để kiểm tra kết quả...');
  
  // Chạy ngay 1 lần để User kiểm tra trên Telegram, sau đó mới đặt lịch hẹn giờ 8h sáng
  runReport().then(async () => {
    console.log('Gửi kèm 1 bản báo cáo tháng khởi động để xem...');
    await runMonthlyReport();
    console.log('✅ Đã xuất báo cáo khởi động xong. Bật chế độ đợi lịch gửi 8:00 AM hàng ngày.');
    scheduleJobs();
  });
}
