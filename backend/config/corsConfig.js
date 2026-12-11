const cors = require('cors')

const frontendOrigin = process.env.FRONTEND_ORIGIN || 'http://localhost:5173'
const allowedOrigins = new Set([
  ...frontendOrigin.split(',').map((origin) => origin.trim()).filter(Boolean),
  'https://pulsework-ai-eta.vercel.app',
  'https://pulse-work-ai-five.vercel.app',
])

module.exports = cors({
  origin(requestOrigin, callback) {
    if (!requestOrigin) return callback(null, true)
    if (allowedOrigins.has(requestOrigin)) return callback(null, true)
    return callback(null, false)
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true,
  optionsSuccessStatus: 204,
})
