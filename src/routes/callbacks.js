const { Router } = require('express');
const { validateMusicCallback, validateLyricsCallback, validateMusicVideoCallback } = require('../validators/callbackValidators');
const callbackController = require('../controllers/callbackController');
const { normalizeLyricsCallback } = require('../middleware/normalizeLyricsCallback');

const router = Router();

router.post('/music', validateMusicCallback, callbackController.generateMusicCallback);

router.post('/lyrics', validateLyricsCallback, callbackController.generateLyricsCallback);

router.post('/music-video', validateMusicVideoCallback, callbackController.generateMusicVideoCallback);

module.exports = router;

