const mongoose = require('mongoose')

const uploadSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  filename: { type: String, required: true, trim: true },
  contentType: { type: String, required: true },
  size: { type: Number, required: true, max: 10 * 1024 * 1024 },
  url: { type: String, required: true, trim: true },
  publicId: { type: String, required: true, trim: true },
  resourceType: { type: String, required: true },
  format: { type: String, trim: true },
}, {
  timestamps: true,
  toJSON: {
    transform(_document, upload) {
      upload.id = upload._id.toString()
      delete upload._id
      delete upload.__v
      delete upload.owner
      return upload
    },
  },
})

module.exports = mongoose.model('Upload', uploadSchema)
