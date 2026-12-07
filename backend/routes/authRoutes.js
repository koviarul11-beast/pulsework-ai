const express = require('express')
const authController = require('../controllers/authController')
const { validateRegistration, validateLogin } = require('../middleware/validateAuth')
const authenticate = require('../middleware/authenticate')

const router = express.Router()

router.post('/register', validateRegistration, authController.register)
router.post('/login', validateLogin, authController.login)
router.post('/logout', authController.logout)
router.get('/me', authenticate, authController.me)

module.exports = router
