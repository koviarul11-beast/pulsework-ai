const mongoose = require('mongoose')

const taskSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, minlength: 3 },
  description: { type: String, required: true, trim: true },
  assignee: { type: String, required: true, trim: true },
  priority: { type: String, required: true, enum: ['Low', 'Medium', 'High'] },
  dueDate: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  status: { type: String, required: true, enum: ['Pending', 'In Progress', 'Completed'] },
  project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project' },
  team: { type: mongoose.Schema.Types.ObjectId, ref: 'Team' },
  assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  attachment: {
    uploadId: { type: mongoose.Schema.Types.ObjectId, ref: 'Upload' },
    url: { type: String, trim: true },
    name: { type: String, trim: true },
    publicId: { type: String, trim: true },
    contentType: { type: String, trim: true },
  },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
}, {
  timestamps: true,
  toJSON: {
    transform(_document, task) {
      task.id = task._id.toString()
      if (task.status === 'In Review') task.status = 'In Progress'
      delete task._id
      delete task.__v
      delete task.owner
      return task
    },
  },
})

module.exports = mongoose.model('Task', taskSchema)
