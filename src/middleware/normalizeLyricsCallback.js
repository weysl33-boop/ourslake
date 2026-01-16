function normalizeLyricsCallback(req, res, next) {
  const body = req.body || {};

  // Provider-documented shape: { code, msg, data: { taskId, callbackType, lyricsData: [...] } }
  if (typeof body.code === 'number' && body.data && typeof body.data.taskId === 'string') {
    const status = body.code === 200 ? 'completed' : 'failed';
    req.body = {
      taskId: body.data.taskId,
      status,
      resultUrl: undefined,
      error: body.code === 200 ? undefined : body.msg || 'Lyrics generation failed',
      meta: {
        callbackType: body.data.callbackType,
        lyricsData: body.data.lyricsData,
        provider: { code: body.code, msg: body.msg },
      },
    };
  }

  return next();
}

module.exports = { normalizeLyricsCallback };

