const Joi = require('joi');

function validate(schema) {
  return (req, res, next) => {
    const { error, value } = schema.validate(req.body, { abortEarly: false, stripUnknown: true });
    if (error) {
      return next({ status: 400, code: 'validation_error', message: 'Invalid request body', details: error.details });
    }
    req.body = value;
    return next();
  };
}

function validateQuery(schema) {
  return (req, res, next) => {
    const { error, value } = schema.validate(req.query, { abortEarly: false, stripUnknown: true });
    if (error) {
      return next({ status: 400, code: 'validation_error', message: 'Invalid query parameters', details: error.details });
    }
    req.query = value;
    return next();
  };
}

const createLogSchema = Joi.object({
  userId: Joi.string().min(1).required(),
  log: Joi.string().min(1).required(),
  group: Joi.string().min(1).required(),
});

const getLogsSchema = Joi.object({
  limit: Joi.number().integer().min(1).max(10000).default(100),
});

module.exports = {
  validateCreateLog: validate(createLogSchema),
  validateGetLogs: validateQuery(getLogsSchema),
};
