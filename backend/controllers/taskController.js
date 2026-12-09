const mongoose = require('mongoose')
const Task = require('../models/Task')
const Upload = require('../models/Upload')
const User = require('../models/User')
const Team = require('../models/Team')
const Project = require('../models/Project')
const { getTaskAccessFilter } = require('../utils/accessScope')
const TaskComment = require('../models/TaskComment')
const createActivity = require('../utils/createActivity')

function isValidId(value, res) {
  if (!mongoose.isValidObjectId(value)) {
    res.status(400).json({ error: 'Task ID must be a valid MongoDB ID.' })
    return false
  }
  return true
}

async function listTasks(req, res) {
  const accessFilter = await getTaskAccessFilter(req.user)
  const clauses = [accessFilter]
  if (req.query.status) {
    if (!['Pending', 'In Progress', 'Completed'].includes(req.query.status)) {
      return res.status(400).json({ error: 'Choose a valid task status.' })
    }
    clauses.push({ status: req.query.status })
  }
  if (req.query.search) {
    const search = req.query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    clauses.push({ $or: [
      { title: { $regex: search, $options: 'i' } },
      { description: { $regex: search, $options: 'i' } },
    ] })
  }
  const filter = clauses.length === 1 ? clauses[0] : { $and: clauses }
  const tasks = await Task.find(filter).sort({ createdAt: -1 })
  return res.json(tasks)
}

async function getTask(req, res) {
  if (!isValidId(req.params.id, res)) return

  const task = await Task.findOne({ _id: req.params.id, ...(await getTaskAccessFilter(req.user)) })
  if (!task) return res.status(404).json({ error: 'Task not found.' })
  return res.json(task)
}

async function createTask(req, res) {
  if (!req.taskInput.assignedTo) {
    return res.status(400).json({ error: 'Assign the task to an active Employee.' })
  }
  if (!await validateAttachmentOwner(req.taskInput, req.user.id, res)) return
  if (!await validateTaskAssignments(req.taskInput, req.user, res)) return

  const task = await Task.create({ ...req.taskInput, owner: req.user.id })
  await createActivity({
    category: 'Task',
    type: 'task.created',
    message: `You were assigned "${task.title}".`,
    details: getTaskDetails(task),
    performedBy: req.user.id,
    recipientIds: [task.assignedTo],
    targetTeam: task.team,
    targetProject: task.project,
    targetTask: task._id || task.id,
    eventKey: `task.created:${task._id || task.id}`,
  })
  return res.status(201).json(task)
}

