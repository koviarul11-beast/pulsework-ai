const Activity = require('../models/Activity')
const User = require('../models/User')
const logger = require('../config/logger')
const { getSocketServer } = require('./socketServer')
const effectiveRole = require('./effectiveRole')

function getId(value) {
  if (!value) return ''
  if (typeof value === 'object') {
    if (value._id) return String(value._id)
    if (typeof value.toHexString === 'function') return value.toHexString()
    if (value.id) return String(value.id)
  }
  return String(value)
}

async function createActivity({
  category,
  type,
  message,
  details = [],
  performedBy,
  recipientIds,
  targetUser,
  targetTeam,
  targetProject,
  targetTask,
  eventKey,
}) {
  const recipients = [...new Set((recipientIds || []).map(getId).filter(Boolean))]
    .filter((recipient) => recipient !== getId(performedBy))
  const io = getSocketServer()
  const createdAt = new Date()
  const activityEventKey = eventKey || `${type}:${getId(targetTask || targetProject || targetTeam || targetUser)}:${createdAt.getTime()}`
  const actor = await User.findById(performedBy)
  const actorLabel = actor
    ? `${actor.name} (${effectiveRole(actor.role)})`
    : 'Workspace member'
  const notificationMessage = actor && ['task.updated', 'task.comment_added'].includes(type)
    ? `${actor.name}: ${message}`
    : message
  const activityDetails = [
    { label: 'Changed by', value: actorLabel },
    ...details,
  ]
  const targetId = getId(targetTask || targetProject || targetTeam || targetUser) || null

  logger.info('Workspace activity', {
    actorId: getId(performedBy),
    actorName: actor?.name || null,
    actorRole: actor ? effectiveRole(actor.role) : null,
    category,
    eventType: type,
    message: notificationMessage,
    targetId,
    details: activityDetails.filter((detail) => detail.label !== 'Update'),
  })

  for (const recipient of recipients) {
    let activity
    try {
      activity = await Activity.create({
        eventKey: activityEventKey,
        category,
        type,
        message: notificationMessage,
        details: activityDetails,
        performedBy,
        recipient,
        targetUser,
        targetTeam,
        targetProject,
        targetTask,
      })
    } catch (error) {
      if (error.code === 11000) continue
      throw error
    }

    io?.to(`user:${recipient}`).emit('notification', activity.toObject())
  }
}

module.exports = createActivity
