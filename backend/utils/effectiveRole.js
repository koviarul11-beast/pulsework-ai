function effectiveRole(role) {
  return String(role || '').toLowerCase() === 'admin' ? 'Admin' : 'Employee'
}

module.exports = effectiveRole
