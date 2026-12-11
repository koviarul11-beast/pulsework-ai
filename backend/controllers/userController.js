const mongoose = require('mongoose')
const User = require('../models/User')
const Team = require('../models/Team')
const Project = require('../models/Project')
const Task = require('../models/Task')
const effectiveRole = require('../utils/effectiveRole')
const createActivity = require('../utils/createActivity')

function publicUser(user) {
  return {
    id: user.id || user._id.toString(),
    name: user.name,
    username: user.username,
    email: user.email,
    role: effectiveRole(user.role),
    isActive: user.isActive,
  }
}

async function listUsers(req, res) {
  const page = Math.max(1, Number(req.query.page) || 1)
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20))
  const filter = {}
  if (req.user.role !== 'Admin') {
    return res.status(403).json({ error: 'You do not have permission to view user records.' })
  }
  if (req.user.role === 'Admin' && req.query.role) {
    filter.role = req.query.role === 'Admin'
      ? { $in: ['Admin', 'admin'] }
      : req.query.role
  }
  if (req.user.role === 'Admin' && req.query.active !== undefined) filter.isActive = req.query.active === 'true'
  if (req.query.search) {
    const search = req.query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    filter.$or = [
      { name: { $regex: search, $options: 'i' } },
      { username: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
    ]
  }
  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    User.countDocuments(filter),
  ])
  return res.json({ users: users.map(publicUser), pagination: { page, limit, total, pages: Math.ceil(total / limit) } })
}

async function getUser(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid user ID.' })
  const user = await User.findById(req.params.id)
  if (!user) return res.status(404).json({ error: 'User not found.' })
  if (req.user.role !== 'Admin') {
    return res.status(403).json({ error: 'You do not have permission to view this user.' })
  }
  return res.json(publicUser(user))
}

async function updateUser(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid user ID.' })
  const allowed = {}
  for (const key of ['name', 'role', 'isActive']) {
    if (req.body[key] !== undefined) allowed[key] = req.body[key]
  }
  if (allowed.role && !['Admin', 'Employee'].includes(allowed.role)) {
    return res.status(400).json({ error: 'Invalid user role.' })
  }
  const existingUser = await User.findById(req.params.id)
  if (!existingUser) return res.status(404).json({ error: 'User not found.' })
  if (existingUser.role === 'Manager' && allowed.role === 'Employee') {
    const [ledTeams, managedProjects] = await Promise.all([
      Team.countDocuments({ leader: existingUser._id }),
      Project.countDocuments({ manager: existingUser._id }),
    ])
    if (ledTeams || managedProjects) {
      return res.status(409).json({ error: 'Reassign this Manager’s teams and projects before changing their role.' })
    }
  }
  const removesActiveAdmin = effectiveRole(existingUser.role) === 'Admin'
    && existingUser.isActive !== false
    && (allowed.role && allowed.role !== 'Admin' || allowed.isActive === false)
  if (removesActiveAdmin && await User.countDocuments({ role: { $in: ['Admin', 'admin'] }, isActive: true }) <= 1) {
    return res.status(409).json({ error: 'The last active Admin cannot be demoted or deactivated.' })
  }
  const statusChanged = allowed.isActive !== undefined && allowed.isActive !== existingUser.isActive
  const roleChanged = allowed.role !== undefined && allowed.role !== existingUser.role
  const nameChanged = allowed.name !== undefined && allowed.name !== existingUser.name
  const user = await User.findByIdAndUpdate(req.params.id, allowed, { new: true, runValidators: true })
  if (!user) return res.status(404).json({ error: 'User not found.' })
  const adminRecipients = await User.find({ role: { $in: ['Admin', 'admin'] }, isActive: true }).select('_id')
  const recipients = adminRecipients.map((admin) => admin._id || admin.id)
  if (statusChanged || roleChanged || nameChanged) {
    const type = statusChanged
      ? (allowed.isActive ? 'user.activated' : 'user.deactivated')
      : 'user.updated'
    const action = type === 'user.activated' ? 'was activated'
      : type === 'user.deactivated' ? 'was deactivated' : 'was updated'
    await createActivity({
      category: 'Admin',
      type,
      message: `${user.name} ${action}.`,
      details: [
        { label: 'User', value: user.name },
        { label: 'Role', value: effectiveRole(user.role) },
        { label: 'Status', value: user.isActive === false ? 'Inactive' : 'Active' },
      ],
      performedBy: req.user.id,
      recipientIds: recipients,
      targetUser: user._id || user.id,
      eventKey: `${type}:${user._id || user.id}:${user.updatedAt?.getTime() || Date.now()}`,
    })
  }
  return res.json(publicUser(user))
}

async function deleteUser(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid user ID.' })
  const existingUser = await User.findById(req.params.id)
  if (!existingUser) return res.status(404).json({ error: 'User not found.' })
  const [ledTeams, managedProjects, assignedTasks] = await Promise.all([
    Team.countDocuments({ $or: [{ leader: existingUser._id }, { members: existingUser._id }] }),
    Project.countDocuments({ $or: [{ manager: existingUser._id }, { teams: { $in: await getTeamIdsForUser(existingUser) } }] }),
    Task.countDocuments({ $or: [{ assignedTo: existingUser._id }, { owner: existingUser._id }] }),
  ])
  if (ledTeams || managedProjects || assignedTasks) {
    return res.status(409).json({ error: 'Reassign this user’s teams, projects, and tasks before deleting the account.' })
  }
  if (effectiveRole(existingUser.role) === 'Admin' && existingUser.isActive !== false
    && await User.countDocuments({ role: { $in: ['Admin', 'admin'] }, isActive: true }) <= 1) {
    return res.status(409).json({ error: 'The last active Admin cannot be deleted.' })
  }
  const user = await User.findByIdAndDelete(req.params.id)
  if (!user) return res.status(404).json({ error: 'User not found.' })
  return res.status(204).end()
}

async function getTeamIdsForUser(user) {
  const teams = await Team.find({ $or: [{ leader: user._id }, { members: user._id }] }).select('_id')
  return teams.map((team) => team._id)
}

module.exports = { listUsers, getUser, updateUser, deleteUser }
