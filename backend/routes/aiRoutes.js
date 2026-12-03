const express = require('express')
const authenticate = require('../middleware/authenticate')
const { suggestTask } = require('../controllers/aiController')

const router = express.Router()

router.use(authenticate)
router.post('/task-suggestion', suggestTask)

module.exports = router
