const { Router } = require('express');
const publicMusicsController = require('../controllers/publicMusicsController');

const router = Router();

/**
 * @swagger
 * /api/public-musics:
 *   get:
 *     summary: Get all public musics
 *     tags: [Public Musics]
 *     responses:
 *       200:
 *         description: List of all public musics
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: integer
 *                       user_id:
 *                         type: string
 *                       user_name:
 *                         type: string
 *                       song_title:
 *                         type: string
 *                       song_desc:
 *                         type: string
 *                       song_duration:
 *                         type: number
 *                       cover_image_url:
 *                         type: string
 *                       audio_url:
 *                         type: string
 *                       lyrics:
 *                         type: string
 *                       song_style:
 *                         type: string
 *                       like_count:
 *                         type: integer
 *                       created_at:
 *                         type: string
 *                         format: date-time
 *       500:
 *         description: Database error
 */
router.get('/', publicMusicsController.getPublicMusicsHandler);

/**
 * @swagger
 * /api/public-musics/{musicId}/like:
 *   post:
 *     summary: Toggle like/unlike for a public music
 *     tags: [Public Musics]
 *     parameters:
 *       - in: path
 *         name: musicId
 *         required: true
 *         schema:
 *           type: integer
 *         description: Music ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - user_id
 *             properties:
 *               user_id:
 *                 type: string
 *                 description: User ID who is liking/unliking
 *     responses:
 *       200:
 *         description: Like status toggled successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 liked:
 *                   type: boolean
 *                   description: Whether the user liked the music after this action
 *       400:
 *         description: Missing user_id
 *       500:
 *         description: Database error
 */
router.post('/:musicId/like', publicMusicsController.toggleLikeHandler);

/**
 * @swagger
 * /api/public-musics/user/{userId}/liked:
 *   get:
 *     summary: Get user's liked musics
 *     tags: [Public Musics]
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *         description: User ID
 *     responses:
 *       200:
 *         description: List of user's liked musics
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: integer
 *                       user_id:
 *                         type: string
 *                       user_name:
 *                         type: string
 *                       song_title:
 *                         type: string
 *                       song_desc:
 *                         type: string
 *                       song_duration:
 *                         type: number
 *                       cover_image_url:
 *                         type: string
 *                       audio_url:
 *                         type: string
 *                       lyrics:
 *                         type: string
 *                       song_style:
 *                         type: string
 *                       like_count:
 *                         type: integer
 *                       created_at:
 *                         type: string
 *                         format: date-time
 *       500:
 *         description: Database error
 */
router.get('/user/:userId/liked', publicMusicsController.getUserLikedMusicsHandler);

/**
 * @swagger
 * /api/public-musics:
 *   post:
 *     summary: Add new public music
 *     tags: [Public Musics]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - user_id
 *               - song_title
 *               - audio_url
 *             properties:
 *               user_id:
 *                 type: string
 *                 description: User ID who uploaded the music
 *               user_name:
 *                 type: string
 *                 description: Display name of the user
 *               song_title:
 *                 type: string
 *                 description: Title of the song
 *               song_desc:
 *                 type: string
 *                 description: Description of the song
 *               song_duration:
 *                 type: number
 *                 description: Duration of the song in seconds
 *               cover_image_url:
 *                 type: string
 *                 description: URL of the cover image
 *               audio_url:
 *                 type: string
 *                 description: URL of the audio file
 *               lyrics:
 *                 type: string
 *                 description: Lyrics of the song
 *               song_style:
 *                 type: string
 *                 description: Style or genre of the song
 *     responses:
 *       201:
 *         description: Public music created successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: integer
 *                     user_id:
 *                       type: string
 *                     user_name:
 *                       type: string
 *                     song_title:
 *                       type: string
 *                     song_desc:
 *                       type: string
 *                     song_duration:
 *                       type: number
 *                     cover_image_url:
 *                       type: string
 *                     audio_url:
 *                       type: string
 *                     like_count:
 *                       type: integer
 *                     created_at:
 *                       type: string
 *                       format: date-time
 *       400:
 *         description: Missing required fields
 *       500:
 *         description: Database error
 */
router.post('/', publicMusicsController.addPublicMusicHandler);

/**
 * @swagger
 * /api/public-musics/{musicId}:
 *   delete:
 *     summary: Delete public music
 *     tags: [Public Musics]
 *     parameters:
 *       - in: path
 *         name: musicId
 *         required: true
 *         schema:
 *           type: integer
 *         description: Music ID to delete
 *     responses:
 *       200:
 *         description: Public music deleted successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 ok:
 *                   type: boolean
 *       500:
 *         description: Database error
 */
router.delete('/:musicId', publicMusicsController.deletePublicMusicHandler);

module.exports = router;
