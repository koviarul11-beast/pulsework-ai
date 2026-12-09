const mongoose = require('mongoose')
const Team = require('../models/Team')
const User = require('../models/User')
const Project = require('../models/Project')
const Task = require('../models/Task')
const { getTeamIds } = require('../utils/accessScope')
const effectiveRole = require('../utils/effectiveRole')
const createActivity = require('../utils/createActivity')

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
  await createActivity({
    category: 'Team',
    type: 'team.created',
    message: `Team ${team.name} was created.`,
    details: [
      { label: 'Team', value: team.name },
      { label: 'Members', value: String((team.members || []).length) },
    ],
    performedBy: req.user.id,
    recipientIds: [team.leader, ...(team.members || [])],
    targetTeam: team._id || team.id,
    eventKey: `team.created:${team._id || team.id}`,
  })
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
  const recipients = [...new Set([
    existingTeam.leader,
    ...(existingTeam.members || []),
    team.leader,
    ...(team.members || []),
  ].map(getId).filter(Boolean))]
  const oldMembers = new Set((existingTeam.members || []).map(getId))
  const newMembers = new Set((team.members || []).map(getId))
  const addedMembers = [...newMembers].filter((id) => !oldMembers.has(id))
  const removedMembers = [...oldMembers].filter((id) => !newMembers.has(id))
  for (const memberId of addedMembers) {
    await createActivity({
      category: 'Team',
      type: 'team.member_added',
      message: `A member was added to ${team.name}.`,
      details: [
        { label: 'Team', value: team.name },
        { label: 'Change', value: 'A member was added' },
      ],
      performedBy: req.user.id,
      recipientIds: recipients,
      targetUser: memberId,
      targetTeam: team._id || team.id,
      eventKey: `team.member_added:${team._id || team.id}:${memberId}:${team.updatedAt?.getTime() || Date.now()}`,
    })
  }
  for (const memberId of removedMembers) {
    await createActivity({
      category: 'Team',
      type: 'team.member_removed',
      message: `A member was removed from ${team.name}.`,
      details: [
        { label: 'Team', value: team.name },
        { label: 'Change', value: 'A member was removed' },
      ],
      performedBy: req.user.id,
      recipientIds: recipients,
      targetUser: memberId,
      targetTeam: team._id || team.id,
      eventKey: `team.member_removed:${team._id || team.id}:${memberId}:${team.updatedAt?.getTime() || Date.now()}`,
    })
  }
  const nonMemberFieldsChanged = Object.keys(allowed).some((key) => key !== 'members')
  if (nonMemberFieldsChanged) {
    await createActivity({
      category: 'Team',
      type: 'team.updated',
      message: `Team ${team.name} was updated.`,
      details: [
        { label: 'Team', value: team.name },
        { label: 'Members', value: String((team.members || []).length) },
        { label: 'Status', value: team.isActive === false ? 'Inactive' : 'Active' },
      ],
      performedBy: req.user.id,
      recipientIds: recipients,
      targetTeam: team._id || team.id,
      eventKey: `team.updated:${team._id || team.id}:${team.updatedAt?.getTime() || Date.now()}`,
    })
  }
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

function getId(value) {
  if (!value) return ''
  if (typeof value === 'object') {
    if (value._id) return String(value._id)
    if (typeof value.toHexString === 'function') return value.toHexString()
    if (value.id) return String(value.id)
  }
  return String(value)
}

module.exports = { listTeams, getTeam, createTeam, updateTeam, deleteTeam }
