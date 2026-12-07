const User = require('../models/User')
const Team = require('../models/Team')
const Project = require('../models/Project')
const Task = require('../models/Task')

async function getDashboard(req, res) {
  const role = req.user.role || 'Employee'
  const taskFilter = role === 'Admin'
    ? {}
    : role === 'Manager'
      ? { $or: [{ owner: req.user.id }, { team: { $exists: true } }] }
      : { $or: [{ owner: req.user.id }, { assignedTo: req.user.id }] }

  const [totalUsers, activeUsers, totalTeams, projects, tasks] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ isActive: true }),
    Team.countDocuments({ isActive: true }),
    Project.find(role === 'Manager' ? { manager: req.user.id } : {}),
    Task.find(taskFilter),
  ])

  const statusSummary = {}
  for (const task of tasks) statusSummary[task.status] = (statusSummary[task.status] || 0) + 1
  const today = new Date().toISOString().slice(0, 10)
  const result = {
    users: { total: totalUsers, active: activeUsers },
    teams: { total: totalTeams },
    projects: {
      total: projects.length,
      active: projects.filter((project) => project.status === 'Active').length,
      completed: projects.filter((project) => project.status === 'Completed').length,
    },
    tasks: {
      total: tasks.length,
      statusSummary,
      overdue: tasks.filter((task) => task.status !== 'Completed' && task.dueDate < today).length,
    },
  }
  return res.json(result)
}

module.exports = { getDashboard }
