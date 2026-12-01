const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function validateEmployee(req, res, next) {
  const { name, email } = req.body ?? {}

  if (typeof name !== 'string' || !name.trim()) {
    return res.status(400).json({ error: 'Name is required.' })
  }

  if (typeof email !== 'string' || !emailPattern.test(email.trim())) {
    return res.status(400).json({ error: 'A valid email is required.' })
  }

  req.employeeInput = { name: name.trim(), email: email.trim() }
  next()
}

module.exports = validateEmployee
