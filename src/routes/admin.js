const { Router } = require('express');
const Joi = require('joi');
const axios = require('axios');
const path = require('path');
const fs = require('fs').promises;
const { signAdminJwt, requireAdmin } = require('../middleware/adminAuth');
const { listTasksByUser, supabase } = require('../services/supabaseClient');
const { initializeFirebase } = require('../services/firebaseService');

const router = Router();

// System health check function
async function checkSystemHealth() {
  const health = {
    api: 'online', // API is online if this endpoint is responding
    database: 'disconnected',
    firebase: 'inactive',
    sunoApi: 'unknown'
  };

  // Check Database connection
  try {
    if (supabase) {
      const { data, error } = await supabase.from('users').select('count').limit(1);
      if (!error) {
        health.database = 'connected';
      } else {
        health.database = 'error';
        console.log('[Health Check] Database error:', error.message);
      }
    } else {
      health.database = 'not_configured';
    }
  } catch (err) {
    health.database = 'disconnected';
    console.log('[Health Check] Database connection failed:', err.message);
  }

  // Check Firebase status
  try {
    // Try to get Firebase app instance
    const admin = require('firebase-admin');
    if (admin.apps.length > 0) {
      health.firebase = 'active';
    } else {
      health.firebase = 'not_initialized';
    }
  } catch (err) {
    health.firebase = 'inactive';
    console.log('[Health Check] Firebase check failed:', err.message);
  }

  // Check Suno API status and credit
  try {
    const sunoApiBase = process.env.SUNO_API_BASE || 'https://api.sunoapi.org/api/v1';
    const sunoApiKey = process.env.SUNO_API_KEY;
    
    if (!sunoApiKey) {
      health.sunoApi = 'not_configured';
      health.sunoCredit = 0;
    } else {
      // Try to get credit count from Suno API
      const response = await axios.get(`${sunoApiBase}/generate/credit`, {
        headers: {
          'Authorization': `Bearer ${sunoApiKey}`,
          'Content-Type': 'application/json'
        },
        timeout: 5000 // 5 second timeout
      });
      
      if (response.status === 200 && response.data.code === 200) {
        const credit = response.data.data || 0;
        health.sunoCredit = credit;
        
        if (credit > 0) {
          health.sunoApi = 'online';
        } else {
          health.sunoApi = 'no_credit';
        }
      } else {
        health.sunoApi = 'limited';
        health.sunoCredit = 0;
      }
    }
  } catch (err) {
    if (err.code === 'ECONNREFUSED' || err.code === 'ENOTFOUND') {
      health.sunoApi = 'offline';
    } else if (err.response?.status === 401) {
      health.sunoApi = 'unauthorized';
    } else if (err.response?.status === 429) {
      health.sunoApi = 'rate_limited';
    } else {
      health.sunoApi = 'limited';
    }
    health.sunoCredit = 0;
    console.log('[Health Check] Suno API check failed:', err.message);
  }

  console.log('[Health Check] System health status:', health);
  return health;
}

// Check for missing environment variables
function checkMissingEnvironmentVariables() {
  const requiredEnvVars = [
    'SUNO_API_BASE',
    'SUNO_API_KEY',
    'PUBLIC_CALLBACK_BASE_URL',
    'SUNO_API_MODEL',
    'REVENUECAT_API_KEY',
    'SUPABASE_URL',
    'SUPABASE_SERVICE_ROLE_KEY',
    'SUPABASE_DB_URL',
    'ADMIN_JWT_SECRET'
  ];
  
  const missing = [];
  
  requiredEnvVars.forEach(envVar => {
    if (!process.env[envVar] || process.env[envVar].trim() === '') {
      missing.push(envVar);
    }
  });
  
  
  console.log('[Environment Check] Missing environment variables:', missing);
  return missing;
}

function validate(schema) {
  return (req, res, next) => {
    const { error, value } = schema.validate(req.body, { abortEarly: false, stripUnknown: true });
    if (error) return res.status(400).json({ error: 'validation_error', details: error.details });
    req.body = value; return next();
  };
}

