const Joi = require('joi');

function validate(schema) {
  return (req, res, next) => {
    const { error, value } = schema.validate(req.body, { abortEarly: false, stripUnknown: true });
    if (error) {
      return next({ status: 400, code: 'validation_error', message: 'Invalid callback payload', details: error.details });
    }
    req.body = value;
    return next();
  };
}

const baseCallbackSchema = {
  code: Joi.number().integer().required(),
  msg: Joi.string().required(),
  data: Joi.object({
    task_id: Joi.string().required(),
    callbackType: Joi.string().valid('complete', 'failed').required(),
    data: Joi.array().items(Joi.object({
      title: Joi.string().optional(),
      duration: Joi.number().optional(),
      tags: Joi.string().optional(),
      audio_url: Joi.string().uri().optional(),
      image_url: Joi.string().uri().optional()
    })).optional()
  }).required()
};

const musicCallbackSchema = Joi.object(baseCallbackSchema);
const lyricsCallbackSchema = Joi.object(baseCallbackSchema);
const musicVideoCallbackSchema = Joi.object(baseCallbackSchema);

module.exports = {
  validateMusicCallback: validate(musicCallbackSchema),
  validateLyricsCallback: validate(lyricsCallbackSchema),
  validateMusicVideoCallback: validate(musicVideoCallbackSchema),
};

