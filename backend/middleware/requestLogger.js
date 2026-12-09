const logger = require('../config/logger')

function requestLogger(req, res, next) {
  const startedAt = Date.now()
  res.on('finish', () => {
    const statusCode = res.statusCode
    const level = statusCode >= 500 ? 'error' : statusCode >= 400 ? 'warn' : 'info'
    logger.log({
      level,
      message: 'HTTP request',
      action: ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) ? 'mutation' : 'request',
      actorId: req.user?.id || null,
      actorRole: req.user?.role || null,
      method: req.method,
      path: req.originalUrl.split('?')[0],
      statusCode,
      durationMs: Date.now() - startedAt,
    })
  })
  next()
}

module.exports = requestLogger
