const express = require('express')
const authenticate = require('../middleware/authenticate')
const aiLimiter = require('../middleware/aiLimiter')
const { suggestTask, summarizeTask } = require('../controllers/aiController')

const router = express.Router()

router.use(authenticate)
router.post('/task-suggestion', aiLimiter, suggestTask)
router.post('/summarize', aiLimiter, summarizeTask)

module.exports = router
