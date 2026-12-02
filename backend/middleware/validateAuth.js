const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const usernamePattern = /^[a-zA-Z0-9._-]{3,30}$/

function isValidPassword(password) {
  return typeof password === 'string'
    && password.length >= 8
    && Buffer.byteLength(password, 'utf8') <= 72
}

function validateRegistration(req, res, next) {
  const { name, username, email, password } = req.body ?? {}

  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) {
    return res.status(400).json({ error: 'Name must be between 2 and 80 characters.' })
  }
  if (typeof username !== 'string' || !usernamePattern.test(username.trim())) {
    return res.status(400).json({ error: 'Username must be 3–30 characters using letters, numbers, dots, underscores, or hyphens.' })
  }
  if (typeof email !== 'string' || !emailPattern.test(email.trim())) {
    return res.status(400).json({ error: 'A valid email is required.' })
  }
  if (!isValidPassword(password)) {
    return res.status(400).json({ error: 'Password must be at least 8 characters and no more than 72 UTF-8 bytes.' })
  }

  req.authInput = {
    name: name.trim(),
    username: username.trim().toLowerCase(),
    email: email.trim().toLowerCase(),
    password,
  }
  return next()
}

function validateLogin(req, res, next) {
  const { username, password } = req.body ?? {}

  if (typeof username !== 'string' || !username.trim() || typeof password !== 'string' || !password) {
    return res.status(400).json({ error: 'Username and password are required.' })
  }
  if (Buffer.byteLength(password, 'utf8') > 72) {
    return res.status(400).json({ error: 'Invalid username or password.' })
  }

  req.authInput = { username: username.trim().toLowerCase(), password }
  return next()
}

module.exports = { validateRegistration, validateLogin }
