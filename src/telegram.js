import axios from 'axios';

/**
 * Gửi tin nhắn qua Telegram Bot API
 * @param {string} botToken Telegram Bot Token
 * @param {string} chatId Telegram Chat ID
 * @param {string} message Nội dung tin nhắn
 */
export async function sendTelegramMessage(botToken, chatId, message) {
  try {
    const url = `https://api.telegram.org/bot${botToken}/sendMessage`;
    const response = await axios.post(url, {
      chat_id: chatId,
      text: message,
      parse_mode: 'HTML'
    });
    console.log('Tin nhắn Telegram đã gửi thành công!');
    return response.data;
  } catch (error) {
    console.error('Lỗi khi gửi tin nhắn Telegram:', error.response?.data || error.message);
    throw error;
  }
}

/**
 * Lọc số lượng lead từ Telegram Group trong 1 ngày cụ thể
 * @param {string} botToken
 * @param {string|number} chatId
 * @param {Date} targetDate Ngày cần lấy dữ liệu (nên là object Date)
 * @returns {Promise<{count: number, messages: Array, error: string|null}>}
 */
export async function getLeadCountFromTelegram(botToken, chatId, targetDate) {
  try {
    // Ép kiểu Date object và lấy y/m/d theo múi giờ local (đang ngầm hiểu targetDate đã được format chuẩn lịch)
    // Để an toàn và chắc chắn so khớp với chuẩn UTC+7, ta xây dựng UTC+7 Timestamp.
    const yStr = targetDate.getFullYear();
    const mStr = String(targetDate.getMonth() + 1).padStart(2, '0');
    const dStr = String(targetDate.getDate()).padStart(2, '0');
    
    // Unix Time tương ứng với VN UTC+7 (Cộng 07:00 vào chuỗi ISO)
    const startOfDayStr = `${yStr}-${mStr}-${dStr}T00:00:00+07:00`;
    const endOfDayStr = `${yStr}-${mStr}-${dStr}T23:59:59+07:00`;
    
    const startTimestamp = Math.floor(new Date(startOfDayStr).getTime() / 1000);
    const endTimestamp = Math.floor(new Date(endOfDayStr).getTime() / 1000);

    let messages = [];
    let offset = 0;
    let hasMore = true;

    while (hasMore) {
      const response = await axios.get(`https://api.telegram.org/bot${botToken}/getUpdates`, {
        params: {
          limit: 100,
          timeout: 0,
          offset: offset === 0 ? undefined : offset
        }
      });

      const data = response.data;
      if (!data.ok) {
        throw new Error(data.description || 'Lỗi khi gọi Telegram getUpdates API');
      }

      const updates = data.result;
      if (updates.length === 0) {
        hasMore = false;
        break;
      }

      for (const update of updates) {
        // Cộng 1 vào update_id lớn nhất để dùng cho lượt sau
        offset = Math.max(offset, update.update_id + 1);

        const msg = update.message || update.channel_post;
        if (!msg) continue;
        
        // Telegram API getUpdates kéo toàn bộ tin nhắn mà bot thấy, ta cần tự filter đúng chatId
        if (msg.chat.id.toString() !== chatId.toString()) continue;

        // Lọc ngày (timestamp)
        if (msg.date >= startTimestamp && msg.date <= endTimestamp) {
          // Lọc nội dung text
          const text = msg.text || msg.caption || '';
          if (text.includes('🚀 KHÁCH HÀNG TIỀM NĂNG MỚI')) {
            messages.push(msg);
          }
        }
      }
      
      // Nếu số lượng mang về ít hơn 100 nghĩa là đã hết tin nhắn mới trên hàng chờ
      if (updates.length < 100) {
        hasMore = false;
      }
    }

    return { count: messages.length, messages, error: null };
  } catch (err) {
    return { count: 0, messages: [], error: err.message || 'Lỗi không xác định' };
  }
}
