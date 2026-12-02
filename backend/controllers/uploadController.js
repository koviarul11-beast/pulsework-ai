const configureCloudinary = require('../config/CloudinaryConfig')

function uploadBuffer(file) {
  const cloudinary = configureCloudinary()

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: 'pulseworks',
        resource_type: 'auto',
        use_filename: true,
        unique_filename: true,
      },
      (error, result) => {
        if (error) return reject(error)
        return resolve(result)
      },
    )

    stream.end(file.buffer)
  })
}

async function uploadFile(req, res) {
  if (!req.file) {
    return res.status(400).json({ error: 'A file is required.' })
  }

  const result = await uploadBuffer(req.file)
  return res.status(201).json({
    url: result.secure_url,
    publicId: result.public_id,
    resourceType: result.resource_type,
    format: result.format,
    bytes: result.bytes,
    originalName: req.file.originalname,
  })
}

module.exports = { uploadFile }
