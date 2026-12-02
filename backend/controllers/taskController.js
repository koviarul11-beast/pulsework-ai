const mongoose = require('mongoose')
const Task = require('../models/Task')

function isValidId(value, res) {
  if (!mongoose.isValidObjectId(value)) {
    res.status(400).json({ error: 'Task ID must be a valid MongoDB ID.' })
    return false
  }
  return true
}

async function listTasks(req, res) {
  const tasks = await Task.find({ owner: req.user.id }).sort({ createdAt: 1 })
  res.json(tasks)
}

async function getTask(req, res) {
  if (!isValidId(req.params.id, res)) return

  const task = await Task.findOne({ _id: req.params.id, owner: req.user.id })
  if (!task) return res.status(404).json({ error: 'Task not found.' })
  return res.json(task)
}

async function createTask(req, res) {
  const task = await Task.create({ ...req.taskInput, owner: req.user.id })
  return res.status(201).json(task)
}

async function updateTask(req, res) {
  if (!isValidId(req.params.id, res)) return

  const task = await Task.findOneAndUpdate(
    { _id: req.params.id, owner: req.user.id },
    req.taskInput,
    { new: true, runValidators: true },
  )
  if (!task) return res.status(404).json({ error: 'Task not found.' })
  return res.json(task)
}

async function deleteTask(req, res) {
  if (!isValidId(req.params.id, res)) return

  const task = await Task.findOneAndDelete({ _id: req.params.id, owner: req.user.id })
  if (!task) return res.status(404).json({ error: 'Task not found.' })
  return res.status(204).end()
}

module.exports = { listTasks, getTask, createTask, updateTask, deleteTask }
