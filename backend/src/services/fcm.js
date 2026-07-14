/**
 * Firebase Cloud Messaging service.
 * 
 * Stub implementation — logs to console in development.
 * Replace with actual FCM HTTP v1 API calls when FCM_SERVER_KEY is configured.
 * 
 * FCM HTTP v1 API: POST https://fcm.googleapis.com/v1/projects/{project}/messages:send
 * Legacy API: POST https://fcm.googleapis.com/fcm/send
 */

const FCM_SERVER_KEY = process.env.FCM_SERVER_KEY;

async function sendFCM(fcmToken, data) {
  if (!FCM_SERVER_KEY || FCM_SERVER_KEY === 'your-fcm-server-key-here') {
    console.log('[FCM STUB] Would send to token:', fcmToken.substring(0, 20) + '...');
    console.log('[FCM STUB] Data:', JSON.stringify(data));
    return { success: true, stub: true };
  }

  // Real FCM send using Legacy HTTP API
  const response = await fetch('https://fcm.googleapis.com/fcm/send', {
    method: 'POST',
    headers: {
      'Authorization': `key=${FCM_SERVER_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      to: fcmToken,
      priority: 'high',
      data: data
    })
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`FCM send failed: ${response.status} ${body}`);
  }

  return response.json();
}

module.exports = { sendFCM };
