import { Api, TelegramClient } from 'telegram';
import { StringSession } from 'telegram/sessions/index.js';
import input from 'input';
import fs from 'fs';
import path from 'path';
import 'dotenv/config';

// ---------------------------------------------------------
// 2. Cấu hình MTProto
// ---------------------------------------------------------
const apiId = Number(process.env.TG_API_ID);
const apiHash = process.env.TG_API_HASH;

if (!apiId || !apiHash) {
  console.error("❌ Thiếu TG_API_ID hoặc TG_API_HASH trong file .env");
  process.exit(1);
}

// Hàm hỗ trợ đọc/lưu session string
const SESSION_FILE = path.join(process.cwd(), '.session');
function getSavedSession() {
  if (process.env.TG_SESSION_STRING) {
    return process.env.TG_SESSION_STRING;
  }
  if (fs.existsSync(SESSION_FILE)) {
    return fs.readFileSync(SESSION_FILE, 'utf8');
  }
  return '';
}

function saveSession(sessionString) {
  fs.writeFileSync(SESSION_FILE, sessionString, 'utf8');
  console.log('✅ Đã lưu session vào file .session');
  console.log('\n=========================================================');
  console.log('🔑 BẠN CÓ THỂ COPY CHUỖI SESSION SAU VÀO BIẾN TG_SESSION_STRING TRONG .ENV:');
  console.log(sessionString);
  console.log('=========================================================\n');
}

/**
 * Regex patterns để trích xuất thông tin
 */
const EXTRACT_PATTERNS = {
  name: /👤 Khách hàng:\s*(.+)/,
  phone: /📞 SĐT:\s*(.+)/,
  team: /👥 Team:\s*(.+)/,
  sale: /👮 Sale phụ trách:\s*(.+)/,
  assignedTime: /⏰ Thời gian gán:\s*(.+)/
};

function extractLeadInfo(text) {
  const extracted = {
    name: null,
    phone: null,
    team: null,
    sale: null,
    assignedTime: null
  };

  const nameMatch = text.match(EXTRACT_PATTERNS.name);
  if (nameMatch) extracted.name = nameMatch[1].trim();

  const phoneMatch = text.match(EXTRACT_PATTERNS.phone);
  if (phoneMatch) extracted.phone = phoneMatch[1].trim();

  const teamMatch = text.match(EXTRACT_PATTERNS.team);
  if (teamMatch) extracted.team = teamMatch[1].trim();

  const saleMatch = text.match(EXTRACT_PATTERNS.sale);
  if (saleMatch) extracted.sale = saleMatch[1].trim();

  const timeMatch = text.match(EXTRACT_PATTERNS.assignedTime);
  if (timeMatch) extracted.assignedTime = timeMatch[1].trim();

  return extracted;
}

/**
 * 8. Hàm fetching có đính kèm thử lại (Retry) cho các trường hợp rớt mạng
 */
async function fetchMessagesWithRetry(client, chatId, options, maxRetries = 3) {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await client.getMessages(chatId, options);
    } catch (err) {
      if (attempt === maxRetries) throw err;
      console.warn(`⏳ Lỗi network khi kéo tin nhắn, thử lại lần ${attempt}... (${err.message})`);
      await new Promise(res => setTimeout(res, 2000));
    }
  }
}

/**
 * Đọc tin nhắn từ Telegram group và đếm lượng khách hàng tiềm năng mới
 * @param {string} yyyy_mm_dd Ngày cần lọc (VD: "2026-04-15")
 * @returns {Promise<{count: number, leads: Array, error: string|null}>}
 */
