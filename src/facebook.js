import axios from 'axios';

// Hàm hỗ trợ delay
const delay = ms => new Promise(res => setTimeout(res, ms));

/**
 * Lấy dữ liệu tổng hợp từ tất cả các quảng cáo đang hoạt động của một Page
 * @param {string} pageId ID của Fanpage cần lọc
 * @param {string} accessToken Facebook Access Token
 * @param {string} adAccountId ID của Tài khoản quảng cáo (VD: act_123456789)
 * @returns {Promise<{spend: number, messagingStarted: number, lead: number, pageName: string}>}
 */
export async function getFacebookData(pageId, accessToken, adAccountId) {
  let totalSpend = 0;
  let totalMessagingStarted = 0;
  let totalLead = 0;
  
  let pageName = 'CRM';
  if (pageId === '835697369637417') {
    pageName = 'Page 4 Giải pháp';
  } else if (pageId) {
    pageName = `Page ${pageId}`;
  }

  try {
    // 1. Lấy Insights của toàn bộ tài khoản ở cấp độ Ad cho ngày hôm qua
    // Bằng cách này, ta lấy được toàn bộ Ad CÓ TIÊU TIỀN, bất kể trạng thái hiện tại là ACTIVE, PAUSED, DELETED hay ARCHIVED
    console.log(`[Facebook API] Lấy Insights cấp độ Ad từ tài khoản ${adAccountId}...`);
    const insightsUrl = `https://graph.facebook.com/v25.0/${adAccountId}/insights`;
    const insightsResponse = await axios.get(insightsUrl, {
      params: {
        level: 'ad',
        fields: 'ad_id,spend,actions',
        date_preset: 'yesterday',
        limit: 1000,
        access_token: accessToken,
      },
    });

    const insights = insightsResponse.data.data || [];
    console.log(`[Facebook API] Tìm thấy ${insights.length} Ad có phát sinh chi phí hôm qua.`);

    if (insights.length === 0) {
      return { spend: 0, messagingStarted: 0, lead: 0, pageName };
    }

    // 2. Lọc theo Page ID nếu có
    let validAdIds = new Set(insights.map(i => i.ad_id));
    if (pageId) {
      console.log(`[Facebook API] Đang lọc các Ads thuộc Page ${pageId}...`);
      const adIdsStr = Array.from(validAdIds).join(',');
      
      // Gọi API một lần duy nhất để lấy thông tin creative của tất cả các Ads này
      const adsResponse = await axios.get(`https://graph.facebook.com/v25.0/`, {
        params: {
          ids: adIdsStr,
          fields: 'creative{object_story_id}',
          access_token: accessToken,
        }
      });
      
      validAdIds = new Set();
      const adsData = adsResponse.data || {};
      for (const [id, ad] of Object.entries(adsData)) {
        const objectStoryId = ad.creative?.object_story_id;
        if (objectStoryId && objectStoryId.startsWith(`${pageId}_`)) {
          validAdIds.add(id);
        }
      }
      console.log(`[Facebook API] Có ${validAdIds.size} Ad hợp lệ thuộc Page ${pageId}.`);
    }

    // 3. Tổng hợp chi phí và tin nhắn
    for (const insightData of insights) {
      if (!validAdIds.has(insightData.ad_id)) continue;

      const adSpend = parseFloat(insightData.spend) || 0;
      let adMessagingStarted = 0;
      let adLead = 0;

      if (insightData.actions && Array.isArray(insightData.actions)) {
        insightData.actions.forEach(action => {
          if (action.action_type === 'onsite_conversion.messaging_conversation_started_7d') {
            adMessagingStarted = parseInt(action.value, 10) || 0;
          }
          if (action.action_type === 'onsite_conversion.lead') {
            adLead = parseInt(action.value, 10) || 0;
          }
        });
      }

      totalSpend += adSpend;
      totalMessagingStarted += adMessagingStarted;
      totalLead += adLead;
    }

    totalSpend = totalSpend * 1.1;

    return { 
      spend: totalSpend, 
      messagingStarted: totalMessagingStarted, 
      lead: totalLead, 
      pageName 
    };

  } catch (error) {
    console.error('Lỗi khi xử lý dữ liệu từ Facebook API:', error.response?.data || error.message);
    return { spend: 0, messagingStarted: 0, lead: 0, pageName };
  }
}

