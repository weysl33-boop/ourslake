const { createClient } = require('@supabase/supabase-js');

let supabase = null;

function initializeSupabase() {
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    // eslint-disable-next-line no-console
    console.warn('[supabase] Missing SUPABASE_URL or SUPABASE_*_KEY envs. Database features disabled.');
    supabase = null;
    return null;
  }

  supabase = createClient(supabaseUrl, supabaseKey);
  console.log('[supabase] Client initialized successfully');
  return supabase;
}

// Initialize on module load
initializeSupabase();

async function upsertMusicTask({ userId, taskId, status, payload, style_enum }) {
  if (!supabase) return { error: 'supabase_not_configured' };
  const table = process.env.SUPABASE_TABLE || 'music_tasks';
  const { error } = await supabase.from(table).upsert({ user_id: userId, task_id: taskId, status, payload, style_enum }).eq('task_id', taskId);
  return { error };
}

async function updateMusicTaskResult({ taskId, status, result }) {
  if (!supabase) return { error: 'supabase_not_configured' };
  const table = process.env.SUPABASE_TABLE || 'music_tasks';
  const { error } = await supabase.from(table).update({ status, result }).eq('task_id', taskId);
  return { error };
}

async function listTasksByUser(userId) {
  if (!supabase) return { error: 'supabase_not_configured', data: [] };
  const table = process.env.SUPABASE_TABLE || 'music_tasks';
  const { data, error } = await supabase.from(table).select('*').eq('user_id', userId).order('created_at', { ascending: false });
  return { data: data || [], error };
}

async function upsertUser({ userId, user_name, remainingCredit, platform, country, countryCode }) {
  if (!supabase) return { error: 'supabase_not_configured' };
  const table = process.env.SUPABASE_USERS_TABLE || 'users';
  
  // Check if user_name is provided and validate uniqueness
  if (user_name && user_name.trim()) {
    const { data: existingUserWithName, error: nameCheckError } = await supabase
      .from(table)
      .select('user_id')
      .eq('user_name', user_name.trim())
      .neq('user_id', userId) // Exclude current user for updates
      .single();
    
    if (nameCheckError && nameCheckError.code !== 'PGRST116') {
      return { error: nameCheckError };
    }
    
    if (existingUserWithName) {
      return { error: { code: 'unique_violation', message: 'Username already taken' } };
    }
  }
  
  // Check if user already exists
  const { data: existingUser } = await supabase
    .from(table)
    .select('remaining_credit')
    .eq('user_id', userId)
    .single();
  
  if (existingUser) {
    // User exists - update only non-credit fields
    const updateData = {
      user_name: user_name || null,
      platform,
      country: country || null,
      country_code: countryCode || null,
      updated_at: new Date().toISOString()
    };
    
    const { error } = await supabase
      .from(table)
      .update(updateData)
      .eq('user_id', userId);
    
    return { error };
  } else {
    // User doesn't exist - create new user with all fields
    const insertData = {
      user_id: userId,
      user_name: user_name || null,
      remaining_credit: remainingCredit,
      platform,
      country: country || null,
      country_code: countryCode || null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    
    const { error } = await supabase
      .from(table)
      .insert(insertData);
    
    return { error };
  }
}

async function deleteUser({ userId }) {
  if (!supabase) return { error: 'supabase_not_configured' };
  const table = process.env.SUPABASE_USERS_TABLE || 'users';
  const { error } = await supabase.from(table).delete().eq('user_id', userId);
  return { error };
}

async function createLog({ userId, log, group }) {
  if (!supabase) return { error: 'supabase_not_configured' };
  const table = process.env.SUPABASE_LOGS_TABLE || 'logs';
  const { error } = await supabase.from(table).insert({ user_id: userId, log, group });
  return { error };
}

async function getLogsByUser(userId, limit = 100) {
  if (!supabase) return { error: 'supabase_not_configured', data: [] };
  const table = process.env.SUPABASE_LOGS_TABLE || 'logs';
  const { data, error } = await supabase
    .from(table)
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);
  return { data: data || [], error };
}

async function getAllLogs(limit = 1000) {
  if (!supabase) return { error: 'supabase_not_configured', data: [] };
  const table = process.env.SUPABASE_LOGS_TABLE || 'logs';
  const { data, error } = await supabase
    .from(table)
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);
  return { data: data || [], error };
}

