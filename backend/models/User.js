const mongoose = require('mongoose')

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  username: {
    type: String,
    required: true,
    trim: true,
    lowercase: true,
    minlength: 3,
    maxlength: 30,
    unique: true,
  },
  email: { type: String, required: true, trim: true, lowercase: true, unique: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['Admin', 'Manager', 'Employee'], default: 'Employee' },
  isActive: { type: Boolean, default: true },
}, {
  timestamps: true,
  toJSON: {
    transform(_document, user) {
      user.id = user._id.toString()
      delete user._id
      delete user.__v
      delete user.passwordHash
      return user
    },
  },
})

module.exports = mongoose.model('User', userSchema)
