const admin = require('firebase-admin');
const path = require('path');
const fs = require('fs');

let firebaseApp = null;

// Initialize Firebase Admin SDK
function initializeFirebase() {
  if (firebaseApp) {
    return firebaseApp;
  }

  try {
    let serviceAccount = null;
    let projectId = null;

    // Method 1: Try to load from service account key JSON file
    const serviceAccountPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH || 
                              path.join(process.cwd(), 'serviceAccountKey.json');
    
    if (fs.existsSync(serviceAccountPath)) {
      try {
        const serviceAccountKey = JSON.parse(fs.readFileSync(serviceAccountPath, 'utf8'));
        serviceAccount = serviceAccountKey;
        projectId = serviceAccountKey.project_id;
        console.log('[firebase] Using service account key file:', serviceAccountPath);
      } catch (fileError) {
        console.warn('[firebase] Failed to read service account key file:', fileError.message);
      }
    }

    // Method 2: Fallback to environment variables
    if (!serviceAccount) {
      const envServiceAccount = {
        type: "service_account",
        project_id: process.env.FIREBASE_PROJECT_ID,
        private_key_id: process.env.FIREBASE_PRIVATE_KEY_ID,
        private_key: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
        client_email: process.env.FIREBASE_CLIENT_EMAIL,
        client_id: process.env.FIREBASE_CLIENT_ID,
        auth_uri: "https://accounts.google.com/o/oauth2/auth",
        token_uri: "https://oauth2.googleapis.com/token",
        auth_provider_x509_cert_url: "https://www.googleapis.com/oauth2/v1/certs",
        client_x509_cert_url: `https://www.googleapis.com/robot/v1/metadata/x509/${process.env.FIREBASE_CLIENT_EMAIL}`
      };

      if (envServiceAccount.project_id && envServiceAccount.private_key && envServiceAccount.client_email) {
        serviceAccount = envServiceAccount;
        projectId = envServiceAccount.project_id;
        console.log('[firebase] Using environment variables for Firebase configuration');
      }
    }

    // Check if we have valid configuration
    if (!serviceAccount || !serviceAccount.project_id || !serviceAccount.private_key || !serviceAccount.client_email) {
      console.warn('[firebase] Missing Firebase configuration. Push notifications disabled.');
      console.warn('[firebase] Please either:');
      console.warn('[firebase] 1. Place serviceAccountKey.json in the project root, or');
      console.warn('[firebase] 2. Set FIREBASE_SERVICE_ACCOUNT_PATH environment variable, or');
      console.warn('[firebase] 3. Set FIREBASE_PROJECT_ID, FIREBASE_PRIVATE_KEY, and FIREBASE_CLIENT_EMAIL environment variables');
      return null;
    }

    firebaseApp = admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
      projectId: projectId
    });

    console.log('[firebase] Firebase Admin SDK initialized successfully with project:', projectId);
    return firebaseApp;
  } catch (error) {
    console.error('[firebase] Failed to initialize Firebase Admin SDK:', error);
    return null;
  }
}

// Send notification to a specific topic (user_id)
async function sendNotificationToTopic(topic, title, body, data = {}) {
  try {
    if (!firebaseApp) {
      firebaseApp = initializeFirebase();
    }

    if (!firebaseApp) {
      throw new Error('Firebase not initialized');
    }

    const message = {
      topic,
      data: {
        ...data,
        timestamp: new Date().toISOString()
      },
      android: {
        notification: {
          title_loc_key: title,
          body_loc_key:  body
        }
      },
      apns: {
        payload: {
          aps: {
            alert: {
              'title-loc-key': title,
              'loc-key':  body,
              // Optional body localization:
              // 'title-loc-key': 'notification_music_ready_title',
              // 'title-loc-args': ['Murat'],
              // 'loc-key': 'notification_music_ready_body',
              // 'loc-args': ['Midnight Mix']
            },
            sound: 'default'
          }
        }
      }
    };


    const response = await admin.messaging().send(message);
    console.log('[firebase] Successfully sent message to topic:', topic, 'Message ID:', response);
    return { success: true, messageId: response };
  } catch (error) {
    console.error('[firebase] Error sending message to topic:', topic, error);
    return { success: false, error: error.message };
  }
}

// Send notification to all users (using topic "all")
async function sendNotificationToAll(title, body, data = {}) {
  try {
    if (!firebaseApp) {
      firebaseApp = initializeFirebase();
    }

    if (!firebaseApp) {
      throw new Error('Firebase not initialized');
    }

  
    const message = {
      topic,
      data: {
        ...data,
        timestamp: new Date().toISOString()
      },
      android: {
        notification: {
          title_loc_key: title,
          body_loc_key:  body
        }
      },
      apns: {
        payload: {
          aps: {
            alert: {
              'title-loc-key': title,
              'loc-key':  body,
              // Optional body localization:
              // 'title-loc-key': 'notification_music_ready_title',
              // 'title-loc-args': ['Murat'],
              // 'loc-key': 'notification_music_ready_body',
              // 'loc-args': ['Midnight Mix']
            },
            sound: 'default'
          }
        }
      }
    };

    const response = await admin.messaging().send(message);
    console.log('[firebase] Successfully sent message to all users via topic "all". Message ID:', response);
    return { success: true, messageId: response };
  } catch (error) {
    console.error('[firebase] Error sending message to all users:', error);
    return { success: false, error: error.message };
  }
}

// Send notification to multiple topics
async function sendNotificationToMultipleTopics(topics, title, body, data = {}) {
  try {
    if (!firebaseApp) {
      firebaseApp = initializeFirebase();
    }

    if (!firebaseApp) {
      throw new Error('Firebase not initialized');
    }

    const message = {
      topic: topics.join(' || '), // Firebase condition syntax
      data: {
        ...data,
        timestamp: new Date().toISOString()
      },
      android: {
        notification: {
          title_loc_key: title,
          body_loc_key:  body
        }
      },
      apns: {
        payload: {
          aps: {
            alert: {
              'title-loc-key': title,
              'loc-key':  body,
              // Optional body localization:
              // 'title-loc-key': 'notification_music_ready_title',
              // 'title-loc-args': ['Murat'],
              // 'loc-key': 'notification_music_ready_body',
              // 'loc-args': ['Midnight Mix']
            },
            sound: 'default'
          }
        }
      }
    };


    const response = await admin.messaging().send(message);
    console.log('[firebase] Successfully sent message to topics:', topics, 'Message ID:', response);
    return { success: true, messageId: response };
  } catch (error) {
    console.error('[firebase] Error sending message to topics:', topics, error);
    return { success: false, error: error.message };
  }
}

module.exports = {
  initializeFirebase,
  sendNotificationToTopic,
  sendNotificationToAll,
  sendNotificationToMultipleTopics
};
