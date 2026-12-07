const mongoose = require('mongoose')
const User = require('../models/User')

function publicUser(user) {
  return {
    id: user.id || user._id.toString(),
    name: user.name,
    username: user.username,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
  }
}

async function listUsers(req, res) {
  const page = Math.max(1, Number(req.query.page) || 1)
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20))
  const filter = {}
  if (req.query.role) filter.role = req.query.role
  if (req.query.active !== undefined) filter.isActive = req.query.active === 'true'
  if (req.query.search) {
    filter.$or = [
      { name: { $regex: req.query.search, $options: 'i' } },
      { username: { $regex: req.query.search, $options: 'i' } },
      { email: { $regex: req.query.search, $options: 'i' } },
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
  return res.json(publicUser(user))
}

async function updateUser(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid user ID.' })
  const allowed = {}
  for (const key of ['name', 'role', 'isActive']) {
    if (req.body[key] !== undefined) allowed[key] = req.body[key]
  }
  if (allowed.role && !['Admin', 'Manager', 'Employee'].includes(allowed.role)) {
    return res.status(400).json({ error: 'Invalid user role.' })
  }
  const user = await User.findByIdAndUpdate(req.params.id, allowed, { new: true, runValidators: true })
  if (!user) return res.status(404).json({ error: 'User not found.' })
  return res.json(publicUser(user))
}

async function deleteUser(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid user ID.' })
  const user = await User.findByIdAndDelete(req.params.id)
  if (!user) return res.status(404).json({ error: 'User not found.' })
  return res.status(204).end()
}

module.exports = { listUsers, getUser, updateUser, deleteUser }
