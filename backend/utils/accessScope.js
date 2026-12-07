const Team = require('../models/Team')
const Project = require('../models/Project')

async function getTeamIds(user) {
  if (user.role === 'Admin') return null
  const teams = await Team.find({ members: user.id, isActive: true }).select('_id')
  return teams.map((team) => team._id)
}

async function getProjectIds(user, teamIds) {
  if (user.role === 'Admin') return null
  const teams = teamIds || await getTeamIds(user)
  const filter = { teams: { $in: teams } }
  const projects = await Project.find(filter).select('_id')
  return projects.map((project) => project._id)
}

async function getTaskAccessFilter(user) {
  if (user.role === 'Admin') return {}
  if (user.role === 'Employee') {
    return { assignedTo: user.id }
  }

  const [teamIds, projectIds] = await Promise.all([
    getTeamIds(user),
    getProjectIds(user, null),
  ])
  return {
    $or: [
      { owner: user.id },
      { team: { $in: teamIds } },
      { project: { $in: projectIds } },
    ],
  }
}

async function canAccessProject(user, project) {
  if (user.role === 'Admin') return true
  const teamIds = await getTeamIds(user)
  return project.teams.some((team) => {
    const teamId = team?._id || team
    return teamIds.some((id) => id.toString() === teamId.toString())
  })
}

module.exports = { getTeamIds, getProjectIds, getTaskAccessFilter, canAccessProject }
