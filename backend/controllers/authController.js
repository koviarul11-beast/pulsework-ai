const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const User = require('../models/User')
const { getJwtSecret } = require('../config/authConfig')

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
  }
}

async function register(req, res) {
  const { name, username, email, password } = req.authInput
  const passwordHash = await bcrypt.hash(password, passwordRounds)
  const user = await User.create({ name, username, email, passwordHash })

  return res.status(201).json({
    token: createToken(user),
    user: publicUser(user),
  })
}

async function login(req, res) {
  const { username, password } = req.authInput
  const user = await User.findOne({ username }).select('+passwordHash')

  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(401).json({ error: 'Invalid username or password.' })
  }

  return res.json({
    token: createToken(user),
    user: publicUser(user),
  })
}

module.exports = { register, login }
