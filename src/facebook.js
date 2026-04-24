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
  
  // Xác định tên Page, nếu là page 835697369637417 thì hardcode tên cho đẹp, nếu không cứ để ID
  let pageName = 'CRM';
  if (pageId === '835697369637417') {
    pageName = 'Page 4 Giải pháp';
  } else if (pageId) {
    pageName = `Page ${pageId}`;
  }

  try {
    // 1. Lấy danh sách tất cả Campaign đang hoạt động
    console.log(`[Facebook API] Lấy danh sách Campaign ACTIVE từ tài khoản ${adAccountId}...`);
    const campaignsUrl = `https://graph.facebook.com/v25.0/${adAccountId}/campaigns`;
    const campaignsResponse = await axios.get(campaignsUrl, {
      params: {
        fields: 'id,name',
        effective_status: '["ACTIVE"]',
        access_token: accessToken,
      },
    });

    const campaigns = campaignsResponse.data.data || [];
    console.log(`[Facebook API] Tìm thấy ${campaigns.length} Campaign đang hoạt động.`);

    if (campaigns.length === 0) {
      return { spend: 0, messagingStarted: 0, lead: 0, pageName };
    }

    // 2 & 3. Với mỗi Campaign, lấy danh sách Ad đang hoạt động
    for (const campaign of campaigns) {
      console.log(`[Facebook API] Đang lấy Ads cho Campaign: ${campaign.name} (${campaign.id})`);
      const adsUrl = `https://graph.facebook.com/v25.0/${adAccountId}/ads`;
      
      const filteringStr = JSON.stringify([{
        "field": "campaign.id",
        "operator": "IN",
        "value": [campaign.id]
      }]);

      const adsResponse = await axios.get(adsUrl, {
        params: {
          fields: 'id,name,creative{object_story_id}',
          effective_status: '["ACTIVE"]',
          filtering: filteringStr,
          access_token: accessToken,
        },
      });

      const ads = adsResponse.data.data || [];
      
      if (ads.length === 0) {
        console.log(`[Facebook API] -> Bỏ qua Campaign này vì không có Ad nào ACTIVE.`);
        continue;
      }

      // 4. Lọc Ad thuộc Page và lấy Insights
      for (const ad of ads) {
        // Kiểm tra xem Ad có thuộc Page ID cần tìm hay không
        // Nếu pageId trống thì lấy hết tất cả các Ad
        if (pageId) {
          const objectStoryId = ad.creative?.object_story_id;
          if (!objectStoryId || !objectStoryId.startsWith(`${pageId}_`)) {
            // Bỏ qua Ad nếu không thuộc Page ID này
            continue;
          }
        }

        console.log(`[Facebook API] -> Đang lấy Insights cho Ad hợp lệ: ${ad.name} (${ad.id})`);
        
        const insightsUrl = `https://graph.facebook.com/v25.0/${ad.id}/insights`;
        
        try {
          const insightsResponse = await axios.get(insightsUrl, {
            params: {
              fields: 'spend,actions{action_type,value}',
              date_preset: 'yesterday',
              access_token: accessToken,
            },
          });

          const insightData = insightsResponse.data.data?.[0];

          if (insightData) {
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
        } catch (insightErr) {
          console.warn(`[Facebook API] -> Lỗi khi lấy Insights cho Ad ${ad.id}:`, insightErr.response?.data || insightErr.message);
          // Vẫn tiếp tục chạy với các ad khác
        }

        // Tình huống: Rate limit -> Chạy tuần tự, delay 0.5s giữa các request
        await delay(500);
      }
    }

    return { 
      spend: totalSpend, 
      messagingStarted: totalMessagingStarted, 
      lead: totalLead, 
      pageName 
    };

  } catch (error) {
    console.error('Lỗi khi xử lý dữ liệu từ Facebook API:', error.response?.data || error.message);
    // Trả về số liệu bằng 0 nếu lỗi toàn cục, vẫn giữ tên page
    return { spend: 0, messagingStarted: 0, lead: 0, pageName };
  }
}