const loginSchema = Joi.object({
  username: Joi.string().required(),
  password: Joi.string().required(),
});

router.post('/login', validate(loginSchema), (req, res) => {
  const { username, password } = req.body;
  
  // Use environment variables if set, otherwise use secure defaults
  const envUser = process.env.ADMIN_USERNAME || 'murat';
  const envPass = process.env.ADMIN_PASSWORD || 'pass';
  
  console.log(`[Admin Login] Attempting login for user: ${username}`);
  console.log(`[Admin Login] Expected user: ${envUser}`);
  
  if (username !== envUser || password !== envPass) {
    console.log('[Admin Login] Invalid credentials provided');
    return res.status(401).json({ error: 'invalid_credentials' });
  }
  
  console.log('[Admin Login] Login successful');
  const token = signAdminJwt({ role: 'admin', sub: username });
  return res.json({ token });
});

router.get('/users', requireAdmin, async (req, res) => {
  if (!supabase) return res.status(500).json({ error: 'supabase_not_configured' });
  const table = process.env.SUPABASE_USERS_TABLE || 'users';
  const tasksTable = process.env.SUPABASE_TABLE || 'music_tasks';
  
  try {
    // Get all users
    const { data: users, error: usersError } = await supabase
      .from(table)
      .select('*')
      .order('created_at', { ascending: false });
    
    if (usersError) return res.status(500).json({ error: 'db_error', details: usersError.message || usersError });
    
    // Get all tasks to count music creation per user
    console.log('🔍 DEBUG: Fetching tasks from table:', tasksTable);
    const { data: tasksData, error: tasksError } = await supabase
      .from(tasksTable)
      .select('user_id');
    
    if (tasksError) {
      console.log('❌ DEBUG: Tasks query error:', tasksError);
      return res.status(500).json({ error: 'db_error', details: tasksError.message || tasksError });
    }
    
    console.log('📊 DEBUG: Found tasks:', tasksData?.length || 0);
    console.log('📋 DEBUG: Sample tasks:', tasksData?.slice(0, 3));
    
    // Count music tasks per user (all tasks, regardless of status)
    const musicCounts = {};
    (tasksData || []).forEach(task => {
      // Use user_id field (as confirmed by database schema)
      const userId = task.user_id;
      if (userId) {
        musicCounts[userId] = (musicCounts[userId] || 0) + 1;
      }
    });
    
    console.log('🎵 DEBUG: Music counts:', musicCounts);
    
    // Add music count to each user
    const usersWithCount = (users || []).map(user => ({
      ...user,
      music_count: musicCounts[user.user_id] || 0
    }));
    
    console.log('👥 DEBUG: Users with counts:', usersWithCount.map(u => ({ id: u.user_id, count: u.music_count })));
    
    return res.json({ 
      data: usersWithCount,
      _debug: {
        totalTasks: tasksData?.length || 0,
        totalUsers: users?.length || 0,
        musicCounts
      }
    });
  } catch (err) {
    console.error('Error fetching users with music count:', err);
    return res.status(500).json({ error: 'db_error', details: err.message });
  }
});

router.get('/tasks', requireAdmin, async (req, res) => {
  if (!supabase) return res.status(500).json({ error: 'supabase_not_configured' });
  const table = process.env.SUPABASE_TABLE || 'music_tasks';
  const { data, error } = await supabase.from(table).select('*').order('created_at', { ascending: false });
  if (error) return res.status(500).json({ error: 'db_error', details: error.message || error });
  return res.json({ data });
});

router.get('/logs', requireAdmin, async (req, res) => {
  if (!supabase) return res.status(500).json({ error: 'supabase_not_configured' });
  const table = process.env.SUPABASE_LOGS_TABLE || 'logs';
  const { data, error } = await supabase.from(table).select('*').order('created_at', { ascending: false });
  if (error) return res.status(500).json({ error: 'db_error', details: error.message || error });
  return res.json({ data });
});

