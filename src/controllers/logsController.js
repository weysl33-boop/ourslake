const { createLog, getLogsByUser, getAllLogs } = require('../services/supabaseClient');

async function createLogHandler(req, res, next) {
  try {
    const { userId, log, group } = req.body;
    const result = await createLog({ userId, log, group });
    
    if (result.error) {
      return next({ status: 500, code: 'database_error', message: 'Failed to create log', details: result.error });
    }
    
    return res.json({ success: true, message: 'Log created successfully' });
  } catch (err) {
    return next(err);
  }
}

async function getLogsByUserHandler(req, res, next) {
  try {
    const { userId } = req.params;
    const { limit } = req.query;
    const result = await getLogsByUser(userId, limit);
    
    if (result.error) {
      return next({ status: 500, code: 'database_error', message: 'Failed to fetch logs', details: result.error });
    }
    
    return res.json({ data: result.data });
  } catch (err) {
    return next(err);
  }
}

async function getAllLogsHandler(req, res, next) {
  try {
    const { limit } = req.query;
    const result = await getAllLogs(limit);
    
    if (result.error) {
      return next({ status: 500, code: 'database_error', message: 'Failed to fetch logs', details: result.error });
    }
    
    return res.json({ data: result.data });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createLog: createLogHandler,
  getLogsByUser: getLogsByUserHandler,
  getAllLogs: getAllLogsHandler,
};
