const express = require('express')
const corsMiddleware = require('./config/corsConfig')
const helmetMiddleware = require('./config/helmetConfig')
const authRoutes = require('./routes/authRoutes')
const taskRoutes = require('./routes/taskRoutes')
const uploadRoutes = require('./routes/uploadRoutes')
const aiRoutes = require('./routes/aiRoutes')
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler')

function createApp() {
  const app = express()

  app.use(helmetMiddleware)
  app.use(corsMiddleware)
  app.use(express.json({ limit: '10kb' }))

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
    res.json({ status: 'ok' })
  })
  app.use('/api/auth', authRoutes)
  app.use('/api/tasks', taskRoutes)
  app.use('/api/uploads', uploadRoutes)
  app.use('/api/ai', aiRoutes)
  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}

module.exports = createApp