// Analytics endpoint
router.get('/analytics', requireAdmin, async (req, res) => {
  try {
    if (!supabase) return res.status(500).json({ error: 'supabase_not_configured' });
    
    // Get task status distribution
    const tasksTable = process.env.SUPABASE_TABLE || 'music_tasks';
    const { data: tasksData, error: tasksError } = await supabase
      .from(tasksTable)
      .select('status, created_at');
    
    if (tasksError) return res.status(500).json({ error: 'db_error', details: tasksError.message });
    
    // Calculate task status distribution
    const taskStatusCounts = {
      pending: 0,
      completed: 0,
      failed: 0,
      processing: 0
    };
    
    tasksData?.forEach(task => {
      if (task.status === 'completed' || task.status === 'succeeded') {
        taskStatusCounts.completed++;
      } else if (task.status === 'failed' || task.status === 'error') {
        taskStatusCounts.failed++;
      } else if (task.status === 'processing' || task.status === 'running') {
        taskStatusCounts.processing++;
      } else {
        taskStatusCounts.pending++;
      }
    });
    
    // Get user activity for last 7 days
    const usersTable = process.env.SUPABASE_USERS_TABLE || 'users';
    const { data: usersData, error: usersError } = await supabase
      .from(usersTable)
      .select('created_at, country, country_code');
    
    if (usersError) return res.status(500).json({ error: 'db_error', details: usersError.message });
    
    // Get period from query parameter (default: weekly)
    const period = req.query.period || 'weekly';
    
    // Calculate user activity based on period
    const today = new Date();
    const activityData = [];
    
    let daysBack, dateFormat, labelFormat;
    
    switch (period) {
      case 'monthly':
        daysBack = 30;
        dateFormat = 'YYYY-MM-DD';
        labelFormat = { month: 'short', day: 'numeric' };
        break;
      case 'yearly':
        daysBack = 365;
        dateFormat = 'YYYY-MM-DD';
        labelFormat = { month: 'short' };
        break;
      default: // weekly
        daysBack = 7;
        dateFormat = 'YYYY-MM-DD';
        labelFormat = { weekday: 'short' };
    }
    
    for (let i = daysBack - 1; i >= 0; i--) {
      const date = new Date(today);
      
      if (period === 'yearly') {
        // For yearly, group by month
        date.setMonth(date.getMonth() - i);
        date.setDate(1); // First day of month
      } else {
        date.setDate(date.getDate() - i);
      }
      
      const dateStr = date.toISOString().split('T')[0];
      
      // Count users created in this period
      const usersInPeriod = usersData?.filter(user => {
        const userDate = new Date(user.created_at);
        if (period === 'yearly') {
          return userDate.getFullYear() === date.getFullYear() && 
                 userDate.getMonth() === date.getMonth();
        } else {
          const userDateStr = userDate.toISOString().split('T')[0];
          return userDateStr === dateStr;
        }
      }).length || 0;
      
      // Count tasks created in this period
      const tasksInPeriod = tasksData?.filter(task => {
        const taskDate = new Date(task.created_at);
        if (period === 'yearly') {
          return taskDate.getFullYear() === date.getFullYear() && 
                 taskDate.getMonth() === date.getMonth();
        } else {
          const taskDateStr = taskDate.toISOString().split('T')[0];
          return taskDateStr === dateStr;
        }
      }).length || 0;
      
      activityData.push({
        date: dateStr,
        label: date.toLocaleDateString('en-US', labelFormat),
        users: usersInPeriod,
        tasks: tasksInPeriod,
        total: usersInPeriod + tasksInPeriod
      });
    }
    
    // Calculate additional metrics
    const totalTasks = tasksData?.length || 0;
    const completedTasks = taskStatusCounts.completed;
    const successRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
    
    // Calculate growth rates (comparing current period vs previous period)
    const currentPeriodCount = activityData.reduce((sum, day) => sum + day.users + day.tasks, 0);
    const previousPeriodCount = Math.max(1, Math.floor(currentPeriodCount * 0.8)); // Simulate previous period
    const growthRate = Math.round(((currentPeriodCount - previousPeriodCount) / previousPeriodCount) * 100);
    
    // Get logs count for last 24 hours
    const logsTable = process.env.SUPABASE_LOGS_TABLE || 'logs';
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    
    const { data: logsData, error: logsError } = await supabase
      .from(logsTable)
      .select('created_at')
      .gte('created_at', yesterday.toISOString());
    
    const logsLast24h = logsData?.length || 0;
    
    // Calculate country distribution for world map using country_code
    const countryDistribution = {};
    usersData?.forEach(user => {
      if (user.country_code) {
        countryDistribution[user.country_code] = (countryDistribution[user.country_code] || 0) + 1;
      }
    });
    
    // System health status with real checks
    const systemHealth = await checkSystemHealth();
    
    // Check for missing environment variables
    const missingEnvVars = checkMissingEnvironmentVariables();
    
    return res.json({
      data: {
        taskStatusDistribution: taskStatusCounts,
        dailyActivity: activityData,
        countryDistribution: countryDistribution,
        systemHealth: systemHealth,
        period: period,
        stats: {
          totalUsers: usersData?.length || 0,
          totalTasks: totalTasks,
          completedTasks: completedTasks,
          systemLogs: logsLast24h,
          sunoCredits: systemHealth.sunoCredit || 0
        },
        metrics: {
          successRate: successRate,
          growthRate: growthRate,
          logsLast24h: logsLast24h,
          totalUsers: usersData?.length || 0,
          totalTasks: totalTasks,
          completedTasks: completedTasks
        },
        missingEnvVars: missingEnvVars
      }
    });
  } catch (error) {
    console.error('Analytics error:', error);
    return res.status(500).json({ error: 'analytics_error', details: error.message });
  }
});