export async function getLeadsFromTelegram(yyyy_mm_dd, chatId) {
  let client;
  try {
    const stringSession = new StringSession(getSavedSession());
    client = new TelegramClient(stringSession, apiId, apiHash, {
      connectionRetries: 5,
    });

    // 3. Quy trình đăng nhập lần đầu
    await client.start({
      phoneNumber: async () => await input.text('📱 Nhập số điện thoại (vd: +84987654321): '),
      password: async () => await input.text('🔑 Nhập mật khẩu xác minh 2 bước (nếu có): '),
      phoneCode: async () => await input.text('💬 Nhập mã OTP Telegram gửi về: '),
      onError: (err) => console.log('❌ Lỗi xác thực:', err),
    });

    // Sau khi đăng nhập thành công, lưu lại session (chỉ lưu nếu là đăng nhập mới/session bị thay đổi so với cũ)
    const newSessionString = client.session.save();
    if (newSessionString && newSessionString !== getSavedSession()) {
      saveSession(newSessionString);
    }

    // Đã sử dụng chatId truyền vào từ biến

    // 6. Xử lý thời gian (UTC+7)
    // Parse "YYYY-MM-DD"
    const [yStr, mStr, dStr] = yyyy_mm_dd.split('-');
    
    // Tìm ra khung giờ: 00:00:00 -> 23:59:59 theo mốc UTC+7
    const startOfDayStr = `${yStr}-${mStr}-${dStr}T00:00:00+07:00`;
    const endOfDayStr = `${yStr}-${mStr}-${dStr}T23:59:59+07:00`;
    
    const startTimestamp = Math.floor(new Date(startOfDayStr).getTime() / 1000);
    const endTimestamp = Math.floor(new Date(endOfDayStr).getTime() / 1000);

    let offsetId = 0;
    let hasMore = true;
    let leads = [];

    console.log(`\n🔍 Đang quét dữ liệu Leads ngày ${yyyy_mm_dd} (Khung VN UTC+7: ${startTimestamp} -> ${endTimestamp})...`);

    // 4. Lấy tin nhắn từ group (Phân trang tự động)
    while (hasMore) {
      const messages = await fetchMessagesWithRetry(client, chatId, {
        limit: 100,
        offsetId: offsetId
      });

      if (!messages || messages.length === 0) {
        hasMore = false;
        break;
      }

      for (const msg of messages) {
        // Cập nhật offsetId để truy vấn phần tiếp theo (những tin cũ hơn)
        // Lưu ý: telegram API trả về tin mới nhất trước tiên (DESCENDING), do đó mảng sẽ từ cao xuống thấp
        offsetId = msg.id; 

        // Nếu bản tin có nội dung text
        if (msg.message) {
          // Bỏ qua tin nhắn sau khoảng ngày yêu cầu (nó quá mới, cứ fetch tiếp để thụt lùi vào quá khứ)
          if (msg.date > endTimestamp) continue;

          // Nếu tin nhắn đã quá cũ (vượt mốc đầu ngày hôm qua), ta có thể dừng luôn vòng lặp vì tin sau rốt sẽ còn cũ hơn
          if (msg.date < startTimestamp) {
            hasMore = false;
            break;
          }

          // Nằm đúng trong ngày -> Kiểm tra text
          // 5. Lọc tin nhắn (CẦN CÓ CHUỖI CHÍNH XÁC DO TỪ BOT NÉM RA)
          if (msg.message.includes('🚀 KHÁCH HÀNG TIỀM NĂNG MỚI TỪ FACEBOOK')) {
            // 7. Trích xuất thông tin khách hàng
            const leadData = extractLeadInfo(msg.message);
            // Gắn thêm raw message và id để lỡ sau debug dễ
            leads.push({
              messageId: msg.id,
              ...leadData
            });
          }
        }
      }
    }

    await client.disconnect();
    await client.destroy();

    // Do lấy từ mới về cũ nên mảng bị đảo ngược, thực hiện lật lại array để xếp theo thứ tự thời gian tăng dần (cũ tới mới)
    leads.reverse();

    return { count: leads.length, leads, error: null };
  } catch (err) {
    if (client) await client.disconnect();
    
    // Bắt lỗi session không hợp lệ
    let errMsg = err.message || 'Lỗi không xác định';
    if (errMsg.includes('SESSION_REVOKED') || errMsg.includes('AUTH_KEY_UNREGISTERED')) {
      errMsg = 'Phiên đăng nhập đã hết hạn. Vui lòng xóa nội dung biến TG_SESSION_STRING (hoặc xóa file .session) và chạy script lại để quét mã OTP mới.';
    }

    return { count: 0, leads: [], error: errMsg };
  }
}
