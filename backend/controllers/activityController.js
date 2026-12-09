const mongoose = require('mongoose')
const Activity = require('../models/Activity')

function getLimit(query) {
  const limit = Number(query.limit) || 20
  return Math.min(100, Math.max(1, limit))
}

async function listActivities(req, res) {
  const activities = await Activity.find({ recipient: req.user.id })
    .populate('performedBy', 'name')
    .sort({ createdAt: -1 })
    .limit(getLimit(req.query))
  return res.json(activities)
}

async function listNotifications(req, res) {
  const notifications = await Activity.find({ recipient: req.user.id })
    .populate('performedBy', 'name')
    .sort({ createdAt: -1 })
    .limit(getLimit(req.query))
  return res.json(notifications)
}

async function markNotificationRead(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid notification ID.' })
  const notification = await Activity.findOneAndUpdate(
    { _id: req.params.id, recipient: req.user.id },
    { isRead: true },
    { new: true },
  )
  if (!notification) return res.status(404).json({ error: 'Notification not found.' })
  return res.json(notification)
}

module.exports = { listActivities, listNotifications, markNotificationRead }
