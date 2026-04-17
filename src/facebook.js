import axios from 'axios';

/**
 * Lấy dữ liệu từ Facebook Marketing API
 * @param {string} adId ID của quảng cáo
 * @param {string} accessToken Facebook Access Token
 * @returns {Promise<{spend: number, messagingStarted: number, lead: number}>}
 */
export async function getFacebookData(adId, accessToken) {
  try {
    const url = `https://graph.facebook.com/v25.0/${adId}/insights`;
    const response = await axios.get(url, {
      params: {
        fields: 'spend,actions{action_type,value}',
        date_preset: 'yesterday',
        access_token: accessToken,
      },
    });

    const data = response.data.data?.[0];

    if (!data) {
      return { spend: 0, messagingStarted: 0, lead: 0 };
    }

    const spend = parseFloat(data.spend) || 0;
    
    let messagingStarted = 0;
    let lead = 0;

    if (data.actions && Array.isArray(data.actions)) {
      data.actions.forEach(action => {
        if (action.action_type === 'onsite_conversion.messaging_conversation_started_7d') {
          messagingStarted = parseInt(action.value, 10) || 0;
        }
        if (action.action_type === 'onsite_conversion.lead') {
          lead = parseInt(action.value, 10) || 0;
        }
      });
    }

    // Gọi thêm API lấy thông tin creative để bóc Page ID
    let pageName = 'CRM'; // Default name fallback
    try {
      const urlAd = `https://graph.facebook.com/v25.0/${adId}`;
      const responseAd = await axios.get(urlAd, {
        params: {
          fields: 'name,creative{object_story_id}',
          access_token: accessToken,
        }
      });
      const objectStoryId = responseAd.data?.creative?.object_story_id;
      if (objectStoryId) {
        // object_story_id thường có dạng {page_id}_{post_id}
        const pageId = objectStoryId.split('_')[0];
        
        // Map Page ID với Tên Page theo yêu cầu
        if (pageId === '835697369637417') {
          pageName = 'Page 4 Giải pháp';
        } else {
          // Fallback hiển thị ID nếu có page khác
          pageName = `Page ${pageId}`;
        }
      }
    } catch (err) {
      console.warn('Không thể lấy thông tin Page ID từ Ads:', err.response?.data || err.message);
    }

    return { spend, messagingStarted, lead, pageName };
  } catch (error) {
    console.error('Lỗi khi lấy dữ liệu từ Facebook:', error.response?.data || error.message);
    return { spend: 0, messagingStarted: 0, lead: 0, pageName: 'CRM' };
  }
}
