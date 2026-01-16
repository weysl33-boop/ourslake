const suno = require('../services/sunoClient');
const { updateMusicTaskResult } = require('../services/supabaseClient');

async function getMusicGenerationDetails(req, res, next) {
  try {
    const { taskId } = req.params;
    const provider = await suno.getMusicDetails(taskId);
    try {
      const code = provider?.code;
      const data = provider?.data || {};
      // New provider shape: data.status, data.response.sunoData
      const sunoData = data?.response?.sunoData || null;
      const isSuccess = code === 200 && (data?.status === 'SUCCESS' || data?.status === 'COMPLETE');
      const status = isSuccess ? 'completed' : code === 200 ? 'processing' : 'failed';
      await updateMusicTaskResult({ taskId, status, result: sunoData });
    } catch (_) {
      // swallow db update errors to not block response
    }
    return res.json({ provider });
  } catch (err) {
    return next(err);
  }
}

async function getLyricsGenerationDetails(req, res, next) {
  try {
    const { taskId } = req.params;
    const provider = await suno.getLyricsDetails(taskId);
    return res.json({ provider });
  } catch (err) {
    return next(err);
  }
}

async function getMusicVideoGenerationDetails(req, res, next) {
  try {
    const { taskId } = req.params;
    const provider = await suno.getMusicVideoDetails(taskId);
    return res.json({ provider });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getMusicGenerationDetails,
  getLyricsGenerationDetails,
  getMusicVideoGenerationDetails,
};