async function updateTask(req, res) {
  if (!isValidId(req.params.id, res)) return

  const accessFilter = await getTaskAccessFilter(req.user)
  const existingTask = await Task.findOne({ _id: req.params.id, ...accessFilter })
  if (!existingTask) return res.status(404).json({ error: 'Task not found.' })

  if (req.user.role === 'Employee' && existingTask.assignedTo?.toString() !== req.user.id) {
    return res.status(403).json({ error: 'Employees can only update tasks assigned to them.' })
  }
  const changedFields = ['status', 'priority', 'dueDate'].filter((field) => (
    req.taskInput[field] !== undefined && !sameValue(req.taskInput[field], existingTask[field])
  ))
  const previousValues = Object.fromEntries(changedFields.map((field) => [field, existingTask[field]]))
  const assignmentChanged = req.taskInput.assignedTo !== undefined
    && !sameValue(req.taskInput.assignedTo, existingTask.assignedTo)

  let taskUpdate = req.taskInput
  if (req.user.role === 'Employee') {
    const editableFields = new Set(['status'])
    const changedProtectedField = Object.entries(req.taskInput).some(([key, value]) => {
      if (editableFields.has(key)) return false
      return !sameValue(value, existingTask[key])
    })
    if (changedProtectedField) {
      return res.status(403).json({ error: 'Employees may update only the status of their assigned tasks.' })
    }
    taskUpdate = { status: req.taskInput.status }
  } else {
    if (!await validateAttachmentOwner(req.taskInput, req.user.id, res)) return
    if (!await validateTaskAssignments(req.taskInput, req.user, res, existingTask)) return
  }

  const task = await Task.findOneAndUpdate(
    { _id: req.params.id, ...accessFilter },
    taskUpdate,
    { new: true, runValidators: true },
  )
  if (!task) return res.status(404).json({ error: 'Task not found.' })
  const teamId = task.team || existingTask.team
  const teamRecipients = await getTaskTeamRecipients(teamId)
  if (assignmentChanged) {
    await createActivity({
      category: 'Task',
      type: 'task.assigned',
      message: `You were assigned "${task.title}".`,
      details: getTaskDetails(task),
      performedBy: req.user.id,
      recipientIds: [task.assignedTo],
      targetTeam: teamId,
      targetProject: task.project,
      targetTask: task._id || task.id,
      eventKey: `task.assigned:${task._id || task.id}:${getId(task.assignedTo)}:${task.updatedAt?.getTime() || Date.now()}`,
    })
  }
  if (changedFields.length) {
    const fieldNames = changedFields.map((field) => ({
      status: 'status',
      priority: 'priority',
      dueDate: 'due date',
    })[field])
    await createActivity({
      category: 'Task',
      type: 'task.updated',
      message: `"${task.title}" ${fieldNames.join(', ')} changed.`,
      details: [
        { label: 'Task', value: task.title },
        ...changedFields.map((field) => ({
          label: 'Change',
          value: `${({ status: 'Status', priority: 'Priority', dueDate: 'Due date' })[field]} changed from ${previousValues[field]} to ${task[field]}`,
        })),
      ],
      performedBy: req.user.id,
      recipientIds: [task.owner, existingTask.owner, task.assignedTo, ...teamRecipients],
      targetTeam: teamId,
      targetProject: task.project,
      targetTask: task._id || task.id,
      eventKey: `task.updated:${task._id || task.id}:${task.updatedAt?.getTime() || Date.now()}`,
    })
  }
  return res.json(task)
}

async function listComments(req, res) {
  if (!isValidId(req.params.id, res)) return
  const task = await Task.findOne({ _id: req.params.id, ...(await getTaskAccessFilter(req.user)) })
  if (!task) return res.status(404).json({ error: 'Task not found.' })
  const comments = await TaskComment.find({ task: req.params.id })
    .populate('performedBy', 'name')
    .sort({ createdAt: 1 })
  return res.json(comments)
}

async function createComment(req, res) {
  if (!isValidId(req.params.id, res)) return
  const task = await Task.findOne({ _id: req.params.id, ...(await getTaskAccessFilter(req.user)) })
  if (!task) return res.status(404).json({ error: 'Task not found.' })
  const body = typeof req.body?.body === 'string' ? req.body.body.trim() : ''
  if (!body || body.length > 2000) {
    return res.status(400).json({ error: 'Comment must contain between 1 and 2000 characters.' })
  }
  const comment = await TaskComment.create({ task: task._id || task.id, performedBy: req.user.id, body })
  const recipients = [task.owner, task.assignedTo, ...(await getTaskTeamRecipients(task.team))]
  await createActivity({
    category: 'Comment',
    type: 'task.comment_added',
    message: `A comment was added to "${task.title}".`,
    details: [
      { label: 'Task', value: task.title },
      { label: 'Update', value: body.length > 450 ? `${body.slice(0, 447)}...` : body },
    ],
    performedBy: req.user.id,
    recipientIds: recipients,
    targetTeam: task.team,
    targetProject: task.project,
    targetTask: task._id || task.id,
    eventKey: `task.comment_added:${comment._id || comment.id}`,
  })
  return res.status(201).json(comment)
}

async function deleteTask(req, res) {
  if (!isValidId(req.params.id, res)) return

  const task = await Task.findOneAndDelete({ _id: req.params.id })
  if (!task) return res.status(404).json({ error: 'Task not found.' })
  return res.status(204).end()
}

