const { getAllSettings, getSetting } = require('../services/supabaseClient');

// Get all settings as key-value pairs
async function getAllSettingsHandler(req, res, next) {
  try {
    const { data, error } = await getAllSettings();
    
    if (error) {
      return res.status(500).json({ error: 'db_error', details: error.message || error });
    }
    
    // Convert array of {key, value} objects to a single object
    const settingsObject = {};
    data.forEach(setting => {
      settingsObject[setting.key] = setting.value;
    });
    
    return res.json({ data: settingsObject });
  } catch (err) {
    return next(err);
  }
}

// Get a specific setting by key
async function getSettingHandler(req, res, next) {
  try {
    const { key } = req.params;
    const { data, error } = await getSetting(key);
    
    if (error) {
      if (error.code === 'PGRST116') {
        return res.status(404).json({ error: 'setting_not_found', message: 'Setting not found' });
      }
      return res.status(500).json({ error: 'db_error', details: error.message || error });
    }
    
    return res.json({ data: { [data.key]: data.value } });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getAllSettingsHandler,
  getSettingHandler
};
