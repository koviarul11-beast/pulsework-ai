const express = require('express')
const corsMiddleware = require('./config/corsConfig')
const helmetMiddleware = require('./config/helmetConfig')
const employeeRoutes = require('./routes/employeeRoutes')
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler')

function createApp() {
  const app = express()

  app.use(helmetMiddleware)
  app.use(corsMiddleware)
  app.use(express.json({ limit: '10kb' }))

  app.get('/', (_req, res) => {
    res.json({
      message: 'Pulseworks API is running.',
      employees: '/api/employees',
    })
  })

  app.use('/api/employees', employeeRoutes)
  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}

module.exports = createApp
