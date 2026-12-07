const sanitizeHtml = require('sanitize-html')

function sanitizeAiText(value) {
  if (typeof value !== 'string') return ''

  return sanitizeHtml(value, {
    allowedTags: [],
    allowedAttributes: {},
  }).replace(/\s+/g, ' ').trim()
}

module.exports = sanitizeAiText
