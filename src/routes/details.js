const { Router } = require('express');
const detailsController = require('../controllers/detailsController');
const { listTasksByUser } = require('../services/supabaseClient');

const router = Router();

/**
 * @openapi
 * /api/details/music/{taskId}:
 *   get:
 *     summary: Get music generation details
 *     tags: [Details]
 *     parameters:
 *       - in: path
 *         name: taskId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Task details
 */
router.get('/music/:taskId', detailsController.getMusicGenerationDetails);

/**
 * @openapi
 * /api/details/lyrics/{taskId}:
 *   get:
 *     summary: Get lyrics generation details
 *     tags: [Details]
 *     parameters:
 *       - in: path
 *         name: taskId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Task details
 */
router.get('/lyrics/:taskId', detailsController.getLyricsGenerationDetails);

/**
 * @openapi
 * /api/details/music-video/{taskId}:
 *   get:
 *     summary: Get music video generation details
 *     tags: [Details]
 *     parameters:
 *       - in: path
 *         name: taskId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Task details
 */
router.get('/music-video/:taskId', detailsController.getMusicVideoGenerationDetails);

module.exports = router;

/**
 * @openapi
 * /api/details/music/by-user/{userId}:
 *   get:
 *     summary: List music tasks and results by userId
 *     tags: [Details]
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Tasks list
 */
router.get('/music/by-user/:userId', async (req, res, next) => {
  try {
    const { userId } = req.params;
    const { data, error } = await listTasksByUser(userId);
    if (error) return res.status(500).json({ error: 'db_error', details: error.message || error });
    return res.json({ data });
  } catch (err) {
    return next(err);
  }
});

