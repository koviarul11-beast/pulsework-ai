const mongoose = require('mongoose')
const Project = require('../models/Project')
const Task = require('../models/Task')

async function listProjects(req, res) {
  const filter = {}
  if (req.query.status) filter.status = req.query.status
  if (req.user.role === 'Manager') filter.manager = req.user.id
  if (req.user.role === 'Employee') filter.$or = [{ teams: { $in: req.user.teams || [] } }, { manager: req.user.id }]
  const projects = await Project.find(filter).populate('manager', 'name username role').populate('teams', 'name')
  const result = await Promise.all(projects.map(async (project) => {
    const tasks = await Task.find({ project: project._id })
    const completed = tasks.filter((task) => task.status === 'Completed').length
    const progress = tasks.length ? Math.round((completed / tasks.length) * 100) : project.progress || 0
    return { ...project.toObject(), progress }
  }))
  return res.json(result)
}

async function getProject(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid project ID.' })
  const project = await Project.findById(req.params.id).populate('manager', 'name username role').populate('teams', 'name')
  if (!project) return res.status(404).json({ error: 'Project not found.' })
  return res.json(project)
}

async function createProject(req, res) {
  const project = await Project.create(req.body)
  return res.status(201).json(project)
}

async function updateProject(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid project ID.' })
  const project = await Project.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true })
  if (!project) return res.status(404).json({ error: 'Project not found.' })
  return res.json(project)
}

async function deleteProject(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid project ID.' })
  const project = await Project.findByIdAndDelete(req.params.id)
  if (!project) return res.status(404).json({ error: 'Project not found.' })
  return res.status(204).end()
}

module.exports = { listProjects, getProject, createProject, updateProject, deleteProject }
