const mongoose = require('mongoose')
const Project = require('../models/Project')
const Task = require('../models/Task')
const Team = require('../models/Team')
const User = require('../models/User')
const { getTeamIds, canAccessProject } = require('../utils/accessScope')
const effectiveRole = require('../utils/effectiveRole')
const createActivity = require('../utils/createActivity')

async function listProjects(req, res) {
  const filter = {}
  if (req.user.role === 'Admin' && req.query.status) filter.status = req.query.status
  if (req.user.role === 'Employee') {
    const teamIds = await getTeamIds(req.user)
    filter.teams = { $in: teamIds }
  }
  const projects = await Project.find(filter).populate('manager', 'name username role').populate('teams', 'name')
  if (req.user.role === 'Employee') {
    return res.json(projects.map(serializeEmployeeProject))
  }
  const result = await Promise.all(projects.map(async (project) => {
    const tasks = await Task.find({ project: project._id })
    const completed = tasks.filter((task) => task.status === 'Completed').length
    const progress = tasks.length ? Math.round((completed / tasks.length) * 100) : project.progress || 0
    return { ...project.toObject(), progress }
  }))
  return res.json(result)
}

async function getProject(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid project ID.' })
  const project = await Project.findById(req.params.id).populate('manager', 'name username role').populate('teams', 'name')
  if (!project) return res.status(404).json({ error: 'Project not found.' })
  if (!await canAccessProject(req.user, project)) return res.status(404).json({ error: 'Project not found.' })
  if (req.user.role === 'Employee') return res.json(serializeEmployeeProject(project))
  return res.json(project)
}

async function createProject(req, res) {
  const { name, description = '', startDate, endDate, status = 'Planning', teams = [] } = req.body
  if (typeof name !== 'string' || name.trim().length < 2) {
    return res.status(400).json({ error: 'Project name must contain at least 2 characters.' })
  }
  if (!isValidDate(startDate) || !isValidDate(endDate) || endDate < startDate) {
    return res.status(400).json({ error: 'Project dates must be valid and the end date cannot precede the start date.' })
  }
  if (!Array.isArray(teams) || teams.some((id) => !mongoose.isValidObjectId(id))) {
    return res.status(400).json({ error: 'Project teams must be a list of valid team IDs.' })
  }
  if (!['Planning', 'Active', 'On Hold', 'Completed'].includes(status)) {
    return res.status(400).json({ error: 'Invalid project status.' })
  }
  const managerId = req.body.manager || req.user.id
  if (!mongoose.isValidObjectId(managerId)) {
    return res.status(400).json({ error: 'An active project manager is required.' })
  }
  const manager = await User.findById(managerId)
  if (!manager || effectiveRole(manager.role) !== 'Admin' || manager.isActive === false) {
    return res.status(400).json({ error: 'Project manager must be an active Admin.' })
  }
  const uniqueTeams = [...new Set(teams.map(String))]
  const teamFilter = { _id: { $in: uniqueTeams }, isActive: true }
  const validTeams = await Team.find(teamFilter).select('_id')
  if (validTeams.length !== uniqueTeams.length) {
    return res.status(403).json({ error: 'You can only assign active teams within your management scope.' })
  }
  const project = await Project.create({
    name: name.trim(), description, startDate, endDate, status,
    manager: managerId, teams: uniqueTeams,
  })
  const recipientIds = await getProjectRecipients(uniqueTeams)
  await createActivity({
    category: 'Project',
    type: 'project.created',
    message: `Project ${project.name} was created.`,
    details: [
      { label: 'Project', value: project.name },
      { label: 'Status', value: project.status },
      { label: 'Start date', value: project.startDate },
      { label: 'Due date', value: project.endDate },
    ],
    performedBy: req.user.id,
    recipientIds,
    targetProject: project._id || project.id,
    eventKey: `project.created:${project._id || project.id}`,
  })
  return res.status(201).json(project)
}

