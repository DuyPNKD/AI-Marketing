import 'dotenv/config';
import { getFacebookDataByDateRange } from './facebook.js';
import { formatMonthlyReport } from './formatter.js';
import { sendTelegramMessage } from './telegram.js';
import { PAGES } from './config.js';
import { getLeadCountFromAPI } from './crm.js';

export async function runMonthlyReport() {
  try {
    console.log('Bắt đầu sinh báo cáo THÁNG...');
    const fbAccessToken = process.env.FB_ACCESS_TOKEN;
    const telegramBotToken = process.env.TELEGRAM_BOT_TOKEN;
    const mainTelegramChatId = process.env.MAIN_TELEGRAM_CHAT_ID;

    if (!fbAccessToken || !telegramBotToken || !mainTelegramChatId) {
      throw new Error('Thiếu biến môi trường (FB_ACCESS_TOKEN, TELEGRAM_BOT_TOKEN, MAIN_TELEGRAM_CHAT_ID). Vui lòng cấu hình.');
    }

    // Tính toán ngày dựa theo "hôm qua" (vì báo cáo 8h sáng là lấy số liệu đến hết ngày hôm qua)
    const now = new Date();
    const utc7Time = new Date(now.getTime() + (now.getTimezoneOffset() * 60000) + (7 * 3600000));
    
    const yesterday = new Date(utc7Time);
    yesterday.setDate(yesterday.getDate() - 1);
    
    // Ngày 1 của tháng chứa "ngày hôm qua"
    const firstDayOfReportMonth = new Date(yesterday.getFullYear(), yesterday.getMonth(), 1);

    const pad = (n) => n.toString().padStart(2, '0');
    
    const since = `${firstDayOfReportMonth.getFullYear()}-${pad(firstDayOfReportMonth.getMonth() + 1)}-01`;
    const until = `${yesterday.getFullYear()}-${pad(yesterday.getMonth() + 1)}-${pad(yesterday.getDate())}`;
    
    const sinceDisplay = `01/${pad(firstDayOfReportMonth.getMonth() + 1)}`;
    const untilDisplay = `${pad(yesterday.getDate())}/${pad(yesterday.getMonth() + 1)}`;
    const monthYear = `${pad(yesterday.getMonth() + 1)}/${yesterday.getFullYear()} (${sinceDisplay} - ${untilDisplay})`;
    
    console.log(`Khoảng thời gian báo cáo: ${since} đến ${until}`);

    // Tạo chuỗi ISO chính xác theo múi giờ VN (UTC+7) cho API CRM
    const yFrom = firstDayOfReportMonth.getFullYear();
    const mFrom = pad(firstDayOfReportMonth.getMonth() + 1);
    const dFrom = pad(firstDayOfReportMonth.getDate());
    const fromDateISO = new Date(`${yFrom}-${mFrom}-${dFrom}T00:00:00+07:00`).toISOString();

    const yTo = yesterday.getFullYear();
    const mTo = pad(yesterday.getMonth() + 1);
    const dTo = pad(yesterday.getDate());
    const toDateISO = new Date(`${yTo}-${mTo}-${dTo}T23:59:59.999+07:00`).toISOString();

    let totalSpend = 0;
    let totalMess = 0;
    let totalMessKetNoi = 0; // Mặc định 0 theo yêu cầu

    const pagesData = [];

    for (const page of PAGES) {
      console.log(`\n--- Bắt đầu xử lý Page: ${page.displayName} ---`);
      
      console.log(`Đang lấy dữ liệu Facebook cho tài khoản: ${page.adAccountId}, page: ${page.pageId}`);
      const fbData = await getFacebookDataByDateRange(page.pageId, fbAccessToken, page.adAccountId, since, until);
      
      console.log(`Đang lấy dữ liệu CRM từ API cho MKTName: ${page.mktName} (TimeRange 5: ${fromDateISO} -> ${toDateISO})...`);
      const crmData = await getLeadCountFromAPI(page.mktName, 5, {
        FromDate: fromDateISO,
        ToDate: toDateISO
      });

      const pageData = {
        displayName: page.displayName,
        spend: fbData.spend,
        mess: fbData.messagingStarted,
        messKetNoi: crmData.messKetNoiThucTe,
        doanhSo: 0
      };

      // Cộng dồn vào tổng
      totalSpend += pageData.spend;
      totalMess += pageData.mess;
      totalMessKetNoi += pageData.messKetNoi;

      pagesData.push(pageData);
    }

    const summaryData = {
      totalSpend,
      totalMess,
      totalMessKetNoi
    };

    const finalMessage = formatMonthlyReport(pagesData, monthYear, summaryData);

    console.log('\n--- NỘI DUNG BÁO CÁO THÁNG ---\n', finalMessage, '\n-------------------------\n');

    console.log('Đang gửi tin nhắn Telegram...');
    await sendTelegramMessage(telegramBotToken, mainTelegramChatId, finalMessage);
    console.log('Hoàn thành lấy dữ liệu và gửi báo cáo tháng!');
  } catch (error) {
    console.error('Lỗi trong quá trình chạy script báo cáo tháng:', error.message);
  }
}

