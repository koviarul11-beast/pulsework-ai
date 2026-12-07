require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') })

const mongoose = require('mongoose')
const connectDB = require('../config/dbConfig')
const User = require('../models/User')

async function promoteUser() {
  const username = process.argv[2]?.trim().toLowerCase()
  if (!username) throw new Error('Provide the existing account username.')

  await connectDB()
  const user = await User.findOneAndUpdate(
    { username },
    { $set: { role: 'Admin', isActive: true } },
    { new: true, runValidators: true },
  )
  if (!user) throw new Error(`No account found for username "${username}". Register it first.`)
  console.log(`Promoted ${user.username} to Admin.`)
}

promoteUser()
  .catch((error) => {
    console.error('Could not promote account:', error.message)
    process.exitCode = 1
  })
  .finally(async () => {
    await mongoose.disconnect()
  })
