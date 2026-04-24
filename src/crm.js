import { getLeadsFromTelegram } from './telegram-userbot.js';

/**
 * Hàm lấy dữ liệu từ CRM cho ngày hôm qua (Bằng cách quét bot trên Telegram Group)
 * @param {Date} yesterdayDate Ngày hôm qua
 * @returns {Promise<{messKetNoiThucTe: number, doanhSo: number}>}
 */
export async function getCrmData(yesterdayDate, chatId) {
  // Chuyển Date object thành chuỗi "YYYY-MM-DD" để truyền cho Userbot
  const y = yesterdayDate.getFullYear();
  const m = String(yesterdayDate.getMonth() + 1).padStart(2, '0');
  const d = String(yesterdayDate.getDate()).padStart(2, '0');
  const yyyy_mm_dd = `${y}-${m}-${d}`;

  console.log(`Đang cào dữ liệu qua Userbot cho ngày: ${yyyy_mm_dd}...`);
  const result = await getLeadsFromTelegram(yyyy_mm_dd, chatId);
  
  if (result.error) {
    console.error('❌ Lỗi khi lấy dữ liệu CRM (Userbot):', result.error);
    return { messKetNoiThucTe: 0, doanhSo: 0 };
  }

  // Kết quả messKetNoiThucTe chính là số lượng khách hàng tiềm năng vừa cào được
  const messKetNoiThucTe = result.count;
  
  return {
    messKetNoiThucTe: messKetNoiThucTe,
    doanhSo: 0  // Vì việc cào tin nhắn không có thông tin Doanh số nên tạm để 0
  };
}
