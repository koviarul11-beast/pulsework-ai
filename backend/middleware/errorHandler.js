const logger = require('../config/logger')

function notFoundHandler(_req, res) {
  res.status(404).json({ error: 'Route not found.' })
}

function errorHandler(error, _req, res, _next) {
  if (error instanceof require('multer').MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ error: 'File must be 10 MB or smaller.' })
    }
    return res.status(400).json({ error: error.message })
  }

  if (error.statusCode) {
    return res.status(error.statusCode).json({ error: error.message })
  }

  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Request body must contain valid JSON.' })
  }

  if (error.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request body is too large.' })
  }

  if (error.code === 11000) {
    return res.status(409).json({ error: 'An account with that username or email already exists.' })
  }

  if (error.name === 'ValidationError' || error.name === 'CastError') {
    return res.status(400).json({ error: error.message })
  }

  logger.error('Unhandled API error', {
    message: error.message,
    stack: error.stack,
  })
  return res.status(500).json({ error: 'Internal server error.' })
}

module.exports = { notFoundHandler, errorHandler }
