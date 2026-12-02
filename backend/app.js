const express = require('express')
const corsMiddleware = require('./config/corsConfig')
const helmetMiddleware = require('./config/helmetConfig')
const authRoutes = require('./routes/authRoutes')
const taskRoutes = require('./routes/taskRoutes')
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
    })
  })

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' })
  })
  app.use('/api/auth', authRoutes)
  app.use('/api/tasks', taskRoutes)
  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}

module.exports = createApp
