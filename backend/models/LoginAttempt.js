const mongoose = require('mongoose')

const loginAttemptSchema = new mongoose.Schema({
  usernameKey: { type: String, required: true, unique: true },
  failedAttempts: { type: Number, default: 0 },
  lockedUntil: { type: Date, default: null },
}, { timestamps: true })

loginAttemptSchema.index({ updatedAt: 1 }, { expireAfterSeconds: 24 * 60 * 60 })

module.exports = mongoose.model('LoginAttempt', loginAttemptSchema)
