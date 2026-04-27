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
 * Format hiển thị 9 thông số cho 1 Page
 * @param {Object} data 
 * @returns {string} 
 */
export function formatPageDetails(data) {
  const { displayName, spend, mess, messKetNoi, doanhSo } = data;

  const cpqc = spend;
  const costPerMess = mess > 0 ? (cpqc / mess) : 0;
  const costPerMessKetNoi = messKetNoi > 0 ? (cpqc / messKetNoi) : 0;
  
  const roas = cpqc > 0 ? (doanhSo / cpqc) : 0;
  const tongDsCp = doanhSo === 0 ? 0 : roas;

  const conversionRate = mess > 0 ? (messKetNoi / mess) : 0;

  let closingRate = 0;
  if (doanhSo > 0 && messKetNoi > 0) {
     closingRate = doanhSo / messKetNoi;
  }

  return `📌 <b>${displayName}</b>
💰 CPQC: ${formatCurrency(cpqc)}
💬 Mess: ${formatNumber(mess)}
📞 Khách cho số: ${formatNumber(messKetNoi)}
📈 $/Mess: ${formatCurrency(costPerMess)}
📈 $/Khách cho số: ${formatCurrency(costPerMessKetNoi)}
💰 Doanh số: ${formatCurrency(doanhSo)}
📊 TỔNG DS/CP: ${formatPercent(tongDsCp)}
🔄 Tỉ lệ chuyển đổi: ${formatPercent(conversionRate)}
🔄 Tỉ lệ chốt: ${formatPercent(closingRate)}`;
}

/**
 * Format phần tổng cộng
 * @param {Object} data 
 * @returns {string} 
 */
export function formatTotalSummary(data) {
  const { totalSpend, totalMess, totalMessKetNoi } = data;
  
  const avgCostPerMess = totalMess > 0 ? (totalSpend / totalMess) : 0;

  return `────────────────
📊 <b>TỔNG CỘNG</b>
💰 Tổng CPQC: ${formatCurrency(totalSpend)}
💬 Tổng Mess: ${formatNumber(totalMess)}
📞 Tổng Khách cho số: ${formatNumber(totalMessKetNoi)}
📈 TB $/Mess: ${formatCurrency(avgCostPerMess)}`;
}

/**
 * Format toàn bộ báo cáo tháng
 * @param {Array} pagesData Danh sách dữ liệu từng page
 * @param {string} monthYear Tiêu đề tháng năm (VD: 03/2026)
 * @param {Object} totalData Dữ liệu tổng cộng
 * @returns {string}
 */
export function formatMonthlyReport(pagesData, monthYear, totalData) {
  let report = `📊 <b>BÁO CÁO TỔNG HỢP THÁNG ${monthYear}</b>\n\n`;
  
  for (const page of pagesData) {
    report += formatPageDetails(page) + '\n\n';
  }
  
  report += formatTotalSummary(totalData) + '\n\n';
  report += `📌 Nguồn: Facebook Ads`;
  
  return report;
}
