const mongoose = require('mongoose')

const activitySchema = new mongoose.Schema({
  eventKey: { type: String, required: true },
  category: { type: String, required: true, enum: ['Admin', 'Team', 'Project', 'Task', 'Comment'] },
  type: { type: String, required: true },
  message: { type: String, required: true, maxlength: 500 },
  details: {
    type: [{
      label: { type: String, required: true, maxlength: 80 },
      value: { type: String, required: true, maxlength: 500 },
      _id: false,
    }],
    default: [],
  },
  performedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  targetUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  targetTeam: { type: mongoose.Schema.Types.ObjectId, ref: 'Team' },
  targetProject: { type: mongoose.Schema.Types.ObjectId, ref: 'Project' },
  targetTask: { type: mongoose.Schema.Types.ObjectId, ref: 'Task' },
  isRead: { type: Boolean, default: false },
}, { timestamps: true })

activitySchema.index({ eventKey: 1, recipient: 1 }, { unique: true })
activitySchema.index({ recipient: 1, createdAt: -1 })

module.exports = mongoose.model('Activity', activitySchema)
