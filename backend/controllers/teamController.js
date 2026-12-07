const mongoose = require('mongoose')
const Team = require('../models/Team')
const User = require('../models/User')
const Project = require('../models/Project')
const Task = require('../models/Task')
const { getTeamIds } = require('../utils/accessScope')
const effectiveRole = require('../utils/effectiveRole')

async function listTeams(req, res) {
  const teamIds = await getTeamIds(req.user)
  const filter = teamIds ? { _id: { $in: teamIds } } : {}
  const teams = await Team.find(filter).populate('leader', 'name username role').populate('members', 'name username role').sort({ name: 1 })
  return res.json(teams.map((team) => serializeTeam(team, req.user.role)))
}

async function getTeam(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid team ID.' })
  const team = await Team.findById(req.params.id).populate('leader', 'name username role').populate('members', 'name username role')
  if (!team) return res.status(404).json({ error: 'Team not found.' })
  const teamIds = await getTeamIds(req.user)
  if (teamIds && !teamIds.some((id) => id.toString() === team.id)) {
    return res.status(404).json({ error: 'Team not found.' })
  }
  return res.json(serializeTeam(team, req.user.role))
}

async function createTeam(req, res) {
  const { name, description = '', leader = req.user.id, members = [] } = req.body
  if (typeof name !== 'string' || name.trim().length < 2) {
    return res.status(400).json({ error: 'Team name must contain at least 2 characters.' })
  }
  const leaderUser = await User.findById(leader)
  if (!leaderUser || leaderUser.isActive === false || effectiveRole(leaderUser.role) !== 'Admin') {
    return res.status(400).json({ error: 'Team leader must be an active Admin.' })
  }
  if (!Array.isArray(members) || members.some((id) => !mongoose.isValidObjectId(id))) {
    return res.status(400).json({ error: 'Team members must be a list of valid user IDs.' })
  }
  const uniqueMembers = [...new Set([leader, ...members].map(String))]
  const activeUsers = await User.find({ _id: { $in: uniqueMembers }, isActive: true }).select('_id role')
  if (activeUsers.length !== uniqueMembers.length || members.some((id) => {
    const member = activeUsers.find((user) => user._id.toString() === id.toString())
    return !member || !['Employee', 'Manager'].includes(member.role)
  })) {
    return res.status(400).json({ error: 'Team members must be active employees.' })
  }
  const team = await Team.create({ name: name.trim(), description, leader, members: uniqueMembers })
  return res.status(201).json(team)
}

async function updateTeam(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid team ID.' })
  const existingTeam = await Team.findById(req.params.id)
  if (!existingTeam) return res.status(404).json({ error: 'Team not found.' })
  const allowed = {}
  for (const key of ['name', 'description', 'members', 'isActive']) {
    if (req.body[key] !== undefined) allowed[key] = req.body[key]
  }
  if (req.body.leader !== undefined) {
    const leader = await User.findById(req.body.leader)
    if (!leader || leader.isActive === false || effectiveRole(leader.role) !== 'Admin') {
      return res.status(400).json({ error: 'Team leader must be an active Admin.' })
    }
    allowed.leader = req.body.leader
  }
  if (allowed.members !== undefined) {
    if (!Array.isArray(allowed.members) || allowed.members.some((id) => !mongoose.isValidObjectId(id))) {
      return res.status(400).json({ error: 'Team members must be a list of valid user IDs.' })
    }
    allowed.members = [...new Set(allowed.members.map(String))]
    const activeMembers = await User.find({
      _id: { $in: allowed.members },
      role: { $in: ['Employee', 'Manager'] },
      isActive: true,
    }).select('_id')
    if (activeMembers.length !== allowed.members.length) {
      return res.status(400).json({ error: 'Team members must be active employees.' })
    }
    allowed.members = [...new Set([...allowed.members, (allowed.leader || existingTeam.leader).toString()])]
  }
  const team = await Team.findByIdAndUpdate(req.params.id, allowed, { new: true, runValidators: true })
  if (!team) return res.status(404).json({ error: 'Team not found.' })
  return res.json(team)
}

async function deleteTeam(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid team ID.' })
  const [projectCount, taskCount] = await Promise.all([
    Project.countDocuments({ teams: req.params.id }),
    Task.countDocuments({ team: req.params.id }),
  ])
  if (projectCount || taskCount) {
    return res.status(409).json({ error: 'Reassign or remove this team from its projects and tasks before deleting it.' })
  }
  const team = await Team.findByIdAndDelete(req.params.id)
  if (!team) return res.status(404).json({ error: 'Team not found.' })
  return res.status(204).end()
}

function serializeTeam(team, role) {
  if (role === 'Admin') return team
  const serializePerson = (person) => person && ({
    id: person.id || person._id?.toString(),
    name: person.name,
  })
  return {
    id: team.id || team._id.toString(),
    name: team.name,
    leader: serializePerson(team.leader),
    members: (team.members || []).map(serializePerson).filter(Boolean),
  }
}

module.exports = { listTeams, getTeam, createTeam, updateTeam, deleteTeam }
