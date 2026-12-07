const express = require('express')
const authenticate = require('../middleware/authenticate')
const authorize = require('../middleware/authorize')
const controller = require('../controllers/userController')

const router = express.Router()
router.use(authenticate)
router.use(authorize('Admin'))
router.get('/', controller.listUsers)
router.get('/:id', controller.getUser)
router.put('/:id', controller.updateUser)
router.delete('/:id', controller.deleteUser)

module.exports = router
