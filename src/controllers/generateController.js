const suno = require('../services/sunoClient');
const { upsertMusicTask, createLog, deductUserCredit, getUserCredits } = require('../services/supabaseClient');

function resolveCallbackUrl(path) {
  const base = process.env.PUBLIC_CALLBACK_BASE_URL;
  if (!base) return undefined;
  return `${base.replace(/\/$/, '')}${path}`;
}

async function generateMusic(req, res, next) {
  try {
    const { prompt, style, title, customMode, instrumental, vocalGender, model, negativeTags, userId, styleEnum } = req.body;
    
    // Check if user has sufficient credits before making the API call
    if (userId) {
      const { data: userCredits, error: creditCheckError } = await getUserCredits(userId);
      
      if (creditCheckError) {
        if (creditCheckError.code === 'PGRST116') {
          return res.status(404).json({ error: 'user_not_found', message: 'User not found' });
        }
        return res.status(500).json({ error: 'credit_check_failed', message: 'Failed to check user credits', details: creditCheckError.message });
      }
      
      if (!userCredits || (userCredits.remaining_credit || 0) < 1) {
        return res.status(402).json({ error: 'insufficient_credits', message: 'Insufficient credits to generate music' });
      }
    }
    
    const callbackUrl = resolveCallbackUrl('/api/callbacks/music');
    const data = await suno.generateMusic({ prompt, style, title, customMode, instrumental, vocalGender, model, negativeTags, callbackUrl });
    const taskId = data?.data?.taskId || data?.taskId;
    
    // Only deduct credits after successful API call
    if (taskId && userId) {
      const { data: creditData, error: creditError } = await deductUserCredit(userId, 1);
      
      if (creditError) {
        // Log the error but don't fail the request since the music generation was successful
        await createLog({ 
          userId, 
          log: `Music generation successful but credit deduction failed - Task ID: ${taskId}, Error: ${creditError.message}`,
          group: 'music_generation'
        });
      }
      
      await upsertMusicTask({ userId, taskId, status: 'queued', payload: { request: { prompt, style, title, customMode, instrumental, vocalGender, model, negativeTags } }, styleEnum });
      // Log music generation
      await createLog({ 
        userId, 
        log: `Music generation started - Task ID: ${taskId}, Prompt: ${prompt.substring(0, 100)}${prompt.length > 100 ? '...' : ''}, Credits remaining: ${creditData?.remaining_credit || 'unknown'}`,
        group: 'music_generation'
      });
    }
    return res.json(data);
  } catch (err) {
    return next(err);
  }
}

async function generateLyrics(req, res, next) {
  try {
    const { prompt, userId } = req.body;
    const callbackUrl = resolveCallbackUrl('/api/callbacks/lyrics');
    const data = await suno.generateLyrics({ prompt, callbackUrl });
    
    // Log lyrics generation if userId is provided
    if (userId) {
      await createLog({ 
        userId, 
        log: `Lyrics generation started - Prompt: ${prompt.substring(0, 100)}${prompt.length > 100 ? '...' : ''}`,
        group: 'lyrics_generation'
      });
    }
    
    return res.json(data);
  } catch (err) {
    return next(err);
  }
}

async function generateMusicVideo(req, res, next) {
  try {
    const { musicTaskId, audioId, author, domainName, style } = req.body;
    const callbackUrl = resolveCallbackUrl('/api/callbacks/music-video');
    const data = await suno.generateMusicVideo({ musicTaskId, audioId, author, domainName, style, callbackUrl });
    return res.json(data);
  } catch (err) {
    return next(err);
  }
}

module.exports = { generateMusic, generateLyrics, generateMusicVideo };

