const { Router } = require('express');
const { validateUpsertUser, validateDeleteUser, validateGetUser } = require('../validators/userValidators');
const usersController = require('../controllers/usersController');

const router = Router();

/**
 * @openapi
 * /api/users:
 *   post:
 *     summary: Create or update a user
 *     tags: [Users]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               userId:
 *                 type: string
 *               user_name:
 *                 type: string
 *               platform:
 *                 type: string
 *               country:
 *                 type: string
 *               country_code:
 *                 type: string
 *                 minLength: 2
 *                 maxLength: 2
 *     responses:
 *       200:
 *         description: Upserted
 *       409:
 *         description: Username already taken
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: username_taken
 *                 message:
 *                   type: string
 *                   example: Username already taken
 */
router.post('/', validateUpsertUser, usersController.upsert);

/**
 * @openapi
 * /api/users:
 *   delete:
 *     summary: Delete a user
 *     tags: [Users]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               userId:
 *                 type: string
 *     responses:
 *       200:
 *         description: Deleted
 */
router.delete('/', validateDeleteUser, usersController.remove);

/**
 * @openapi
 * /api/users/{userId}:
 *   get:
 *     summary: Get user details by user ID
 *     tags: [Users]
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *         description: The user ID
 *     responses:
 *       200:
 *         description: User details retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   type: object
 *                   properties:
 *                     user_id:
 *                       type: string
 *                     user_name:
 *                       type: string
 *                     remaining_credit:
 *                       type: integer
 *                     platform:
 *                       type: string
 *                     country:
 *                       type: string
 *                     country_code:
 *                       type: string
 *                     created_at:
 *                       type: string
 *                       format: date-time
 *                     updated_at:
 *                       type: string
 *                       format: date-time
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
 *         description: Internal server error
 */
router.get('/:userId', validateGetUser, usersController.get);

module.exports = router;

