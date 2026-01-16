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

function validateParams(schema) {
  return (req, res, next) => {
    const { error, value } = schema.validate(req.params, { abortEarly: false, stripUnknown: true });
    if (error) {
      return next({ status: 400, code: 'validation_error', message: 'Invalid path parameters', details: error.details });
    }
    req.params = value;
    return next();
  };
}

const upsertUserSchema = Joi.object({
  userId: Joi.string().min(1).required(),
  user_name: Joi.string().min(1).optional(),
  platform: Joi.string().min(1).required(),
  country: Joi.string().min(1).optional(),
  country_code: Joi.string().min(2).max(2).optional(),
});

const deleteUserSchema = Joi.object({
  userId: Joi.string().min(1).required(),
});

const getUserSchema = Joi.object({
  userId: Joi.string().min(1).required(),
});

module.exports = {
  validateUpsertUser: validate(upsertUserSchema),
  validateDeleteUser: validate(deleteUserSchema),
  validateGetUser: validateParams(getUserSchema),
};