function sameValue(left, right) {
  if (left === undefined && right === undefined) return true
  if (left === null || right === null || left === undefined || right === undefined) return left === right
  if (typeof left !== 'object' && typeof right === 'object' && typeof right.toString === 'function') {
    return String(left) === right.toString()
  }
  if (left && typeof left.toString === 'function' && left.toString() !== '[object Object]') {
    return left.toString() === String(right)
  }
  const leftObject = typeof left.toObject === 'function' ? left.toObject() : left
  const rightObject = typeof right.toObject === 'function' ? right.toObject() : right
  if (typeof leftObject !== 'object' || typeof rightObject !== 'object') return leftObject === rightObject
  return Object.entries(leftObject).every(([key, value]) => sameValue(value, rightObject[key]))
}

async function validateTaskAssignments(taskInput, user, res, existingTask) {
  const assignedToId = taskInput.assignedTo || existingTask?.assignedTo
  const projectId = taskInput.project !== undefined ? taskInput.project : existingTask?.project
  const teamId = taskInput.team !== undefined ? taskInput.team : existingTask?.team

  if (assignedToId) {
    const assignee = await User.findById(assignedToId)
    if (!assignee || assignee.isActive === false || !['Employee', 'Manager'].includes(assignee.role)) {
      res.status(400).json({ error: 'Task assignee must be an active Employee.' })
      return false
    }
  }

  let project
  if (projectId) {
    project = await Project.findById(projectId)
    if (!project) {
      res.status(400).json({ error: 'Project was not found.' })
      return false
    }
  }

  let team
  if (teamId) {
    team = await Team.findById(teamId)
    if (!team || team.isActive === false) {
      res.status(400).json({ error: 'An active team is required.' })
      return false
    }
    if (assignedToId && !(team.members || []).some((member) => sameId(member, assignedToId))) {
      res.status(400).json({ error: 'The assigned employee must belong to the selected team.' })
      return false
    }
    if (project && !(project.teams || []).some((id) => sameId(id, teamId))) {
      res.status(400).json({ error: 'The selected team does not belong to this project.' })
      return false
    }
  }

  if (assignedToId && project && !team) {
    const projectTeamIds = new Set((project.teams || []).map((id) => getId(id)))
    const employeeTeams = await Team.find({ members: assignedToId })
    const hasEligibleTeam = employeeTeams.some((employeeTeam) => employeeTeam.isActive !== false
      && projectTeamIds.has(getId(employeeTeam._id || employeeTeam.id)))
    if (!hasEligibleTeam) {
      res.status(400).json({ error: 'The assigned employee must belong to a team linked to this project.' })
      return false
    }
  }

  return true
}

function getId(value) {
  if (value === null || value === undefined) return ''
  if (typeof value === 'object') {
    if (value._id) return String(value._id)
    if (typeof value.toHexString === 'function') return value.toHexString()
    if (value.id) return String(value.id)
  }
  return String(value)
}

function getTaskDetails(task) {
  return [
    { label: 'Task', value: task.title },
    { label: 'Status', value: task.status },
    { label: 'Priority', value: task.priority },
    { label: 'Due date', value: task.dueDate },
    ...(task.assignee ? [{ label: 'Assigned to', value: task.assignee }] : []),
  ]
}

function sameId(left, right) {
  return getId(left) === getId(right)
}

async function getTaskTeamRecipients(teamId) {
  if (!teamId) return []
  const team = await Team.findById(teamId)
  return team ? [team.leader, ...(team.members || [])] : []
}

async function validateAttachmentOwner(taskInput, ownerId, res) {
  const uploadId = taskInput.attachment?.uploadId
  if (!uploadId) return true

  const upload = await Upload.findOne({ _id: uploadId, owner: ownerId })
  if (!upload) {
    res.status(400).json({ error: 'Attachment upload was not found for this account.' })
    return false
  }

  taskInput.attachment = {
    uploadId: upload._id,
    url: upload.url,
    name: upload.filename,
    publicId: upload.publicId,
    contentType: upload.contentType,
  }
  return true
}

module.exports = { listTasks, getTask, createTask, updateTask, deleteTask, listComments, createComment }
