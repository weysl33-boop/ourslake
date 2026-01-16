const { upsertUser, deleteUser, createLog, getUser } = require('../services/supabaseClient');

async function upsert(req, res, next) {
  try {
    const { userId, user_name, platform, country, country_code } = req.body;
    
    // Get default remaining credit from environment variable
    const defaultRemainingCredit = parseInt(process.env.DEFAULT_REMAINING_CREDIT || '1');
    
    // Use provided country_code or generate from country name
    const countryCode = country_code || getCountryCode(country);
    
    const { error } = await upsertUser({ 
      userId, 
      user_name,
      remainingCredit: defaultRemainingCredit, 
      platform, 
      country, 
      countryCode 
    });
    
    if (error) {
      if (error.code === 'unique_violation') {
        return res.status(409).json({ error: 'username_taken', message: error.message });
      }
      return res.status(500).json({ error: 'db_error', details: error.message || error });
    }
    
    // Log user creation/update
    await createLog({ 
      userId, 
      log: `User created - Credits: ${defaultRemainingCredit}, Platform: ${platform}, Country: ${country || 'Not specified'}`,
      group: 'user_management'
    });
    
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
}

// Helper function to get country code from country name
function getCountryCode(countryName) {
  if (!countryName) return null;
  
  const countryCodeMap = {
    'United States': 'US',
    'United Kingdom': 'GB',
    'Canada': 'CA',
    'Germany': 'DE',
    'France': 'FR',
    'Italy': 'IT',
    'Spain': 'ES',
    'Netherlands': 'NL',
    'Sweden': 'SE',
    'Norway': 'NO',
    'Denmark': 'DK',
    'Finland': 'FI',
    'Australia': 'AU',
    'Japan': 'JP',
    'South Korea': 'KR',
    'China': 'CN',
    'India': 'IN',
    'Brazil': 'BR',
    'Mexico': 'MX',
    'Argentina': 'AR',
    'Russia': 'RU',
    'Turkey': 'TR',
    'Türkiye': 'TR',
    'Poland': 'PL',
    'Czech Republic': 'CZ',
    'Hungary': 'HU',
    'Romania': 'RO',
    'Bulgaria': 'BG',
    'Greece': 'GR',
    'Portugal': 'PT',
    'Ireland': 'IE',
    'Belgium': 'BE',
    'Switzerland': 'CH',
    'Austria': 'AT',
    'Luxembourg': 'LU',
    'Iceland': 'IS',
    'New Zealand': 'NZ',
    'South Africa': 'ZA',
    'Egypt': 'EG',
    'Nigeria': 'NG',
    'Kenya': 'KE',
    'Morocco': 'MA',
    'Israel': 'IL',
    'Saudi Arabia': 'SA',
    'United Arab Emirates': 'AE',
    'Thailand': 'TH',
    'Vietnam': 'VN',
    'Indonesia': 'ID',
    'Malaysia': 'MY',
    'Singapore': 'SG',
    'Philippines': 'PH',
    'Taiwan': 'TW',
    'Hong Kong': 'HK'
  };
  
  return countryCodeMap[countryName] || null;
}

async function remove(req, res, next) {
  try {
    const { userId } = req.body;
    const { error } = await deleteUser({ userId });
    if (error) return res.status(500).json({ error: 'db_error', details: error.message || error });
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
}

async function get(req, res, next) {
  try {
    const { userId } = req.params;
    const { data, error } = await getUser(userId);
    
    if (error) {
      if (error.code === 'PGRST116') {
        return res.status(404).json({ error: 'user_not_found', message: 'User not found' });
      }
      return res.status(500).json({ error: 'db_error', details: error.message || error });
    }
    
    return res.json({ data });
  } catch (err) {
    return next(err);
  }
}

module.exports = { upsert, remove, get };

