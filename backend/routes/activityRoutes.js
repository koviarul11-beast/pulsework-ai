const express = require('express')
const authenticate = require('../middleware/authenticate')
const controller = require('../controllers/activityController')

const router = express.Router()
router.use(authenticate)
router.get('/activities', controller.listActivities)
router.get('/notifications', controller.listNotifications)
router.patch('/notifications/:id/read', controller.markNotificationRead)

module.exports = router
