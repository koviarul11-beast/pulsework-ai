const priorities = new Set(['Low', 'Medium', 'High'])
const statuses = new Set(['Pending', 'In Progress', 'Completed'])

function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

function validateTask(req, res, next) {
  const { title, description, assignee, priority, dueDate, status } = req.body ?? {}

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

  req.taskInput = {
    title: title.trim(),
    description: description.trim(),
    assignee: assignee.trim(),
    priority,
    dueDate,
    status,
  }
  return next()
}

module.exports = validateTask
