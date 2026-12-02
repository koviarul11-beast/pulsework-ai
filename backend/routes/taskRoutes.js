const express = require('express')
const authenticate = require('../middleware/authenticate')
const taskController = require('../controllers/taskController')
const validateTask = require('../middleware/validateTask')

const router = express.Router()

router.use(authenticate)
router.get('/', taskController.listTasks)
router.get('/:id', taskController.getTask)
router.post('/', validateTask, taskController.createTask)
router.put('/:id', validateTask, taskController.updateTask)
router.delete('/:id', taskController.deleteTask)

module.exports = router
