const employees = [
  { id: 1, name: 'Jordan Lee', email: 'jordan@example.com' },
  { id: 2, name: 'Sam Rivera', email: 'sam@example.com' },
]

let nextId = employees.length + 1

function getEmployees() {
  return employees
}

function getEmployeeById(id) {
  return employees.find((employee) => employee.id === id)
}

function createEmployee({ name, email }) {
  const employee = { id: nextId++, name, email }
  employees.push(employee)
  return employee
}

function updateEmployee(id, { name, email }) {
  const employee = getEmployeeById(id)
  if (!employee) return null

  employee.name = name
  employee.email = email
  return employee
}

function deleteEmployee(id) {
  const index = employees.findIndex((employee) => employee.id === id)
  if (index === -1) return false

  employees.splice(index, 1)
  return true
}

module.exports = {
  getEmployees,
  getEmployeeById,
  createEmployee,
  updateEmployee,
  deleteEmployee,
}
