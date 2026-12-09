const fs = require('fs')
const path = require('path')
const winston = require('winston')
const DailyRotateFile = require('winston-daily-rotate-file')

const logsDirectory = path.join(__dirname, '..', 'logs')
fs.mkdirSync(logsDirectory, { recursive: true })

const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  defaultMeta: { service: 'pulseworks-api' },
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json(),
  ),
  transports: [
    new DailyRotateFile({
      filename: path.join(logsDirectory, 'application-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      maxSize: '20m',
      maxFiles: '14d',
      zippedArchive: true,
    }),
    new DailyRotateFile({
      filename: path.join(logsDirectory, 'error-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      level: 'error',
      maxSize: '20m',
      maxFiles: '30d',
      zippedArchive: true,
    }),
  ],
  exitOnError: false,
})

logger.add(new winston.transports.Console({
  format: process.env.NODE_ENV === 'production'
    ? winston.format.json()
    : winston.format.combine(
      winston.format.colorize(),
      winston.format.timestamp(),
      winston.format.printf(({ timestamp, level, message, ...metadata }) => {
        const details = Object.keys(metadata).length ? ` ${JSON.stringify(metadata)}` : ''
        return `${timestamp} ${level}: ${message}${details}`
      }),
    ),
}))

module.exports = logger
