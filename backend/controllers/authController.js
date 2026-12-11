const bcrypt = require('bcryptjs')
const { createHash } = require('crypto')
const jwt = require('jsonwebtoken')
const User = require('../models/User')
const LoginAttempt = require('../models/LoginAttempt')
const { getJwtSecret } = require('../config/authConfig')
const effectiveRole = require('../utils/effectiveRole')
const createActivity = require('../utils/createActivity')
const { disconnectUserSockets } = require('../utils/socketServer')

const passwordRounds = 12
const maxFailedLoginAttempts = 3
const loginLockoutDurationMs = 60 * 60 * 1000

function getUsernameKey(username) {
  return createHash('sha256').update(username.toLowerCase()).digest('hex')
}

function createToken(user) {
  return jwt.sign({ sub: user.id }, getJwtSecret(), { expiresIn: '7d' })
}

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    username: user.username,
    email: user.email,
    role: effectiveRole(user.role),
    isActive: user.isActive !== false,
  }
}

function setAuthCookie(res, token) {
  res.cookie('pulseworks_token', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  })
}

async function register(req, res) {
  const { name, username, email, password } = req.authInput
  const passwordHash = await bcrypt.hash(password, passwordRounds)
  const user = await User.create({ name, username, email, passwordHash, role: 'Employee' })
  const admins = await User.find({ role: { $in: ['Admin', 'admin'] }, isActive: true }).select('_id')
  await createActivity({
    category: 'Admin',
    type: 'user.created',
    message: `${user.name} joined Pulseworks.`,
    details: [
      { label: 'User', value: user.name },
      { label: 'Role', value: effectiveRole(user.role) },
      { label: 'Status', value: 'Active' },
    ],
    performedBy: user._id || user.id,
    recipientIds: admins.map((admin) => admin._id || admin.id),
    targetUser: user._id || user.id,
    eventKey: `user.created:${user._id || user.id}`,
  })
  const token = createToken(user)
  setAuthCookie(res, token)
  req.user = { id: user.id, role: effectiveRole(user.role) }

  return res.status(201).json({
    user: publicUser(user),
  })
}

async function login(req, res) {
  const { username, password, role } = req.authInput
  const usernameKey = getUsernameKey(username)
  const now = Date.now()
  const attempt = await LoginAttempt.findOne({ usernameKey })
  const lockedUntil = attempt?.lockedUntil ? new Date(attempt.lockedUntil).getTime() : 0

  if (lockedUntil > now) {
    res.set('Retry-After', String(Math.ceil((lockedUntil - now) / 1000)))
    return res.status(429).json({ error: 'Too many unsuccessful login attempts. Try again in 1 hour.' })
  }

  const user = await User.findOne({
    $or: [
      { username },
      { email: username },
    ],
  }).select('+passwordHash')

  if (!user || !(await bcrypt.compare(password, user.passwordHash))
    || (role && role !== effectiveRole(user.role))) {
    const updatedAttempt = await LoginAttempt.findOneAndUpdate(
      { usernameKey },
      {
        $inc: { failedAttempts: 1 },
        $setOnInsert: { usernameKey },
      },
      { new: true, upsert: true },
    )
    if (updatedAttempt.failedAttempts >= maxFailedLoginAttempts) {
      const newLockedUntil = new Date(Date.now() + loginLockoutDurationMs)
      await LoginAttempt.findOneAndUpdate(
        { usernameKey },
        { $set: { failedAttempts: 0, lockedUntil: newLockedUntil } },
        { new: true },
      )
      res.set('Retry-After', String(Math.ceil(loginLockoutDurationMs / 1000)))
      return res.status(429).json({ error: 'Too many unsuccessful login attempts. Try again in 1 hour.' })
    }
    return res.status(401).json({ error: 'Invalid username or password.' })
  }
  await LoginAttempt.deleteOne({ usernameKey })

  if (user.isActive === false) {
    return res.status(403).json({
      error: 'Your account has been deactivated. Please contact your workspace administrator for assistance.',
    })
  }
  req.user = { id: user.id, role: effectiveRole(user.role) }

  const token = createToken(user)
  setAuthCookie(res, token)
  return res.json({
    user: publicUser(user),
  })
}

async function me(req, res) {
  const user = await User.findById(req.user.id)
  if (!user) return res.status(401).json({ error: 'Your account is no longer available.' })
  return res.json({ user: publicUser(user) })
}

function logout(req, res) {
  const token = req.cookies?.pulseworks_token
  if (token) {
    try {
      const payload = jwt.verify(token, getJwtSecret())
      if (payload.sub) {
        req.user = { id: payload.sub }
        disconnectUserSockets(payload.sub)
      }
    } catch (error) {
      if (!(error instanceof jwt.JsonWebTokenError)) throw error
    }
  }
  res.clearCookie('pulseworks_token', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
  })
  return res.json({ message: 'Signed out successfully.' })
}

module.exports = { register, login, me, logout }
