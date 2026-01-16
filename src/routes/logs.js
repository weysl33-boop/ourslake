const { Router } = require('express');
const { validateCreateLog, validateGetLogs } = require('../validators/logValidators');
const logsController = require('../controllers/logsController');

const router = Router();

/**
 * @openapi
 * /api/logs:
 *   post:
 *     summary: Create a new log entry
 *     tags: [Logs]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               userId:
 *                 type: string
 *                 description: ID of the user associated with the log.
 *               log:
 *                 type: string
 *                 description: The log message.
 *             required: [userId, log]
 *     responses:
 *       200:
 *         description: Log created successfully.
 */
router.post('/', validateCreateLog, logsController.createLog);

/**
 * @openapi
 * /api/logs/user/{userId}:
 *   get:
 *     summary: Get logs for a specific user
 *     tags: [Logs]
 *     parameters:
 *       - in: path
 *         name: userId
 *         schema:
 *           type: string
 *         required: true
 *         description: The ID of the user
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 100
 *         description: Maximum number of logs to return
 *     responses:
 *       200:
 *         description: List of logs for the user
 */
router.get('/user/:userId', validateGetLogs, logsController.getLogsByUser);

/**
 * @openapi
 * /api/logs:
 *   get:
 *     summary: Get all logs
 *     tags: [Logs]
 *     parameters:
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 1000
 *         description: Maximum number of logs to return
 *     responses:
 *       200:
 *         description: List of all logs
 */
router.get('/', validateGetLogs, logsController.getAllLogs);

module.exports = router;