/**
 * Lấy dữ liệu tổng hợp từ tất cả các quảng cáo đang hoạt động của một Page theo khoảng thời gian
 * @param {string} pageId ID của Fanpage cần lọc
 * @param {string} accessToken Facebook Access Token
 * @param {string} adAccountId ID của Tài khoản quảng cáo (VD: act_123456789)
 * @param {string} since Ngày bắt đầu định dạng YYYY-MM-DD
 * @param {string} until Ngày kết thúc định dạng YYYY-MM-DD
 * @returns {Promise<{spend: number, messagingStarted: number, lead: number, pageName: string}>}
 */
export async function getFacebookDataByDateRange(pageId, accessToken, adAccountId, since, until) {
  let totalSpend = 0;
  let totalMessagingStarted = 0;
  let totalLead = 0;
  
  let pageName = 'CRM';
  if (pageId === '835697369637417') {
    pageName = 'Page 4 Giải pháp';
  } else if (pageId) {
    pageName = `Page ${pageId}`;
  }

  try {
    console.log(`[Facebook API] Lấy Insights cấp độ Ad từ tài khoản ${adAccountId} cho tháng...`);
    const insightsUrl = `https://graph.facebook.com/v25.0/${adAccountId}/insights`;
    const insightsResponse = await axios.get(insightsUrl, {
      params: {
        level: 'ad',
        fields: 'ad_id,spend,actions',
        time_range: JSON.stringify({ since, until }),
        limit: 1000,
        access_token: accessToken,
      },
    });

    const insights = insightsResponse.data.data || [];
    console.log(`[Facebook API] Tìm thấy ${insights.length} Ad có phát sinh chi phí trong tháng.`);

    if (insights.length === 0) {
      return { spend: 0, messagingStarted: 0, lead: 0, pageName };
    }

    // Lọc theo Page ID nếu có
    let validAdIds = new Set(insights.map(i => i.ad_id));
    if (pageId) {
      const adIdsStr = Array.from(validAdIds).join(',');
      const adsResponse = await axios.get(`https://graph.facebook.com/v25.0/`, {
        params: {
          ids: adIdsStr,
          fields: 'creative{object_story_id}',
          access_token: accessToken,
        }
      });
      
      validAdIds = new Set();
      const adsData = adsResponse.data || {};
      for (const [id, ad] of Object.entries(adsData)) {
        const objectStoryId = ad.creative?.object_story_id;
        if (objectStoryId && objectStoryId.startsWith(`${pageId}_`)) {
          validAdIds.add(id);
        }
      }
    }

    for (const insightData of insights) {
      if (!validAdIds.has(insightData.ad_id)) continue;

      const adSpend = parseFloat(insightData.spend) || 0;
      let adMessagingStarted = 0;
      let adLead = 0;

      if (insightData.actions && Array.isArray(insightData.actions)) {
        insightData.actions.forEach(action => {
          if (action.action_type === 'onsite_conversion.messaging_conversation_started_7d') {
            adMessagingStarted = parseInt(action.value, 10) || 0;
          }
          if (action.action_type === 'onsite_conversion.lead') {
            adLead = parseInt(action.value, 10) || 0;
          }
        });
      }

      totalSpend += adSpend;
      totalMessagingStarted += adMessagingStarted;
      totalLead += adLead;
    }

    totalSpend = totalSpend * 1.1;

    return { 
      spend: totalSpend, 
      messagingStarted: totalMessagingStarted, 
      lead: totalLead, 
      pageName 
    };

  } catch (error) {
    console.error('Lỗi khi xử lý dữ liệu từ Facebook API:', error.response?.data || error.message);
    return { spend: 0, messagingStarted: 0, lead: 0, pageName };
  }
}
