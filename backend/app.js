const express = require('express')
const fs = require('fs')
const mongoose = require('mongoose')
const path = require('path')
const cookieParser = require('cookie-parser')
const corsMiddleware = require('./config/corsConfig')
const helmetMiddleware = require('./config/helmetConfig')
const authRoutes = require('./routes/authRoutes')
const taskRoutes = require('./routes/taskRoutes')
const uploadRoutes = require('./routes/uploadRoutes')
const aiRoutes = require('./routes/aiRoutes')
const userRoutes = require('./routes/userRoutes')
const teamRoutes = require('./routes/teamRoutes')
const projectRoutes = require('./routes/projectRoutes')
const dashboardRoutes = require('./routes/dashboardRoutes')
const activityRoutes = require('./routes/activityRoutes')
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler')
const requestLogger = require('./middleware/requestLogger')

function createApp() {
  const app = express()

  app.use(helmetMiddleware)
  app.use(corsMiddleware)
  app.use(cookieParser())
  app.use(express.json({ limit: '10kb' }))
  app.use(requestLogger)

  const frontendBuild = path.join(__dirname, '..', 'dist')
  const hasFrontendBuild = process.env.NODE_ENV === 'production'
    && fs.existsSync(path.join(frontendBuild, 'index.html'))
  if (hasFrontendBuild) app.use(express.static(frontendBuild))

  app.get('/', (_req, res) => {
    res.json({
      message: 'Pulseworks API is running.',
      auth: '/api/auth',
      tasks: '/api/tasks',
      uploads: '/api/uploads',
      ai: '/api/ai',
    })
  })

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    })
  })
  app.use('/api/auth', authRoutes)
  app.use('/api/tasks', taskRoutes)
  app.use('/api/uploads', uploadRoutes)
  app.use('/api/ai', aiRoutes)
  app.use('/api/users', userRoutes)
  app.use('/api/teams', teamRoutes)
  app.use('/api/projects', projectRoutes)
  app.use('/api/dashboard', dashboardRoutes)
  app.use('/api', activityRoutes)

  if (hasFrontendBuild) {
    app.get('/{*path}', (req, res, next) => {
      if (req.path.startsWith('/api/')) return next()
      return res.sendFile(path.join(frontendBuild, 'index.html'))
    })
  }

  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}

module.exports = createApp
