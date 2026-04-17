import 'dotenv/config';
import schedule from 'node-schedule';
import { getFacebookData } from './facebook.js';
import { getCrmData } from './crm.js';
import { buildReport } from './formatter.js';
import { sendTelegramMessage } from './telegram.js';

async function runReport() {
  try {
    console.log('Bắt đầu sinh báo cáo ngày hôm qua...');
    const fbAccessToken = process.env.FB_ACCESS_TOKEN;
    const fbAdId = process.env.FB_AD_ID || '120238664903290478';
    const telegramBotToken = process.env.TELEGRAM_BOT_TOKEN;
    const telegramChatId = process.env.TELEGRAM_CHAT_ID;

    if (!fbAccessToken || !telegramBotToken || !telegramChatId) {
      throw new Error('Thiếu biến môi trường (FB_ACCESS_TOKEN, TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID). Vui lòng cấu hình.');
    }

    // Gửi thông báo test khi chạy ở máy local (không phải trên GitHub Actions)
    if (!process.env.GITHUB_ACTIONS) {
      console.log('Đang gửi thông báo test chạy local...');
      await sendTelegramMessage(telegramBotToken, telegramChatId, '<i>[Local Test] Dự án báo cáo MKT vừa được khởi chạy thành công, đang tiến hành tổng hợp dữ liệu...</i>');
    }

    // Tính toán ngày hôm qua theo múi giờ UTC+7
    const now = new Date();
    // UTC+7 offset milliseconds
    const utc7Time = new Date(now.getTime() + (now.getTimezoneOffset() * 60000) + (7 * 3600000));
    const yesterdayDate = new Date(utc7Time);
    yesterdayDate.setDate(yesterdayDate.getDate() - 1);

    // 1. Lấy dữ liệu từ Facebook
    console.log(`Đang lấy dữ liệu Facebook cho ad id: ${fbAdId}`);
    const fbData = await getFacebookData(fbAdId, fbAccessToken);
    
    // 2. Lấy dữ liệu từ CRM
    console.log('Đang lấy dữ liệu CRM...');
    const crmData = await getCrmData(yesterdayDate);

    // 3. Tổng hợp dữ liệu
    // Ưu tiên messKetNoiThucTe từ CRM, nếu bằng 0 hoặc không có thì dùng lead từ Facebook
    const messKetNoi = crmData.messKetNoiThucTe > 0 ? crmData.messKetNoiThucTe : fbData.lead;

    const reportData = {
      date: yesterdayDate,
      spend: fbData.spend,
      mess: fbData.messagingStarted,
      messKetNoi: messKetNoi,
      doanhSo: crmData.doanhSo,
      pageName: fbData.pageName
    };

    console.log('Dữ liệu tổng hợp:', reportData);

    // 4. Xây dựng báo cáo
    let message = buildReport(reportData);
    if (!process.env.GITHUB_ACTIONS) {
      message = '<b>[BẢN TEST LOCAL]</b>\n' + message;
    }
    console.log('\n--- NỘI DUNG BÁO CÁO ---\n', message, '\n-------------------------\n');

    // 5. Gửi lên Telegram
    console.log('Đang gửi tin nhắn Telegram...');
    await sendTelegramMessage(telegramBotToken, telegramChatId, message);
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
  });
}

// Chạy hàm lập lịch
scheduleJobs();

// Nếu cờ GITHUB_ACTIONS được bật, hoặc user tự truyền params vào thì chạy ngay thay vì lập lịch
if (process.env.GITHUB_ACTIONS || process.argv.includes('--run-now')) {
  console.log('⚙️ Chế độ Run-Now được kích hoạt. Đang chạy báo cáo lập tức...');
  runReport().then(() => {
    // Nếu là chế độ test Run-now, ta đóng giả lập luôn để không bị kẹt process
    if (process.argv.includes('--run-now')) {
      process.exit(0);
    }
  });
}