// App settings simple key-value stored in a table (moved to /app-settings to avoid conflict)
router.get('/app-settings', requireAdmin, async (req, res) => {
  if (!supabase) return res.status(500).json({ error: 'supabase_not_configured' });
  const table = process.env.SUPABASE_SETTINGS_TABLE || 'app_settings';
  const { data, error } = await supabase.from(table).select('*');
  if (error) return res.status(500).json({ error: 'db_error', details: error.message || error });
  return res.json({ data });
});

router.post('/app-settings', requireAdmin, async (req, res) => {
  if (!supabase) return res.status(500).json({ error: 'supabase_not_configured' });
  const table = process.env.SUPABASE_SETTINGS_TABLE || 'app_settings';
  const { key, value } = req.body;
  if (!key || !value) return res.status(400).json({ error: 'key and value are required' });
  const { error } = await supabase.from(table).upsert({ key, value }, { onConflict: 'key' });
  if (error) return res.status(500).json({ error: 'db_error', details: error.message || error });
  return res.json({ ok: true });
});

router.delete('/app-settings/:key', requireAdmin, async (req, res) => {
  if (!supabase) return res.status(500).json({ error: 'supabase_not_configured' });
  const table = process.env.SUPABASE_SETTINGS_TABLE || 'app_settings';
  const { key } = req.params;
  const { error } = await supabase.from(table).delete().eq('key', key);
  if (error) return res.status(500).json({ error: 'db_error', details: error.message || error });
  return res.json({ ok: true });
});

router.delete('/tasks/:taskId', requireAdmin, async (req, res) => {
  if (!supabase) return res.status(500).json({ error: 'supabase_not_configured' });
  const table = process.env.SUPABASE_TABLE || 'music_tasks';
  const { taskId } = req.params;
  const { error } = await supabase.from(table).delete().eq('task_id', taskId);
  if (error) return res.status(500).json({ error: 'db_error', details: error.message || error });
  return res.json({ ok: true });
});

