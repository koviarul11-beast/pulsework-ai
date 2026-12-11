const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const usernamePattern = /^[a-zA-Z0-9._-]{3,30}$/

function isValidPassword(password) {
  return typeof password === 'string'
    && password.length >= 8
    && Buffer.byteLength(password, 'utf8') <= 72
}

function validateRegistration(req, res, next) {
  const { name, username, email, password, role } = req.body ?? {}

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
  if (role !== undefined && role !== 'Employee') {
    return res.status(400).json({ error: 'Public registration is limited to the Employee role.' })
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
  const { username, password, role } = req.body ?? {}

  if (typeof username !== 'string' || !username.trim() || typeof password !== 'string' || !password) {
    return res.status(400).json({ error: 'Username or email and password are required.' })
  }
  if (Buffer.byteLength(password, 'utf8') > 72) {
    return res.status(400).json({ error: 'Invalid username or password.' })
  }
  if (role !== undefined && !['Admin', 'Employee'].includes(role)) {
    return res.status(400).json({ error: 'Choose a valid account role.' })
  }

  req.authInput = { username: username.trim().toLowerCase(), password, role }
  return next()
}

module.exports = { validateRegistration, validateLogin }
