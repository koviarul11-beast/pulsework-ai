const employeeStore = require('../data/employees')

function parseEmployeeId(value, res) {
  const id = Number(value)
  if (!Number.isSafeInteger(id) || id < 1) {
    res.status(400).json({ error: 'Employee ID must be a positive integer.' })
    return null
  }

  return id
}

function listEmployees(_req, res) {
  res.json(employeeStore.getEmployees())
}

function getEmployee(req, res) {
  const id = parseEmployeeId(req.params.id, res)
  if (id === null) return

  const employee = employeeStore.getEmployeeById(id)
  if (!employee) return res.status(404).json({ error: 'Employee not found.' })
  return res.json(employee)
}

function createEmployee(req, res) {
  const employee = employeeStore.createEmployee(req.employeeInput)
  return res.status(201).json(employee)
}

function updateEmployee(req, res) {
  const id = parseEmployeeId(req.params.id, res)
  if (id === null) return

  const employee = employeeStore.updateEmployee(id, req.employeeInput)
  if (!employee) return res.status(404).json({ error: 'Employee not found.' })
  return res.json(employee)
}

function deleteEmployee(req, res) {
  const id = parseEmployeeId(req.params.id, res)
  if (id === null) return

  if (!employeeStore.deleteEmployee(id)) {
    return res.status(404).json({ error: 'Employee not found.' })
  }

  return res.status(204).end()
}

module.exports = {
  listEmployees,
  getEmployee,
  createEmployee,
  updateEmployee,
  deleteEmployee,
}
