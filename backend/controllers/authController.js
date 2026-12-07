const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const User = require('../models/User')
const { getJwtSecret } = require('../config/authConfig')
const effectiveRole = require('../utils/effectiveRole')

const passwordRounds = 12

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
  const token = createToken(user)
  setAuthCookie(res, token)

  return res.status(201).json({
    user: publicUser(user),
  })
}

async function login(req, res) {
  const { username, password, role } = req.authInput
  const user = await User.findOne({ username }).select('+passwordHash')

  if (!user || user.isActive === false || !(await bcrypt.compare(password, user.passwordHash))
    || (role && role !== effectiveRole(user.role))) {
    return res.status(401).json({ error: 'Invalid username or password.' })
  }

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

function logout(_req, res) {
  res.clearCookie('pulseworks_token', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
  })
  return res.json({ message: 'Signed out successfully.' })
}

module.exports = { register, login, me, logout }
