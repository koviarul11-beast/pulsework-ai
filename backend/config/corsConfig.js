const cors = require('cors')

const frontendOrigin = process.env.FRONTEND_ORIGIN || 'http://localhost:5173'
const allowedOrigins = frontendOrigin.split(',').map((origin) => origin.trim()).filter(Boolean)

module.exports = cors({
  origin(requestOrigin, callback) {
    if (!requestOrigin) return callback(null, true)
    if (allowedOrigins.includes(requestOrigin)) return callback(null, true)
    return callback(null, false)
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true,
  optionsSuccessStatus: 204,
})
