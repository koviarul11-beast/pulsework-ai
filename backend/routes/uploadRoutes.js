const express = require('express')
const multer = require('multer')
const authenticate = require('../middleware/authenticate')
const authorize = require('../middleware/authorize')
const { uploadFile } = require('../controllers/uploadController')

const router = express.Router()
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter(_req, file, callback) {
    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/gif',
      'application/pdf',
    ]

    if (!allowedTypes.includes(file.mimetype)) {
      const error = new Error('Only JPEG, PNG, WEBP, GIF, and PDF files are allowed.')
      error.statusCode = 400
      return callback(error)
    }

    return callback(null, true)
  },
})

router.use(authenticate)
router.use(authorize('Admin'))
router.post('/', upload.single('file'), uploadFile)

module.exports = router
