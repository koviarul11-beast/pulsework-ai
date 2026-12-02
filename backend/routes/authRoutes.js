const express = require('express')
const authController = require('../controllers/authController')
const { validateRegistration, validateLogin } = require('../middleware/validateAuth')

const router = express.Router()

router.post('/register', validateRegistration, authController.register)
router.post('/login', validateLogin, authController.login)

module.exports = router
