const { supabase } = require('../services/supabaseClient');

async function getPrivacyPolicy(req, res, next) {
  try {
    const { data, error } = await supabase
      .from('app_settings')
      .select('value, updated_at')
      .eq('key', 'privacy_policy')
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return res.status(404).json({ 
          error: 'not_found', 
          message: 'Privacy policy not found' 
        });
      }
      return res.status(500).json({ 
        error: 'db_error', 
        details: error.message 
      });
    }

    res.json({
      content: data.value || '',
      updated_at: data.updated_at
    });
  } catch (err) {
    return next(err);
  }
}

async function getTermsOfUsage(req, res, next) {
  try {
    const { data, error } = await supabase
      .from('app_settings')
      .select('value, updated_at')
      .eq('key', 'terms_of_usage')
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return res.status(404).json({ 
          error: 'not_found', 
          message: 'Terms of usage not found' 
        });
      }
      return res.status(500).json({ 
        error: 'db_error', 
        details: error.message 
      });
    }

    res.json({
      content: data.value || '',
      updated_at: data.updated_at
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getPrivacyPolicy,
  getTermsOfUsage
};
