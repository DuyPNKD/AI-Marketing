import axios from 'axios';
import { getAccessToken, clearTokenCache } from './auth.js';

/**
 * Lấy số lượng khách hàng tiềm năng từ API CRM
 * @param {string} mktName Tên MKT của Page
 * @param {number} timeRange 2 = Hôm qua, 4 = Tháng này
 * @param {object} additionalParams Các tham số bổ sung (vd: FromDate, ToDate)
 * @param {boolean} isRetry Đánh dấu nếu đang gọi lại do lỗi 401
 * @returns {Promise<{messKetNoiThucTe: number, doanhSo: number}>}
 */
export async function getLeadCountFromAPI(mktName, timeRange, additionalParams = {}, isRetry = false) {
  if (!mktName) {
    console.log('⚠️ Không có mktName, bỏ qua lấy số liệu CRM.');
    return { messKetNoiThucTe: 0, doanhSo: 0 };
  }

  const token = await getAccessToken();
  if (!token) {
    console.error('❌ Không có Access Token, không thể lấy dữ liệu CRM.');
    return { messKetNoiThucTe: 0, doanhSo: 0 };
  }

  try {
    const url = 'https://cms-prod.shopqr.vn/api/rpc/fastStoreCMS/potential-customer/getall';
    const response = await axios.get(url, {
      headers: {
        Authorization: `Bearer ${token}`
      },
      params: {
        MKTName: mktName,
        TimeRange: timeRange,
        PageSize: 1,
        ...additionalParams
      }
    });

    // Lấy totalCount từ metaData
    const totalCount = response.data?.data?.metaData?.totalCount || 0;
    
    return {
      messKetNoiThucTe: totalCount,
      doanhSo: 0 // Vẫn trả về 0 theo yêu cầu hiện tại
    };

  } catch (error) {
    // Nếu lỗi 401 (Unauthorized) và chưa retry, xoá token cache và thử lại 1 lần
    if (error.response?.status === 401 && !isRetry) {
      console.log('⚠️ Token hết hạn, đang đăng nhập lại CRM...');
      clearTokenCache();
      return getLeadCountFromAPI(mktName, timeRange, additionalParams, true);
    }

    console.error(`❌ Lỗi khi lấy dữ liệu CRM cho MKTName ${mktName}:`, error.response?.data || error.message);
    return { messKetNoiThucTe: 0, doanhSo: 0 };
  }
}
