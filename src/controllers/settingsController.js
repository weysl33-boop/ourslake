const fs = require('fs').promises;
const path = require('path');
const { initializeSupabase } = require('../services/supabaseClient');

// In-memory store for environment variables (for production environments)
let memoryEnvVars = {};

// Initialize memory store with existing environment variables
function initializeMemoryEnvVars() {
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

  envVars.forEach(key => {
    if (process.env[key]) {
      memoryEnvVars[key] = process.env[key];
      console.log(`[Settings] Loaded ${key} from process.env`);
    }
  });
  
  console.log('[Settings] Memory environment variables initialized');
  console.log('[Settings] Available env vars:', Object.keys(memoryEnvVars));
}

// Initialize on module load
initializeMemoryEnvVars();

// Function to refresh memory store (useful for production)
function refreshMemoryEnvVars() {
  memoryEnvVars = {};
  initializeMemoryEnvVars();
}

// Get current environment settings
async function getSettingsHandler(req, res, next) {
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

    const settings = {};
    
    // Set default values
    const defaults = {
      'SUNO_API_BASE': 'https://api.sunoapi.org/api/v1',
      'SUNO_API_MODEL': 'V4',
      'ADMIN_USERNAME': 'murat',
      'ADMIN_PASSWORD': 'pass'
    };
    
    envVars.forEach(key => {
      // Check process.env first (for Vercel production), then memory store, then defaults
      const envValue = process.env[key];
      const memoryValue = memoryEnvVars[key];
      settings[key] = envValue || memoryValue || defaults[key] || '';
      
      // Debug logging for production
      if (process.env.VERCEL || process.env.NODE_ENV === 'production') {
        console.log(`[Settings] ${key}: env=${envValue ? 'SET' : 'NOT SET'}, memory=${memoryValue ? 'SET' : 'NOT SET'}, final=${settings[key] ? 'SET' : 'NOT SET'}`);
      }
    });

    return res.json({ data: settings });
  } catch (err) {
    return next(err);
  }
}

// Update environment settings
async function updateSettingsHandler(req, res, next) {
  try {
    const { settings } = req.body;
    
    if (!settings || typeof settings !== 'object') {
      return res.status(400).json({ error: 'Invalid settings data' });
    }

    // Validate required fields (admin credentials are optional with defaults)
    const requiredFields = ['SUNO_API_BASE', 'SUNO_API_KEY', 'SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'];
    const missingFields = requiredFields.filter(field => !settings[field] || settings[field].trim() === '');
    
    if (missingFields.length > 0) {
      return res.status(400).json({ 
        error: `Missing required fields: ${missingFields.join(', ')}` 
      });
    }

    // Validate URLs
    const urlFields = ['SUNO_API_BASE', 'PUBLIC_CALLBACK_BASE_URL', 'SUPABASE_URL', 'SUPABASE_DB_URL'];
    for (const field of urlFields) {
      if (settings[field] && settings[field].trim()) {
        try {
          new URL(settings[field]);
        } catch (err) {
          return res.status(400).json({ 
            error: `Invalid URL format for ${field}` 
          });
        }
      }
    }

    // Check if we're in a read-only environment (like Vercel)
    const isReadOnly = process.env.VERCEL || process.env.NODE_ENV === 'production';
    
    if (isReadOnly) {
      // In production/read-only environments, only update process.env
      console.log('[Settings] Read-only environment detected, updating process.env only');
      
      Object.entries(settings).forEach(([key, value]) => {
        if (value && value.trim()) {
          process.env[key] = value.trim();
          memoryEnvVars[key] = value.trim(); // Store in memory for production
        }
      });
      
      // Reinitialize Supabase client with new environment variables
      if (settings.SUPABASE_URL || settings.SUPABASE_SERVICE_ROLE_KEY) {
        console.log('[Settings] Reinitializing Supabase client with new environment variables');
        initializeSupabase();
      }
      
      return res.json({ 
        success: true, 
        message: 'Settings updated in memory (read-only environment detected)',
        warning: 'In production, please set these as actual environment variables in your deployment platform',
        updatedFields: Object.keys(settings)
      });
    } else {
      // In development, update .env file
      await updateEnvFile(settings);

      // Update process.env for current session
      Object.entries(settings).forEach(([key, value]) => {
        if (value && value.trim()) {
          process.env[key] = value.trim();
          memoryEnvVars[key] = value.trim(); // Store in memory for consistency
        }
      });

      // Reinitialize Supabase client with new environment variables
      if (settings.SUPABASE_URL || settings.SUPABASE_SERVICE_ROLE_KEY) {
        console.log('[Settings] Reinitializing Supabase client with new environment variables');
        initializeSupabase();
      }

      return res.json({ 
        success: true, 
        message: 'Settings updated successfully',
        updatedFields: Object.keys(settings)
      });
    }
  } catch (err) {
    console.error('Error updating settings:', err);
    return next(err);
  }
}

