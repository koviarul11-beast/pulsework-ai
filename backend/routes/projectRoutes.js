const express = require('express')
const authenticate = require('../middleware/authenticate')
const authorize = require('../middleware/authorize')
const controller = require('../controllers/projectController')

const router = express.Router()
router.use(authenticate)
router.get('/', controller.listProjects)
router.get('/:id', controller.getProject)
router.post('/', authorize('Admin', 'Manager'), controller.createProject)
router.put('/:id', authorize('Admin', 'Manager'), controller.updateProject)
router.delete('/:id', authorize('Admin'), controller.deleteProject)

module.exports = router
