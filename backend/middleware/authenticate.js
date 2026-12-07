const jwt = require('jsonwebtoken')
const User = require('../models/User')
const { getJwtSecret } = require('../config/authConfig')
const effectiveRole = require('../utils/effectiveRole')

async function authenticate(req, res, next) {
  const authorization = req.get('authorization')
  const bearerToken = authorization?.match(/^Bearer\s+(.+)$/i)?.[1]
  const token = req.cookies?.pulseworks_token || bearerToken
  if (!token) return res.status(401).json({ error: 'Authentication is required.' })

  let payload
  try {
    payload = jwt.verify(token, getJwtSecret())
  } catch {
    return res.status(401).json({ error: 'Your session is invalid or has expired. Please sign in again.' })
  }

  const user = await User.findById(payload.sub)
  if (!user || user.isActive === false) return res.status(401).json({ error: 'Your account is no longer available.' })

  req.user = {
    id: user.id,
    role: effectiveRole(user.role),
  }
  return next()
}

module.exports = authenticate
