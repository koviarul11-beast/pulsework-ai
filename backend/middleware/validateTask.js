const mongoose = require('mongoose')

const priorities = new Set(['Low', 'Medium', 'High'])
const statuses = new Set(['Pending', 'In Progress', 'Completed'])

function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

function validateTask(req, res, next) {
  const { title, description, assignee, priority, dueDate, status, attachment, assignedTo, project, team } = req.body ?? {}

  if (typeof title !== 'string' || title.trim().length < 3) {
    return res.status(400).json({ error: 'Task title must contain at least 3 characters.' })
  }
  if (typeof description !== 'string' || !description.trim()) {
    return res.status(400).json({ error: 'Task description is required.' })
  }
  if (typeof assignee !== 'string' || !assignee.trim()) {
    return res.status(400).json({ error: 'Task assignee is required.' })
  }
  if (!priorities.has(priority)) {
    return res.status(400).json({ error: 'Choose a valid task priority.' })
  }
  if (!isValidDate(dueDate)) {
    return res.status(400).json({ error: 'Due date must be a valid YYYY-MM-DD date.' })
  }
  if (!statuses.has(status)) {
    return res.status(400).json({ error: 'Choose a valid task status.' })
  }
  for (const [label, value] of [['Assignee', assignedTo], ['Project', project], ['Team', team]]) {
    if (value !== undefined && value !== null && !mongoose.isValidObjectId(value)) {
      return res.status(400).json({ error: `${label} must be a valid ID.` })
    }
  }

  let taskAttachment
  let attachmentProvided = false
  if (attachment !== undefined) {
    attachmentProvided = true
    if (
      attachment !== null &&
      (
        typeof attachment !== 'object'
        || Array.isArray(attachment)
        || typeof attachment.name !== 'string'
        || (
          attachment.uploadId !== undefined
            ? !mongoose.isValidObjectId(attachment.uploadId)
            : typeof attachment.url !== 'string' || !/^https?:\/\//i.test(attachment.url)
        )
      )
    ) {
      return res.status(400).json({ error: 'Attachment must include a valid upload ID or URL and a name.' })
    }
    taskAttachment = attachment === null ? null : {
      name: attachment.name,
      ...(attachment.uploadId !== undefined
        ? { uploadId: attachment.uploadId }
        : {
          url: attachment.url,
          publicId: typeof attachment.publicId === 'string' ? attachment.publicId : undefined,
        }),
    }
  }

  req.taskInput = {
    title: title.trim(),
    description: description.trim(),
    assignee: assignee.trim(),
    priority,
    dueDate,
    status,
    ...(assignedTo ? { assignedTo } : {}),
    ...(Object.prototype.hasOwnProperty.call(req.body, 'project') ? { project: project || null } : {}),
    ...(Object.prototype.hasOwnProperty.call(req.body, 'team') ? { team: team || null } : {}),
    ...(attachmentProvided ? { attachment: taskAttachment } : {}),
  }
  return next()
}

module.exports = validateTask
