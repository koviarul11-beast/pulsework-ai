const express = require('express')
const authenticate = require('../middleware/authenticate')
const authorize = require('../middleware/authorize')
const controller = require('../controllers/userController')

const router = express.Router()
router.use(authenticate, authorize('Admin'))
router.get('/', controller.listUsers)
router.get('/:id', controller.getUser)
router.put('/:id', authorize('Admin'), controller.updateUser)
router.delete('/:id', authorize('Admin'), controller.deleteUser)

module.exports = router
