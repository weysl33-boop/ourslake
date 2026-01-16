function notFoundHandler(req, res, next) {
  res.status(404).json({ error: 'Not Found' });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  const status = err.status || 500;
  const code = err.code || 'internal_error';
  const message = err.message || 'Internal Server Error';
  const details = err.details;
  res.status(status).json({ error: { code, message, details } });
}

module.exports = { notFoundHandler, errorHandler };

