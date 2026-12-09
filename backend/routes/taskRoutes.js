const express = require('express')
const authenticate = require('../middleware/authenticate')
const taskController = require('../controllers/taskController')
const validateTask = require('../middleware/validateTask')
const authorize = require('../middleware/authorize')

const router = express.Router()

router.use(authenticate)
router.get('/', taskController.listTasks)
router.get('/:id/comments', taskController.listComments)
router.post('/:id/comments', taskController.createComment)
router.get('/:id', taskController.getTask)
router.post('/', authorize('Admin'), validateTask, taskController.createTask)
router.put('/:id', validateTask, taskController.updateTask)
router.delete('/:id', authorize('Admin'), taskController.deleteTask)

module.exports = router