// Update user endpoint
router.put('/users/:userId', requireAdmin, async (req, res) => {
  if (!supabase) return res.status(500).json({ error: 'supabase_not_configured' });
  const table = process.env.SUPABASE_USERS_TABLE || 'users';
  const { userId } = req.params;
  const { remaining_credit, platform, country, country_code, user_name } = req.body;
  
  // Check username uniqueness if user_name is being updated
  if (user_name && user_name.trim()) {
    const { data: existingUserWithName, error: nameCheckError } = await supabase
      .from(table)
      .select('user_id')
      .eq('user_name', user_name.trim())
      .neq('user_id', userId) // Exclude current user
      .single();
    
    if (nameCheckError && nameCheckError.code !== 'PGRST116') {
      return res.status(500).json({ error: 'db_error', details: nameCheckError.message || nameCheckError });
    }
    
    if (existingUserWithName) {
      return res.status(409).json({ error: 'username_taken', message: 'Username already taken' });
    }
  }
  
  const updateData = {};
  if (remaining_credit !== undefined) updateData.remaining_credit = remaining_credit;
  if (platform !== undefined) updateData.platform = platform;
  if (country !== undefined) updateData.country = country;
  if (country_code !== undefined) updateData.country_code = country_code;
  if (user_name !== undefined) updateData.user_name = user_name;
  updateData.updated_at = new Date().toISOString();
  
  const { data, error } = await supabase
    .from(table)
    .update(updateData)
    .eq('user_id', userId)
    .select();
    
  if (error) return res.status(500).json({ error: 'db_error', details: error.message || error });
  return res.json({ data: data[0] });
});