async function updateProject(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid project ID.' })
  const existingProject = await Project.findById(req.params.id)
  if (!existingProject) return res.status(404).json({ error: 'Project not found.' })
  const update = {}
  for (const key of ['name', 'description', 'startDate', 'endDate', 'status', 'teams']) {
    if (req.body[key] !== undefined) update[key] = req.body[key]
  }
  if (req.user.role === 'Admin' && req.body.manager !== undefined) update.manager = req.body.manager
  if (update.teams !== undefined) {
    if (!Array.isArray(update.teams) || update.teams.some((id) => !mongoose.isValidObjectId(id))) {
      return res.status(400).json({ error: 'Project teams must be a list of valid team IDs.' })
    }
    update.teams = [...new Set(update.teams.map(String))]
    const teamFilter = { _id: { $in: update.teams }, isActive: true }
    const validTeams = await Team.find(teamFilter).select('_id')
    if (validTeams.length !== update.teams.length) {
      return res.status(403).json({ error: 'You can only assign active teams within your management scope.' })
    }
  }
  const startDate = update.startDate || existingProject.startDate
  const endDate = update.endDate || existingProject.endDate
  if (!isValidDate(startDate) || !isValidDate(endDate) || endDate < startDate) {
    return res.status(400).json({ error: 'Project dates must be valid and the end date cannot precede the start date.' })
  }
  if (update.status && !['Planning', 'Active', 'On Hold', 'Completed'].includes(update.status)) {
    return res.status(400).json({ error: 'Invalid project status.' })
  }
  if (update.manager !== undefined) {
    const manager = await User.findById(update.manager)
    if (!manager || effectiveRole(manager.role) !== 'Admin' || manager.isActive === false) {
      return res.status(400).json({ error: 'Project manager must be an active Admin.' })
    }
  }
  const project = await Project.findByIdAndUpdate(req.params.id, update, { new: true, runValidators: true })
  if (!project) return res.status(404).json({ error: 'Project not found.' })
  const oldTeamIds = (existingProject.teams || []).map(getId)
  const newTeamIds = (project.teams || []).map(getId)
  const recipientIds = await getProjectRecipients([...new Set([...oldTeamIds, ...newTeamIds])])
  const statusChanged = update.status !== undefined && update.status !== existingProject.status
  if (statusChanged) {
    await createActivity({
      category: 'Project',
      type: 'project.status_changed',
      message: `Project ${project.name} status changed to ${project.status}.`,
      details: [
        { label: 'Project', value: project.name },
        { label: 'Previous status', value: existingProject.status },
        { label: 'Current status', value: project.status },
        { label: 'Due date', value: project.endDate },
      ],
      performedBy: req.user.id,
      recipientIds,
      targetProject: project._id || project.id,
      eventKey: `project.status_changed:${project._id || project.id}:${project.updatedAt?.getTime() || Date.now()}`,
    })
  }
  else if (Object.keys(update).some((key) => key !== 'status')) {
    await createActivity({
      category: 'Project',
      type: 'project.updated',
      message: `Project ${project.name} was updated.`,
      details: [
        { label: 'Project', value: project.name },
        { label: 'Status', value: project.status },
        { label: 'Due date', value: project.endDate },
        { label: 'Teams assigned', value: String((project.teams || []).length) },
      ],
      performedBy: req.user.id,
      recipientIds,
      targetProject: project._id || project.id,
      eventKey: `project.updated:${project._id || project.id}:${project.updatedAt?.getTime() || Date.now()}`,
    })
  }
  return res.json(project)
}

async function deleteProject(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid project ID.' })
  if (await Task.countDocuments({ project: req.params.id })) {
    return res.status(409).json({ error: 'Reassign or remove this project from its tasks before deleting it.' })
  }
  const project = await Project.findByIdAndDelete(req.params.id)
  if (!project) return res.status(404).json({ error: 'Project not found.' })
  return res.status(204).end()
}

function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

function serializeEmployeeProject(project) {
  return {
    id: project.id || project._id.toString(),
    name: project.name,
  }
}

async function getProjectRecipients(teamIds) {
  if (!teamIds.length) return []
  const teams = await Team.find({ _id: { $in: teamIds } }).select('members leader')
  return [...new Set(teams.flatMap((team) => [
    team.leader,
    ...(team.members || []),
  ]).map(getId).filter(Boolean))]
}

function getId(value) {
  if (!value) return ''
  if (typeof value === 'object') {
    if (value._id) return String(value._id)
    if (typeof value.toHexString === 'function') return value.toHexString()
    if (value.id) return String(value.id)
  }
  return String(value)
}

module.exports = { listProjects, getProject, createProject, updateProject, deleteProject }
