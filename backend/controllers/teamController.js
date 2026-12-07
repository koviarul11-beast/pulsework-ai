const mongoose = require('mongoose')
const Team = require('../models/Team')

async function listTeams(_req, res) {
  const teams = await Team.find().populate('leader', 'name username role').populate('members', 'name username role').sort({ name: 1 })
  return res.json(teams)
}

async function getTeam(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid team ID.' })
  const team = await Team.findById(req.params.id).populate('leader', 'name username role').populate('members', 'name username role')
  if (!team) return res.status(404).json({ error: 'Team not found.' })
  return res.json(team)
}

async function createTeam(req, res) {
  const { name, description = '', leader, members = [] } = req.body
  if (!name || !leader) return res.status(400).json({ error: 'Team name and leader are required.' })
  const uniqueMembers = [...new Set([leader, ...members].map(String))]
  const team = await Team.create({ name, description, leader, members: uniqueMembers })
  return res.status(201).json(team)
}

async function updateTeam(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid team ID.' })
  const allowed = {}
  for (const key of ['name', 'description', 'leader', 'members', 'isActive']) {
    if (req.body[key] !== undefined) allowed[key] = req.body[key]
  }
  if (allowed.members) allowed.members = [...new Set(allowed.members.map(String))]
  const team = await Team.findByIdAndUpdate(req.params.id, allowed, { new: true, runValidators: true })
  if (!team) return res.status(404).json({ error: 'Team not found.' })
  return res.json(team)
}

async function deleteTeam(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid team ID.' })
  const team = await Team.findByIdAndDelete(req.params.id)
  if (!team) return res.status(404).json({ error: 'Team not found.' })
  return res.status(204).end()
}

module.exports = { listTeams, getTeam, createTeam, updateTeam, deleteTeam }
