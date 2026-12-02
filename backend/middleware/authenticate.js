const jwt = require('jsonwebtoken')
const User = require('../models/User')
const { getJwtSecret } = require('../config/authConfig')

async function authenticate(req, res, next) {
  const authorization = req.get('authorization')
  const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1]
  if (!token) return res.status(401).json({ error: 'Authentication is required.' })

  let payload
  try {
    payload = jwt.verify(token, getJwtSecret())
  } catch {
    return res.status(401).json({ error: 'Your session is invalid or has expired. Please sign in again.' })
  }

  const user = await User.findById(payload.sub)
  if (!user) return res.status(401).json({ error: 'Your account is no longer available.' })

  req.user = { id: user.id }
  return next()
}

module.exports = authenticate
