export function formatNumber(num) {
  return Math.round(num).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

export function formatDate(dateObj) {
  const d = dateObj.getDate().toString().padStart(2, '0');
  const m = (dateObj.getMonth() + 1).toString().padStart(2, '0');
  const y = dateObj.getFullYear();
  return `${d}/${m}/${y}`;
}

export function formatCurrency(num) {
  return `${formatNumber(Math.round(num))}đ`;
}

export function formatPercent(num) {
  return `${Math.round(num * 100)}%`;
}

/**
 * Xây dựng nội dung báo cáo Telegram
 * @param {Object} data - Dữ liệu báo cáo tổng hợp 
 * @returns {string} Nội dung text báo cáo
 */
export function buildReport(data) {
  const { date, spend, mess, messKetNoi, doanhSo } = data;

  const cpqc = spend;
  const costPerMess = mess > 0 ? (cpqc / mess) : 0;
  const costPerMessKetNoi = messKetNoi > 0 ? (cpqc / messKetNoi) : 0;
  
  // ROAS (Return On Ad Spend) = (Doanh số / CPQC) * 100
  const roas = cpqc > 0 ? (doanhSo / cpqc) : 0;
  const tongDsCp = doanhSo === 0 ? 0 : roas;

  // Tỉ lệ chuyển đổi = (Mess kết nối / Mess) * 100
  const conversionRate = mess > 0 ? (messKetNoi / mess) : 0;

  // Tỉ lệ chốt = (Doanh số / Mess kết nối) * 100
  // Nếu Doanh số = 0 thì Tỉ lệ chốt = 0% để tránh lỗi logic/Infinity
  let closingRate = 0;
  if (doanhSo > 0 && messKetNoi > 0) {
     closingRate = doanhSo / messKetNoi;
  }

  const dateStr = formatDate(date);

  const sourceDisplay = data.pageName && data.pageName !== 'CRM' 
    ? `Facebook Ads + ${data.pageName}` 
    : 'Facebook Ads + CRM';

  return `📊 <b>BÁO CÁO MKT NGÀY ${dateStr}</b>

💰 CPQC: ${formatCurrency(cpqc)}

💬 Mess: ${formatNumber(mess)}
📞 Mess kết nối (khách cho số): ${formatNumber(messKetNoi)}

📈 $/Mess: ${formatCurrency(costPerMess)}
📈 $/Mess kết nối: ${formatCurrency(costPerMessKetNoi)}

💰 Doanh số: ${formatCurrency(doanhSo)}
📊 TỔNG DS/CP: ${formatPercent(tongDsCp)}

🔄 Tỉ lệ chuyển đổi: ${formatPercent(conversionRate)}
🔄 Tỉ lệ chốt (qua mess kết nối): ${formatPercent(closingRate)}

📌 Nguồn: ${sourceDisplay}`;
}