async function getUser(userId) {
  if (!supabase) return { error: 'supabase_not_configured', data: null };
  const table = process.env.SUPABASE_USERS_TABLE || 'users';
  const { data, error } = await supabase
    .from(table)
    .select('*')
    .eq('user_id', userId)
    .single();
  return { data, error };
}

async function deductUserCredit(userId, creditAmount = 1) {
  if (!supabase) return { error: 'supabase_not_configured', data: null };
  const table = process.env.SUPABASE_USERS_TABLE || 'users';
  
  // First, get the current user to check if they have sufficient credits
  const { data: user, error: getUserError } = await supabase
    .from(table)
    .select('remaining_credit')
    .eq('user_id', userId)
    .single();
  
  if (getUserError) {
    return { error: getUserError, data: null };
  }
  
  if (!user) {
    return { error: { code: 'USER_NOT_FOUND', message: 'User not found' }, data: null };
  }
  
  const currentCredits = user.remaining_credit || 0;
  if (currentCredits < creditAmount) {
    return { error: { code: 'INSUFFICIENT_CREDITS', message: 'Insufficient credits' }, data: null };
  }
  
  // Deduct the credit
  const { data, error } = await supabase
    .from(table)
    .update({ 
      remaining_credit: currentCredits - creditAmount,
      updated_at: new Date().toISOString()
    })
    .eq('user_id', userId)
    .select('remaining_credit')
    .single();
  
  return { data, error };
}

async function getUserCredits(userId) {
  if (!supabase) return { error: 'supabase_not_configured', data: null };
  const table = process.env.SUPABASE_USERS_TABLE || 'users';
  const { data, error } = await supabase
    .from(table)
    .select('remaining_credit')
    .eq('user_id', userId)
    .single();
  return { data, error };
}

async function getAllSettings() {
  if (!supabase) return { error: 'supabase_not_configured', data: [] };
  const table = process.env.SUPABASE_SETTINGS_TABLE || 'app_settings';
  const { data, error } = await supabase
    .from(table)
    .select('key, value')
    .order('key');
  return { data: data || [], error };
}

async function getSetting(key) {
  if (!supabase) return { error: 'supabase_not_configured', data: null };
  const table = process.env.SUPABASE_SETTINGS_TABLE || 'app_settings';
  const { data, error } = await supabase
    .from(table)
    .select('key, value')
    .eq('key', key)
    .single();
  return { data, error };
}

async function upsertSetting(key, value) {
  if (!supabase) return { error: 'supabase_not_configured' };
  const table = process.env.SUPABASE_SETTINGS_TABLE || 'app_settings';
  const { error } = await supabase
    .from(table)
    .upsert({ 
      key, 
      value,
      updated_at: new Date().toISOString()
    }, { onConflict: 'key' });
  return { error };
}

async function deleteSetting(key) {
  if (!supabase) return { error: 'supabase_not_configured' };
  const table = process.env.SUPABASE_SETTINGS_TABLE || 'app_settings';
  const { error } = await supabase
    .from(table)
    .delete()
    .eq('key', key);
  return { error };
}

// Purchase verification functions
async function verifyPurchase(transactionId, productId, userId) {
  try {
    // 1. Check if transaction has already been processed
    const transactionExists = await checkTransactionExists(transactionId);
    if (transactionExists) {
      throw new Error('Transaction already processed');
    }
    
    // 2. Get product packages from settings
    const productSettings = await getSetting('product_packages');
    
    let packages = [];
    if (productSettings.data && productSettings.data.value) {
      try {
        packages = JSON.parse(productSettings.data.value);
      } catch (parseError) {
        console.error('[verifyPurchase] JSON parse error:', parseError);
        throw new Error('Invalid product packages data');
      }
    }
    
    // 3. Find the product in packages
    const product = packages.find(pkg => pkg.productId === productId);
    
    if (!product) {
      throw new Error('Product not found');
    }
    
    // 4. Verify transaction with RevenueCat
    const isValid = await verifyWithRevenueCat(transactionId);
    
    if (!isValid) {
      throw new Error('Invalid transaction');
    }
    
    // 5. Update user credits
    await addUserCredits(userId, product.credits);
    
    // 6. Record the transaction to prevent duplicates
    await recordTransaction(transactionId, userId, productId, product.credits);
    
    return {
      success: true,
      creditsAdded: product.credits,
      productId: product.productId,
      message: 'Credits updated successfully'
    };
  } catch (error) {
    console.error('Error verifying purchase:', error);
    throw error;
  }
}

