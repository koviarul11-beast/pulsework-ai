const cors = require('cors')

const frontendOrigin = process.env.FRONTEND_ORIGIN || 'http://localhost:5173'

module.exports = cors({
  origin(requestOrigin, callback) {
    if (!requestOrigin) return callback(null, false)
    return callback(null, requestOrigin === frontendOrigin)
  },
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true,
  optionsSuccessStatus: 204,
})