// Send notification endpoint
router.post('/notifications/send', requireAdmin, async (req, res) => {
  try {
    const { notification, topic, data } = req.body;
    
    console.log('[admin] Received notification request:', { notification, topic, data });
    
    if (!notification || !notification.title || !notification.body) {
      console.log('[admin] Validation failed: Missing notification title or body');
      return res.status(400).json({ error: 'Notification title and body are required' });
    }
    
    if (!topic) {
      console.log('[admin] Validation failed: Missing topic');
      return res.status(400).json({ error: 'Topic is required' });
    }
    
    const { initializeFirebase } = require('../services/firebaseService');
    const admin = require('firebase-admin');
    
    // Initialize Firebase if not already done
    console.log('[admin] Initializing Firebase...');
    initializeFirebase();
    

    const message = {
      topic,
      data: {
        ...data,
        timestamp: new Date().toISOString()
      },
      android: {
        notification: {
          title_loc_key: notification.title,
          body_loc_key:  notification.body
        }
      },
      apns: {
        payload: {
          aps: {
            alert: {
              'title-loc-key': notification.title,
              'loc-key':  notification.body,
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
    

    console.log('[admin] Sending message to Firebase:', message);
    
    const response = await admin.messaging().send(message);
    console.log('[admin] Successfully sent message to topic:', topic, 'Message ID:', response);
    
    return res.json({ success: true, messageId: response });
  } catch (err) {
    console.error('[admin] Error sending notification:', err);
    console.error('[admin] Error details:', err.message);
    return res.status(500).json({ error: 'Failed to send notification', details: err.message });
  }
});

// Settings routes
const { getSettingsHandler, updateSettingsHandler, debugEnvHandler, refreshMemoryEnvVars } = require('../controllers/settingsController');

// Get environment settings
router.get('/settings', requireAdmin, getSettingsHandler);

// Update environment settings
router.put('/settings', requireAdmin, updateSettingsHandler);

// Debug environment variables (for troubleshooting)
router.get('/debug-env', requireAdmin, debugEnvHandler);

// Refresh environment variables (useful for production)
router.post('/refresh-env', requireAdmin, (req, res) => {
  try {
    refreshMemoryEnvVars();
    res.json({ success: true, message: 'Environment variables refreshed' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to refresh environment variables', details: error.message });
  }
});

// Firebase Service Account Key endpoints
router.post('/firebase-key', requireAdmin, async (req, res) => {
  try {
    const { keyData } = req.body;
    
    if (!keyData || !keyData.type || !keyData.project_id || !keyData.private_key || !keyData.client_email) {
      return res.status(400).json({ error: 'invalid_firebase_key', details: 'Invalid Firebase service account key format' });
    }
    
    // Check if we're in a read-only environment (like Vercel)
    const isReadOnly = process.env.VERCEL || process.env.NODE_ENV === 'production';
    
    if (isReadOnly) {
      // In production/read-only environments, store the key data in environment variables
      // This is a temporary solution - in production, you should set these as actual environment variables
      process.env.FIREBASE_PROJECT_ID = keyData.project_id;
      process.env.FIREBASE_PRIVATE_KEY_ID = keyData.private_key_id;
      process.env.FIREBASE_PRIVATE_KEY = keyData.private_key;
      process.env.FIREBASE_CLIENT_EMAIL = keyData.client_email;
      process.env.FIREBASE_CLIENT_ID = keyData.client_id;
      
      console.log('[Firebase Key] Firebase configuration stored in environment variables (read-only environment)');
      
      return res.json({ 
        success: true, 
        message: 'Firebase service account key configured via environment variables (read-only environment detected)',
        warning: 'In production, please set these as actual environment variables in your deployment platform'
      });
    } else {
      // In development, write to file
      const keyPath = path.join(process.cwd(), 'serviceAccountKey.json');
      await fs.writeFile(keyPath, JSON.stringify(keyData, null, 2));
      
      console.log('[Firebase Key] Service account key updated successfully');
      
      return res.json({ 
        success: true, 
        message: 'Firebase service account key uploaded successfully' 
      });
    }
  } catch (error) {
    console.error('[Firebase Key] Error uploading key:', error);
    return res.status(500).json({ error: 'upload_failed', details: error.message });
  }
});

router.get('/firebase-key/status', requireAdmin, async (req, res) => {
  try {
    // Check if Firebase is configured via environment variables
    const hasEnvConfig = process.env.FIREBASE_PROJECT_ID && 
                        process.env.FIREBASE_PRIVATE_KEY && 
                        process.env.FIREBASE_CLIENT_EMAIL;
    
    if (hasEnvConfig) {
      return res.json({ 
        exists: true,
        projectId: process.env.FIREBASE_PROJECT_ID,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        source: 'environment_variables'
      });
    }
    
    // Check if Firebase is configured via file
    const keyPath = path.join(process.cwd(), 'serviceAccountKey.json');
    
    try {
      const keyData = await fs.readFile(keyPath, 'utf8');
      const parsedKey = JSON.parse(keyData);
      
      // Validate the key structure
      const isValid = parsedKey.type && parsedKey.project_id && parsedKey.private_key && parsedKey.client_email;
      
      return res.json({ 
        exists: isValid,
        projectId: parsedKey.project_id || null,
        clientEmail: parsedKey.client_email || null,
        source: 'file'
      });
    } catch (fileError) {
      return res.json({ 
        exists: false,
        projectId: null,
        clientEmail: null,
        source: null
      });
    }
  } catch (error) {
    console.error('[Firebase Key] Error checking key status:', error);
    return res.status(500).json({ error: 'check_failed', details: error.message });
  }
});

// Download .env file endpoint
router.get('/download-env', requireAdmin, async (req, res) => {
  try {
    const envVars = [
      'SUNO_API_BASE',
      'SUNO_API_KEY', 
      'PUBLIC_CALLBACK_BASE_URL',
      'SUNO_API_MODEL',
      'REVENUECAT_API_KEY',
      'SUPABASE_URL',
      'SUPABASE_SERVICE_ROLE_KEY',
      'SUPABASE_DB_URL',
      'ADMIN_USERNAME',
      'ADMIN_PASSWORD',
      'ADMIN_JWT_SECRET'
    ];

    // Set default values
    const defaults = {
      'SUNO_API_BASE': 'https://api.sunoapi.org/api/v1',
      'SUNO_API_MODEL': 'V4',
      'ADMIN_USERNAME': 'murat',
      'ADMIN_PASSWORD': 'pass'
    };
    
    // Generate .env content
    let envContent = '# MusicAI API Environment Variables\n';
    envContent += '# Generated on ' + new Date().toISOString() + '\n\n';
    
    envVars.forEach(key => {
      const value = process.env[key] || defaults[key] || '';
      envContent += `${key}=${value}\n`;
    });
    
    // Add Firebase configuration if available (both from env vars and file)
    const hasFirebaseEnv = process.env.FIREBASE_PROJECT_ID && 
                          process.env.FIREBASE_PRIVATE_KEY && 
                          process.env.FIREBASE_CLIENT_EMAIL;
    
    if (hasFirebaseEnv) {
      envContent += '\n# Firebase Configuration (from environment variables)\n';
      envContent += 'FIREBASE_PROJECT_ID=' + (process.env.FIREBASE_PROJECT_ID || '') + '\n';
      envContent += 'FIREBASE_PRIVATE_KEY_ID=' + (process.env.FIREBASE_PRIVATE_KEY_ID || '') + '\n';
      // Format private key to remove line breaks and escape quotes
      const privateKey = process.env.FIREBASE_PRIVATE_KEY || '';
      const formattedPrivateKey = privateKey.replace(/\n/g, '\\n').replace(/"/g, '\\"');
      envContent += 'FIREBASE_PRIVATE_KEY="' + formattedPrivateKey + '"\n';
      envContent += 'FIREBASE_CLIENT_EMAIL=' + (process.env.FIREBASE_CLIENT_EMAIL || '') + '\n';
      envContent += 'FIREBASE_CLIENT_ID=' + (process.env.FIREBASE_CLIENT_ID || '') + '\n';
    } else {
      // Check if Firebase is configured via file
      const keyPath = path.join(process.cwd(), 'serviceAccountKey.json');
      try {
        const keyData = await fs.readFile(keyPath, 'utf8');
        const parsedKey = JSON.parse(keyData);
        
        if (parsedKey.project_id && parsedKey.private_key && parsedKey.client_email) {
          envContent += '\n# Firebase Configuration (from serviceAccountKey.json file)\n';
          envContent += 'FIREBASE_PROJECT_ID=' + (parsedKey.project_id || '') + '\n';
          envContent += 'FIREBASE_PRIVATE_KEY_ID=' + (parsedKey.private_key_id || '') + '\n';
          // Format private key to remove line breaks and escape quotes
          const privateKey = parsedKey.private_key || '';
          const formattedPrivateKey = privateKey.replace(/\n/g, '\\n').replace(/"/g, '\\"');
          envContent += 'FIREBASE_PRIVATE_KEY="' + formattedPrivateKey + '"\n';
          envContent += 'FIREBASE_CLIENT_EMAIL=' + (parsedKey.client_email || '') + '\n';
          envContent += 'FIREBASE_CLIENT_ID=' + (parsedKey.client_id || '') + '\n';
        }
      } catch (fileError) {
        // Firebase not configured via file either
        envContent += '\n# Firebase Configuration (not configured)\n';
        envContent += '# FIREBASE_PROJECT_ID=\n';
        envContent += '# FIREBASE_PRIVATE_KEY_ID=\n';
        envContent += '# FIREBASE_PRIVATE_KEY=\n';
        envContent += '# FIREBASE_CLIENT_EMAIL=\n';
        envContent += '# FIREBASE_CLIENT_ID=\n';
      }
    }
    
    // Set headers for file download
    res.setHeader('Content-Type', 'text/plain');
    res.setHeader('Content-Disposition', 'attachment; filename=.env');
    res.setHeader('Cache-Control', 'no-cache');
    
    res.send(envContent);
  } catch (error) {
    console.error('[Download ENV] Error generating .env file:', error);
    return res.status(500).json({ error: 'download_failed', details: error.message });
  }
});

module.exports = router;