async function verifyWithRevenueCat(transactionId) {
  try {
    // Check if RevenueCat API key is configured
    if (!process.env.REVENUECAT_API_KEY) {
      console.log('RevenueCat API key not configured, skipping verification');
      return false; // Don't allow transactions without proper verification
    }
    
    // For now, implement basic validation - in production, integrate with RevenueCat API
    // Basic validation: transactionId should be a valid format
    if (!transactionId || typeof transactionId !== 'string' || transactionId.length < 10) {
      console.log('Invalid transaction ID format:', transactionId);
      return false;
    }
    
    // TODO: Replace with actual RevenueCat API integration
    // Example RevenueCat API call:
    // const response = await fetch('https://api.revenuecat.com/v1/subscribers/verify', {
    //   method: 'POST',
    //   headers: {
    //     'Authorization': `Bearer ${process.env.REVENUECAT_API_KEY}`,
    //     'Content-Type': 'application/json'
    //   },
    //   body: JSON.stringify({
    //     transaction_id: transactionId
    //   })
    // });
    // const data = await response.json();
    // return data.valid === true;
    
    console.log(`Verifying transaction with RevenueCat: ${transactionId}`);
    
    // For now, simulate API call delay
    await new Promise(resolve => setTimeout(resolve, 100));
    
    // Basic validation - in production, replace with actual RevenueCat API call
    return true;
    
  } catch (error) {
    console.error('RevenueCat verification failed:', error);
    return false;
  }
}

async function checkTransactionExists(transactionId) {
  try {
    // Use app_settings table to store processed transactions
    const { data, error } = await getSetting('processed_transactions');
    
    if (error) {
      console.log('No processed transactions found, assuming no duplicates');
      return false;
    }
    
    if (!data || !data.value) {
      return false;
    }
    
    const processedTransactions = JSON.parse(data.value);
    return processedTransactions.includes(transactionId);
  } catch (error) {
    console.error('Error checking transaction:', error);
    return false;
  }
}

async function recordTransaction(transactionId, userId, productId, credits) {
  try {
    // Get existing processed transactions
    const { data: existingData } = await getSetting('processed_transactions');
    let processedTransactions = [];
    
    if (existingData && existingData.value) {
      try {
        processedTransactions = JSON.parse(existingData.value);
      } catch (parseError) {
        console.error('Error parsing existing transactions:', parseError);
        processedTransactions = [];
      }
    }
    
    // Add new transaction
    processedTransactions.push(transactionId);
    
    // Save updated list
    const { error } = await upsertSetting('processed_transactions', JSON.stringify(processedTransactions));
    
    if (error) {
      console.error('Error saving processed transactions:', error);
      return { success: false };
    }
    
    return { success: true };
  } catch (error) {
    console.error('Error recording transaction:', error);
    return { success: false };
  }
}

async function addUserCredits(userId, credits) {
  try {
    const { data: user, error: fetchError } = await supabase
      .from('users')
      .select('remaining_credit')
      .eq('user_id', userId)
      .single();
    
    if (fetchError) throw fetchError;
    
    const newCredits = (user.remaining_credit || 0) + credits;
    
    const { error: updateError } = await supabase
      .from('users')
      .update({ remaining_credit: newCredits })
      .eq('user_id', userId);
    
    if (updateError) throw updateError;
    
    return { success: true, newCredits };
  } catch (error) {
    console.error('Error adding user credits:', error);
    throw error;
  }
}

module.exports = { 
  supabase, 
  initializeSupabase,
  upsertMusicTask, 
  updateMusicTaskResult, 
  listTasksByUser, 
  upsertUser, 
  deleteUser, 
  createLog, 
  getLogsByUser, 
  getAllLogs,
  getUser,
  deductUserCredit,
  getUserCredits,
  getAllSettings,
  getSetting,
  upsertSetting,
  deleteSetting,
  verifyPurchase,
  verifyWithRevenueCat,
  addUserCredits,
  checkTransactionExists,
  recordTransaction
};

