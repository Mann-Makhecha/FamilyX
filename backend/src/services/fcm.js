/**
 * Firebase Cloud Messaging service using Firebase Admin SDK (HTTP v1).
 */
const admin = require('firebase-admin');
const path = require('path');
const fs = require('fs');

let initialized = false;

function initFirebase() {
  if (initialized) return;

  const serviceAccountPath = path.join(process.cwd(), 'service-account.json');
  if (fs.existsSync(serviceAccountPath)) {
    try {
      const serviceAccount = require(serviceAccountPath);
      admin.initializeApp({
        credential: admin.credential.cert(serviceAccount)
      });
      initialized = true;
      console.log('[FCM] Firebase Admin SDK initialized successfully.');
    } catch (e) {
      console.error('[FCM] Error initializing Firebase Admin SDK:', e);
    }
  } else {
    console.warn('[FCM] Warning: service-account.json not found in backend directory. Push notifications will be stubbed.');
  }
}

// Call once on startup
initFirebase();

async function sendFCM(fcmToken, data) {
  if (!initialized || fcmToken === 'dummy_fcm_token') {
    console.log('[FCM STUB] Would send to token:', fcmToken.substring(0, 20) + '...');
    console.log('[FCM STUB] Data:', JSON.stringify(data));
    return { success: true, stub: true };
  }

  // Real FCM send using Admin SDK (HTTP v1)
  const message = {
    token: fcmToken,
    data: data, // Must be string values only
    android: {
      priority: 'high'
    }
  };

  try {
    const response = await admin.messaging().send(message);
    return { success: true, response };
  } catch (error) {
    throw new Error(`FCM send failed: ${error.message}`);
  }
}

module.exports = { sendFCM };
