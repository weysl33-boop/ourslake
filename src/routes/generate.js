const { Router } = require('express');
const { validateGenerateMusic, validateGenerateLyrics, validateGenerateMusicVideo } = require('../validators/generateValidators');
const generateController = require('../controllers/generateController');

const router = Router();

/**
 * @openapi
 * /api/generate/music:
 *   post:
 *     summary: Generate music
 *     tags: [Generate]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               prompt:
 *                 type: string
 *               style:
 *                 type: string
 *               title:
 *                 type: string
 *               customMode:
 *                 type: boolean
 *               instrumental:
 *                 type: boolean
 *               vocalGender:
 *                 type: string
 *                 enum: [m, f]
 *               model:
 *                 type: string
 *                 enum: [V3_5, V4, V4_5]
 *               userId:
 *                 type: string
 *               styleEnum:
 *                 type: string
 *                 description: Style enum for the music generation
 *             required: [prompt]
 *     responses:
 *       200:
 *         description: Accepted music generation task
 *       402:
 *         description: Insufficient credits
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                 message:
 *                   type: string
 *       404:
 *         description: User not found
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                 message:
 *                   type: string
 *       500:
 *         description: Credit deduction failed
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                 message:
 *                   type: string
 *                 details:
 *                   type: string
 */
router.post('/music', validateGenerateMusic, generateController.generateMusic);

/**
 * @openapi
 * /api/generate/lyrics:
 *   post:
 *     summary: Generate lyrics
 *     tags: [Generate]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               prompt:
 *                 type: string
 *             required: [prompt]
 *     responses:
 *       200:
 *         description: Accepted lyrics generation task
 */
router.post('/lyrics', validateGenerateLyrics, generateController.generateLyrics);

/**
 * @openapi
 * /api/generate/music-video:
 *   post:
 *     summary: Generate music video
 *     tags: [Generate]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               musicTaskId:
 *                 type: string
 *               audioId:
 *                 type: string
 *               author:
 *                 type: string
 *               domainName:
 *                 type: string
 *             required: [musicTaskId]
 *     responses:
 *       200:
 *         description: Accepted music video generation task
 */
router.post('/music-video', validateGenerateMusicVideo, generateController.generateMusicVideo);

module.exports = router;

