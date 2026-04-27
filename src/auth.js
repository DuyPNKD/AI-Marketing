import axios from 'axios';

let cachedToken = null;

/**
 * Đăng nhập CRM và lấy access token
 * @returns {Promise<string|null>}
 */
async function authenticateCRM() {
  try {
    const userName = process.env.CRM_USERNAME;
    const password = process.env.CRM_PASSWORD;

    if (!userName || !password) {
      console.error('❌ Thiếu biến môi trường CRM_USERNAME hoặc CRM_PASSWORD.');
      return null;
    }

    const response = await axios.post('https://cms-prod.shopqr.vn/api/rpc/fastStoreCMS/systemUser/authenticate', {
      userName,
      password
    });

    if (response.data && response.data.data && response.data.data.accessToken) {
      cachedToken = response.data.data.accessToken;
      console.log('✅ Đăng nhập CRM thành công.');
      return cachedToken;
    } else {
      console.error('❌ Lỗi đăng nhập CRM: Không nhận được accessToken. Phản hồi API:', JSON.stringify(response.data));
      return null;
    }
  } catch (error) {
    console.error('❌ Lỗi khi gọi API authenticate:', error.response?.data || error.message);
    return null;
  }
}

/**
 * Lấy Access Token (từ cache hoặc đăng nhập lại)
 * @returns {Promise<string|null>}
 */
export async function getAccessToken() {
  if (cachedToken) {
    return cachedToken;
  }
  return await authenticateCRM();
}

/**
 * Xóa cache token (được gọi khi API trả về 401)
 */
export function clearTokenCache() {
  cachedToken = null;
}
