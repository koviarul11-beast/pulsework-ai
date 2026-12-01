const helmet = require('helmet')

module.exports = helmet({
  contentSecurityPolicy: {
    directives: {
      frameAncestors: ["'none'"],
    },
  },
})
