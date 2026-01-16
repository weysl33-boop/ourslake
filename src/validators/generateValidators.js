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

const generateMusicSchema = Joi.object({
  prompt: Joi.string().min(1).required(),
  style: Joi.string().optional(),
  title: Joi.string().max(80).optional(),
  customMode: Joi.boolean().optional(),
  instrumental: Joi.boolean().optional(),
  vocalGender: Joi.string().valid('m', 'f').optional(),
  model: Joi.string().valid('V3_5', 'V4', 'V4_5').optional(),
  negativeTags: Joi.string().optional(),
  userId: Joi.string().min(1).required(),
});

const generateLyricsSchema = Joi.object({
  prompt: Joi.string().min(1).required(),
  userId: Joi.string().min(1).optional(),
});

const generateMusicVideoSchema = Joi.object({
  musicTaskId: Joi.string().min(1).required(),
  audioId: Joi.string().optional(),
  author: Joi.string().optional(),
  domainName: Joi.string().optional(),
});

module.exports = {
  validateGenerateMusic: validate(generateMusicSchema),
  validateGenerateLyrics: validate(generateLyricsSchema),
  validateGenerateMusicVideo: validate(generateMusicVideoSchema),
};

