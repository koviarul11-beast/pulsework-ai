const User = require('../models/User')
const Team = require('../models/Team')
const Project = require('../models/Project')
const Task = require('../models/Task')
const { getTeamIds, getProjectIds, getTaskAccessFilter } = require('../utils/accessScope')

async function getDashboard(req, res) {
  const role = req.user.role || 'Employee'
  const [teamIds, projectIds, taskFilter] = await Promise.all([
    getTeamIds(req.user),
    getProjectIds(req.user, null),
    getTaskAccessFilter(req.user),
  ])
  const teamFilter = role === 'Admin' ? { isActive: true } : { _id: { $in: teamIds }, isActive: true }
  const projectFilter = role === 'Admin'
    ? {}
    : { _id: { $in: projectIds } }
  const [teams, projects, tasks] = await Promise.all([
    Team.find(teamFilter),
    Project.find(projectFilter),
    Task.find(taskFilter),
  ])
  const userFilter = role === 'Admin'
    ? {}
    : { _id: req.user.id }
  const [totalUsers, activeUsers] = await Promise.all([
    User.countDocuments(userFilter),
    User.countDocuments({ ...userFilter, isActive: true }),
  ])

  const statusSummary = {}
  for (const task of tasks) statusSummary[task.status] = (statusSummary[task.status] || 0) + 1
  const today = new Date().toISOString().slice(0, 10)
  const result = {
    users: { total: totalUsers, active: activeUsers },
    teams: { total: teams.length },
    projects: role === 'Admin'
      ? {
          total: projects.length,
          active: projects.filter((project) => project.status === 'Active').length,
          completed: projects.filter((project) => project.status === 'Completed').length,
        }
      : { total: projects.length },
    tasks: {
      total: tasks.length,
      statusSummary,
      overdue: tasks.filter((task) => task.status !== 'Completed' && task.dueDate < today).length,
    },
  }
  return res.json(result)
}

module.exports = { getDashboard }
