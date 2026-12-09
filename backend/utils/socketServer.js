const { Server } = require('socket.io')
const jwt = require('jsonwebtoken')
const User = require('../models/User')
const Team = require('../models/Team')
const { getJwtSecret } = require('../config/authConfig')
const effectiveRole = require('./effectiveRole')

let socketServer

function readCookie(cookieHeader, name) {
  const cookie = cookieHeader?.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${name}=`))
  if (!cookie) return null
  try {
    return decodeURIComponent(cookie.slice(name.length + 1))
  } catch {
    return null
  }
}

function initializeSocketServer(httpServer) {
  const frontendOrigin = process.env.FRONTEND_ORIGIN || 'http://localhost:5173'
  const allowedOrigins = frontendOrigin.split(',').map((origin) => origin.trim()).filter(Boolean)
  socketServer = new Server(httpServer, {
    cors: { origin: allowedOrigins, credentials: true, methods: ['GET', 'POST'] },
  })

  socketServer.use(async (socket, next) => {
    try {
      const token = readCookie(socket.handshake.headers.cookie, 'pulseworks_token')
      if (!token) return next(new Error('Authentication is required.'))
      const payload = jwt.verify(token, getJwtSecret())
      const user = await User.findById(payload.sub)
      if (!user || user.isActive === false) return next(new Error('Your account is no longer available.'))
      socket.data.user = { id: user.id, role: effectiveRole(user.role) }
      return next()
    } catch (error) {
      return next(error instanceof jwt.JsonWebTokenError
        ? new Error('Your session is invalid or has expired.')
        : error)
    }
  })

  socketServer.on('connection', async (socket) => {
    const { id, role } = socket.data.user
    socket.join(`user:${id}`)
    if (role === 'Admin') socket.join('role:Admin')
    const teams = await Team.find({ $or: [{ leader: id }, { members: id }] }).select('_id')
    for (const team of teams) socket.join(`team:${team.id}`)
  })

  return socketServer
}

function getSocketServer() {
  return socketServer
}

function disconnectUserSockets(userId) {
  socketServer?.in(`user:${userId}`).disconnectSockets(true)
}

module.exports = { initializeSocketServer, getSocketServer, disconnectUserSockets }
