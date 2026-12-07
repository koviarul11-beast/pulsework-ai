const express = require('express')
const authenticate = require('../middleware/authenticate')
const authorize = require('../middleware/authorize')
const controller = require('../controllers/teamController')

const router = express.Router()
router.use(authenticate)
router.get('/', controller.listTeams)
router.get('/:id', controller.getTeam)
router.post('/', authorize('Admin', 'Manager'), controller.createTeam)
router.put('/:id', authorize('Admin', 'Manager'), controller.updateTeam)
router.delete('/:id', authorize('Admin'), controller.deleteTeam)

module.exports = router
