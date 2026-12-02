const configureCloudinary = require('../config/CloudinaryConfig')
const Upload = require('../models/Upload')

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

  let cloudinaryResult
  try {
    cloudinaryResult = await uploadBuffer(req.file)
  } catch (error) {
    const providerError = error.error || error
    const providerMessage = providerError.message || error.message || ''
    const providerStatus = Number(providerError.http_code || error.http_code)

    console.error('Cloudinary upload failed:', providerMessage || 'Unknown Cloudinary error')

    if (/cloud_name mismatch/i.test(providerMessage) || providerStatus === 401 || providerStatus === 403) {
      const configurationError = new Error(
        'Cloudinary rejected the configured credentials. Check the Cloud Name, API key, and API secret.',
      )
      configurationError.statusCode = 503
      throw configurationError
    }

    if (error.statusCode) throw error

    const uploadError = new Error('Cloudinary could not complete the upload. Check the backend logs and try again.')
    uploadError.statusCode = 502
    throw uploadError
  }

  const upload = await Upload.create({
    owner: req.user.id,
    filename: req.file.originalname,
    contentType: req.file.mimetype,
    size: req.file.size,
    url: cloudinaryResult.secure_url,
    publicId: cloudinaryResult.public_id,
    resourceType: cloudinaryResult.resource_type,
    format: cloudinaryResult.format,
  })

  return res.status(201).json({
    id: upload.id,
    url: upload.url,
    originalName: upload.filename,
    contentType: upload.contentType,
    size: upload.size,
    publicId: upload.publicId,
    resourceType: upload.resourceType,
    format: upload.format,
  })
}

module.exports = { uploadFile }