// Helper function to update .env file
async function updateEnvFile(settings) {
  try {
    // Check if we're in a read-only environment
    const isReadOnly = process.env.VERCEL || process.env.NODE_ENV === 'production';
    
    if (isReadOnly) {
      console.log('[updateEnvFile] Read-only environment detected, skipping file write');
      return; // Skip file operations in read-only environments
    }
    
    const envPath = path.join(process.cwd(), '.env');
    
    // Read existing .env file
    let envContent = '';
    try {
      envContent = await fs.readFile(envPath, 'utf8');
    } catch (err) {
      // File doesn't exist, create new one
      envContent = '';
    }

    // Parse existing environment variables
    const envLines = envContent.split('\n');
    const existingVars = new Map();
    
    envLines.forEach(line => {
      const trimmedLine = line.trim();
      if (trimmedLine && !trimmedLine.startsWith('#')) {
        const equalIndex = trimmedLine.indexOf('=');
        if (equalIndex > 0) {
          const key = trimmedLine.substring(0, equalIndex).trim();
          const value = trimmedLine.substring(equalIndex + 1).trim();
          existingVars.set(key, value);
        }
      }
    });

    // Update with new settings
    Object.entries(settings).forEach(([key, value]) => {
      if (value && value.trim()) {
        existingVars.set(key, value.trim());
      }
    });

    // Write back to .env file
    const newEnvContent = Array.from(existingVars.entries())
      .map(([key, value]) => `${key}=${value}`)
      .join('\n') + '\n';

    await fs.writeFile(envPath, newEnvContent, 'utf8');
    
    console.log('Environment file updated successfully');
  } catch (err) {
    console.error('Error updating .env file:', err);
    
    // If it's a read-only file system error, don't throw
    if (err.code === 'EROFS' || err.code === 'EACCES') {
      console.log('[updateEnvFile] Read-only file system detected, skipping file write');
      return;
    }
    
    throw new Error('Failed to update environment file');
  }
}

// Debug endpoint to check environment variables
async function debugEnvHandler(req, res, next) {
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

    const debug = {
      environment: {
        NODE_ENV: process.env.NODE_ENV,
        VERCEL: process.env.VERCEL,
        VERCEL_ENV: process.env.VERCEL_ENV
      },
      variables: {},
      memoryStore: memoryEnvVars
    };

    envVars.forEach(key => {
      debug.variables[key] = {
        inProcessEnv: !!process.env[key],
        inMemoryStore: !!memoryEnvVars[key],
        value: process.env[key] ? 'SET' : 'NOT SET',
        memoryValue: memoryEnvVars[key] ? 'SET' : 'NOT SET'
      };
    });

    return res.json({ data: debug });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getSettingsHandler,
  updateSettingsHandler,
  debugEnvHandler,
  refreshMemoryEnvVars
};
