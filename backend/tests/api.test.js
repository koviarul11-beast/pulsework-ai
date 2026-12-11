const { after, before, test } = require('node:test')
const assert = require('node:assert/strict')
const createApp = require('../app')
const cloudinary = require('cloudinary').v2
const Task = require('../models/Task')
const Upload = require('../models/Upload')
const User = require('../models/User')
const LoginAttempt = require('../models/LoginAttempt')
const Team = require('../models/Team')
const Project = require('../models/Project')
const Activity = require('../models/Activity')
const TaskComment = require('../models/TaskComment')
const sanitizeAiText = require('../utils/sanitizeAiText')

let server
let baseUrl
let tasks
let uploads
let users
let loginAttempts
let teams
let projects
let activities
let comments
let nextId

const originalTaskMethods = {
  find: Task.find,
  findOne: Task.findOne,
  create: Task.create,
  findOneAndUpdate: Task.findOneAndUpdate,
  findOneAndDelete: Task.findOneAndDelete,
}
const originalUserMethods = {
  find: User.find,
  findById: User.findById,
  findOne: User.findOne,
  create: User.create,
  countDocuments: User.countDocuments,
  findByIdAndUpdate: User.findByIdAndUpdate,
  findByIdAndDelete: User.findByIdAndDelete,
}
const originalLoginAttemptMethods = {
  findOne: LoginAttempt.findOne,
  findOneAndUpdate: LoginAttempt.findOneAndUpdate,
  deleteOne: LoginAttempt.deleteOne,
}
const originalActivityMethods = {
  create: Activity.create,
  find: Activity.find,
  findOneAndUpdate: Activity.findOneAndUpdate,
}
const originalTaskCommentMethods = {
  create: TaskComment.create,
  find: TaskComment.find,
}
const originalTeamMethods = { find: Team.find, findById: Team.findById }
const originalProjectMethods = { find: Project.find, findById: Project.findById }
const originalUploadMethods = {
  create: Upload.create,
  findOne: Upload.findOne,
}
const originalCloudinaryUploadStream = cloudinary.uploader.upload_stream

function createId() {
  nextId += 1
  return nextId.toString(16).padStart(24, '0')
}

function matchesFilter(document, filter) {
  if (!filter || !Object.keys(filter).length) return true
  return Object.entries(filter).every(([key, value]) => {
    if (key === '$or') return value.some((entry) => matchesFilter(document, entry))
    if (key === '$and') return value.every((entry) => matchesFilter(document, entry))
    if (value && typeof value === 'object' && '$in' in value) {
      return value.$in.some((candidate) => {
        const values = Array.isArray(document[key]) ? document[key] : [document[key]]
        return values.some((entry) => String(entry) === String(candidate))
      })

    }
    if (value && typeof value === 'object' && '$regex' in value) {
      return new RegExp(value.$regex, value.$options).test(document[key] || '')
    }
    if (Array.isArray(document[key])) {
      return document[key].some((entry) => String(entry) === String(value))
    }
    return String(document[key]) === String(value)
  })
}

function mockUserModel() {
  User.find = (filter) => {
    let results = users.filter((user) => matchesFilter(user, filter))
    const query = {
      select: async () => results,
      sort() { return query },
      skip(amount) {
        results = results.slice(amount)
        return query
      },
      limit(amount) {
        return Promise.resolve(results.slice(0, amount))
      },
    }
    return query
  }
  User.findById = async (id) => users.find((user) => user.id === id) || null
  User.findOne = (filter) => ({
    select: async () => users.find((user) =>
      filter.username
        ? user.username === filter.username
        : filter.$or?.some((condition) =>
          (condition.username && user.username === condition.username)
          || (condition.email && user.email === condition.email)
        )
    ) || null,
  })
  User.create = async (data) => {
    if (users.some((user) => user.username === data.username || user.email === data.email)) {
      const error = new Error('Duplicate account identifier')
      error.code = 11000
      throw error
    }

    const id = createId()
    const user = { id, _id: id, role: 'Employee', isActive: true, ...data }
    users.push(user)
    return user
  }
  User.countDocuments = async (filter) => users.filter((user) => matchesFilter(user, filter)).length
  User.findByIdAndUpdate = async (id, data) => {
    const user = users.find((entry) => entry.id === id)
    if (user) Object.assign(user, data)
    return user || null
  }
  User.findByIdAndDelete = async (id) => {
    const index = users.findIndex((entry) => entry.id === id)
    return index === -1 ? null : users.splice(index, 1)[0]
  }
}

function mockLoginAttemptModel() {
  LoginAttempt.findOne = async (filter) => loginAttempts.find((attempt) => attempt.usernameKey === filter.usernameKey) || null
  LoginAttempt.findOneAndUpdate = async (filter, update, options = {}) => {
    let attempt = loginAttempts.find((entry) => entry.usernameKey === filter.usernameKey)
    if (!attempt && options.upsert) {
      attempt = { usernameKey: filter.usernameKey, failedAttempts: 0, lockedUntil: null }
      loginAttempts.push(attempt)
    }
    if (!attempt) return null
    if (update.$inc?.failedAttempts) attempt.failedAttempts += update.$inc.failedAttempts
    if (update.$set) Object.assign(attempt, update.$set)
    return attempt
  }
  LoginAttempt.deleteOne = async (filter) => {
    const index = loginAttempts.findIndex((attempt) => attempt.usernameKey === filter.usernameKey)
    if (index >= 0) loginAttempts.splice(index, 1)
  }
}

function mockActivityAndCommentModels() {
  Activity.create = async (data) => {
    if (activities.some((entry) => entry.eventKey === data.eventKey && entry.recipient === data.recipient)) {
      const error = new Error('Duplicate activity')
      error.code = 11000
      throw error
    }
    const id = createId()
    const activity = {
      id,
      _id: id,
      createdAt: new Date(),
      isRead: false,
      ...data,
      toObject() {
        const record = { ...this }
        delete record.toObject
        return record
      },
    }
    activities.push(activity)
    return activity
  }
  Activity.find = (filter) => {
    const result = activities.filter((activity) => matchesFilter(activity, filter))
    const chain = {
      populate() { return chain },
      sort() { return chain },
      limit: async () => result,
      then: (resolve, reject) => Promise.resolve(result).then(resolve, reject),
    }
    return chain
  }
  Activity.findOneAndUpdate = async (filter, update) => {
    const activity = activities.find((entry) => entry.id === filter._id && entry.recipient === filter.recipient)
    if (activity) Object.assign(activity, update)
    return activity || null
  }
  TaskComment.create = async (data) => {
    const id = createId()
    const comment = { id, _id: id, createdAt: new Date(), ...data }
    comments.push(comment)
    return comment
  }
  TaskComment.find = (filter) => {
    const result = comments.filter((comment) => String(comment.task) === String(filter.task))
    const chain = {
      populate() { return chain },
      sort() { return chain },
      then: (resolve, reject) => Promise.resolve(result).then(resolve, reject),
    }
    return chain
  }
}

function mockTeamProjectModels() {
  const query = (collection, results, single = false) => {
    let currentResults = results
    const resolveReference = (references, id) => references.find((record) => String(record.id || record._id) === String(id)) || id
    const chain = {
      populate(path) {
        const references = collection === 'teams' && ['leader', 'members'].includes(path)
          ? users
          : collection === 'projects' && path === 'manager'
            ? users
            : collection === 'projects' && path === 'teams'
              ? teams
              : null
        if (references) {
          currentResults = currentResults.map((record) => ({
            ...record,
            [path]: Array.isArray(record[path])
              ? record[path].map((id) => resolveReference(references, id))
              : resolveReference(references, record[path]),
          }))
        }
        return chain
      },
      sort() {
        return chain
      },
      select: async () => currentResults,
      then: (resolve, reject) => Promise.resolve(single ? currentResults[0] || null : currentResults).then(resolve, reject),
    }
    return chain
  }
  Team.find = (filter) => query('teams', teams.filter((team) => matchesFilter(team, filter)))
  Team.findById = (id) => query('teams', teams.filter((team) => String(team.id || team._id) === String(id)), true)
  Project.find = (filter) => query('projects', projects.filter((project) => matchesFilter(project, filter)))
  Project.findById = (id) => query('projects', projects.filter((project) => String(project.id || project._id) === String(id)), true)
}

function mockTaskModel() {
  Task.find = (filter) => ({
    sort: async () => tasks.filter((task) => matchesFilter(task, filter)),
  })
  Task.findOne = async (filter) => tasks.find((task) => {
    const { _id, ...rest } = filter
    return task.id === _id && matchesFilter(task, rest)
  }) || null
  Task.create = async (data) => {
    const task = {
      id: createId(),
      ...data,
      toJSON() {
        const publicTask = { ...this }
        delete publicTask.owner
        delete publicTask.toJSON
        return publicTask
      },
    }
    tasks.push(task)
    return task
  }
  Task.findOneAndUpdate = async (filter, data) => {
    const { _id, ...rest } = filter
    const task = tasks.find((entry) => entry.id === _id && matchesFilter(entry, rest))
    if (task) Object.assign(task, data)
    return task || null
  }
  Task.findOneAndDelete = async (filter) => {
    const { _id, ...rest } = filter
    const index = tasks.findIndex((task) => task.id === _id && matchesFilter(task, rest))
    return index === -1 ? null : tasks.splice(index, 1)[0]
  }
}

function mockUploadModel() {
  Upload.create = async (data) => {
    const id = createId()
    const upload = { id, _id: id, ...data }
    uploads.push(upload)
    return upload
  }
  Upload.findOne = (filter) => {
    const query = Promise.resolve(uploads.find(
      (upload) => upload.id === filter._id && upload.owner === filter.owner,
    ) || null)
    return {
      select: () => query,
      then: (resolve, reject) => query.then(resolve, reject),
    }
  }
}

async function registerAccount(username, email) {
  const response = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: username,
      username,
      email,
      password: 'secure-password-123',
    }),
  })
  const data = await response.json()
  const token = response.headers.get('set-cookie')?.match(/pulseworks_token=([^;]+)/)?.[1]
  return { response, data: { ...data, token }, apiData: data }
}

function setRole(account, role) {
  const user = users.find((entry) => entry.id === account.data.user.id)
  user.role = role
  return user
}

before(async () => {
  process.env.JWT_SECRET = 'test-secret-with-more-than-thirty-two-characters'
  process.env.CLOUDINARY_CLOUD_NAME = 'test-cloud'
  process.env.CLOUDINARY_API_KEY = 'test-api-key'
  process.env.CLOUDINARY_API_SECRET = 'test-api-secret'
  process.env.GEMINI_API_KEY = ''
  cloudinary.uploader.upload_stream = (_options, callback) => ({
    end(buffer) {
      callback(null, {
        secure_url: 'https://res.cloudinary.com/test-cloud/image/upload/pulseworks/roadmap.png',
        public_id: 'pulseworks/roadmap',
        resource_type: 'image',
        format: 'png',
        bytes: buffer.length,
      })
    },
  })
  tasks = []
  uploads = []
  users = []
  loginAttempts = []
  teams = []
  projects = []
  activities = []
  comments = []
  nextId = 0
  mockUserModel()
  mockLoginAttemptModel()
  mockTeamProjectModels()
  mockTaskModel()
  mockUploadModel()
  mockActivityAndCommentModels()
  server = createApp().listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  baseUrl = `http://127.0.0.1:${server.address().port}`
})

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve())
  })
  Object.assign(Task, originalTaskMethods)
  Object.assign(User, originalUserMethods)
  Object.assign(LoginAttempt, originalLoginAttemptMethods)
  Object.assign(Team, originalTeamMethods)
  Object.assign(Project, originalProjectMethods)
  Object.assign(Upload, originalUploadMethods)
  Object.assign(Activity, originalActivityMethods)
  Object.assign(TaskComment, originalTaskCommentMethods)
  cloudinary.uploader.upload_stream = originalCloudinaryUploadStream
  delete process.env.JWT_SECRET
  delete process.env.CLOUDINARY_CLOUD_NAME
  delete process.env.CLOUDINARY_API_KEY
  delete process.env.CLOUDINARY_API_SECRET
  delete process.env.GEMINI_API_KEY
})

test('sanitizes AI text by removing HTML and scripts', () => {
  assert.equal(
    sanitizeAiText('Prepare <b>release</b><script>alert("xss")</script> notes'),
    'Prepare release notes',
  )
})

test('sets Helmet headers and restricts CORS to the configured frontend', async () => {
  const allowed = await fetch(`${baseUrl}/api/health`, {
    headers: { Origin: 'http://localhost:5173' },
  })
  assert.equal(allowed.headers.get('access-control-allow-origin'), 'http://localhost:5173')
  assert.ok(allowed.headers.get('x-content-type-options'))

  const denied = await fetch(`${baseUrl}/api/health`, {
    headers: { Origin: 'https://unauthorized.example' },
  })
  assert.equal(denied.headers.get('access-control-allow-origin'), null)

  const preflight = await fetch(`${baseUrl}/api/tasks`, {
    method: 'OPTIONS',
    headers: {
      Origin: 'http://localhost:5173',
      'Access-Control-Request-Method': 'DELETE',
    },
  })
  assert.equal(preflight.status, 204)
  assert.match(preflight.headers.get('access-control-allow-methods'), /GET.*POST.*PUT.*DELETE/)
})

test('registers users with a hashed password and authenticates them', async () => {
  const { response, data, apiData } = await registerAccount('pulse.user', 'user@example.com')
  assert.equal(response.status, 201)
  assert.ok(data.token)
  assert.equal(response.headers.get('set-cookie').includes('HttpOnly'), true)
  assert.equal(Object.prototype.hasOwnProperty.call(apiData, 'token'), false)
  assert.equal(data.user.username, 'pulse.user')
  assert.equal(data.user.passwordHash, undefined)
  assert.equal(data.user.role, 'Employee')
  assert.notEqual(users[0].passwordHash, 'secure-password-123')

  const loginResponse = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'PULSE.USER', password: 'secure-password-123' }),
  })
  assert.equal(loginResponse.status, 200)
  assert.equal(loginResponse.headers.get('set-cookie').includes('HttpOnly'), true)
  assert.equal(Object.hasOwn(await loginResponse.json(), 'token'), false)

  const emailLoginResponse = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'USER@EXAMPLE.COM', password: 'secure-password-123' }),
  })
  assert.equal(emailLoginResponse.status, 200)

  const meResponse = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Cookie: `pulseworks_token=${data.token}` },
  })
  assert.equal(meResponse.status, 200)
  assert.equal((await meResponse.json()).user.username, 'pulse.user')

  const logoutResponse = await fetch(`${baseUrl}/api/auth/logout`, { method: 'POST' })
  assert.equal(logoutResponse.status, 200)
  assert.match(logoutResponse.headers.get('set-cookie'), /Expires=Thu, 01 Jan 1970/i)

  const incorrectPassword = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'pulse.user', password: 'wrong-password' }),
  })
  assert.equal(incorrectPassword.status, 401)
})

test('locks login after three failed attempts and permits login after the lock expires', async () => {
  await registerAccount('lockout.user', 'lockout-user@example.com')
  const failedLogin = () => fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'lockout.user', password: 'wrong-password' }),
  })

  assert.equal((await failedLogin()).status, 401)
  assert.equal((await failedLogin()).status, 401)
  const thirdAttempt = await failedLogin()
  assert.equal(thirdAttempt.status, 429)
  assert.equal(thirdAttempt.headers.get('retry-after'), '3600')

  const correctPasswordWhileLocked = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'lockout.user', password: 'secure-password-123' }),
  })
  assert.equal(correctPasswordWhileLocked.status, 429)

  const attempt = loginAttempts.find((entry) => entry.lockedUntil)
  attempt.lockedUntil = new Date(Date.now() - 1000)
  const loginAfterLockExpires = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'lockout.user', password: 'secure-password-123' }),
  })
  assert.equal(loginAfterLockExpires.status, 200)
  assert.equal(loginAttempts.includes(attempt), false)
})

test('requires authentication and scopes task data to the signed-in user', async () => {
  const anonymousResponse = await fetch(`${baseUrl}/api/tasks`)
  assert.equal(anonymousResponse.status, 401)

  const invalidTokenResponse = await fetch(`${baseUrl}/api/tasks`, {
    headers: { Authorization: 'Bearer invalid.token.value' },
  })
  assert.equal(invalidTokenResponse.status, 401)

  const firstAccount = await registerAccount('first.user', 'first@example.com')
  const secondAccount = await registerAccount('second.user', 'second@example.com')
  const taskAssignee = await registerAccount('task.assignee', 'task-assignee@example.com')
  setRole(firstAccount, 'Admin')
  const firstHeaders = {
    Authorization: `Bearer ${firstAccount.data.token}`,
    'Content-Type': 'application/json',
  }
  const secondHeaders = { Authorization: `Bearer ${secondAccount.data.token}` }
  const taskInput = {
    title: 'Prepare release notes',
    description: 'Summarize the upcoming release.',
    assignee: 'Product team',
    assignedTo: taskAssignee.data.user.id,
    priority: 'High',
    dueDate: '2026-12-10',
    status: 'Pending',
  }
  const unassigned = await fetch(`${baseUrl}/api/tasks`, {
    method: 'POST',
    headers: firstHeaders,
    body: JSON.stringify(Object.fromEntries(
      Object.entries(taskInput).filter(([key]) => key !== 'assignedTo'),
    )),
  })
  assert.equal(unassigned.status, 400)
  const createResponse = await fetch(`${baseUrl}/api/tasks`, {
    method: 'POST',
    headers: firstHeaders,
    body: JSON.stringify(taskInput),
  })

  assert.equal(createResponse.status, 201)
  const created = await createResponse.json()
  assert.equal(created.owner, undefined)

  const getResponse = await fetch(`${baseUrl}/api/tasks/${created.id}`, {
    headers: secondHeaders,
  })
  assert.equal(getResponse.status, 404)

  const updateResponse = await fetch(`${baseUrl}/api/tasks/${created.id}`, {
    method: 'PUT',
    headers: firstHeaders,
    body: JSON.stringify({ ...taskInput, status: 'Completed' }),
  })
  assert.equal(updateResponse.status, 200)
  assert.equal((await updateResponse.json()).status, 'Completed')

  const deleteResponse = await fetch(`${baseUrl}/api/tasks/${created.id}`, {
    method: 'DELETE',
    headers: firstHeaders,
  })
  assert.equal(deleteResponse.status, 204)
})

test('enforces role-based task access and lets employees update only assigned task status', async () => {
  const admin = await registerAccount('rbac.admin', 'rbac-admin@example.com')
  const employee = await registerAccount('rbac.employee', 'rbac-employee@example.com')
  const otherEmployee = await registerAccount('rbac.other', 'rbac-other@example.com')
  setRole(admin, 'Admin')
  const adminHeaders = {
    Authorization: `Bearer ${admin.data.token}`,
    'Content-Type': 'application/json',
  }
  const employeeHeaders = {
    Authorization: `Bearer ${employee.data.token}`,
    'Content-Type': 'application/json',
  }
  const taskInput = {
    title: 'Review assigned proposal',
    description: 'Review the assigned proposal and provide feedback.',
    assignee: 'RBAC Employee',
    assignedTo: employee.data.user.id,
    priority: 'High',
    dueDate: '2026-12-10',
    status: 'Pending',
  }
  const createdResponse = await fetch(`${baseUrl}/api/tasks`, {
    method: 'POST',
    headers: adminHeaders,
    body: JSON.stringify(taskInput),
  })
  assert.equal(createdResponse.status, 201)
  const createdTask = await createdResponse.json()

  const employeeRead = await fetch(`${baseUrl}/api/tasks/${createdTask.id}`, { headers: employeeHeaders })
  assert.equal(employeeRead.status, 200)

  const forbiddenEdit = await fetch(`${baseUrl}/api/tasks/${createdTask.id}`, {
    method: 'PUT',
    headers: employeeHeaders,
    body: JSON.stringify({ ...taskInput, title: 'Attempt to change title', status: 'In Progress' }),
  })
  assert.equal(forbiddenEdit.status, 403)

  const updatedResponse = await fetch(`${baseUrl}/api/tasks/${createdTask.id}`, {
    method: 'PUT',
    headers: employeeHeaders,
    body: JSON.stringify({ ...taskInput, status: 'In Progress' }),
  })
  assert.equal(updatedResponse.status, 200)
  const updatedTask = await updatedResponse.json()
  assert.equal(updatedTask.title, taskInput.title)
  assert.equal(updatedTask.status, 'In Progress')

  const adminTaskList = await fetch(`${baseUrl}/api/tasks`, { headers: adminHeaders })
  const adminTasks = await adminTaskList.json()
  assert.equal(adminTasks.find((task) => task.id === createdTask.id)?.status, 'In Progress')

  const otherHeaders = { Authorization: `Bearer ${otherEmployee.data.token}` }
  const privateTask = await fetch(`${baseUrl}/api/tasks/${createdTask.id}`, { headers: otherHeaders })
  assert.equal(privateTask.status, 404)

  const forbiddenCreate = await fetch(`${baseUrl}/api/tasks`, {
    method: 'POST',
    headers: employeeHeaders,
    body: JSON.stringify(taskInput),
  })
  assert.equal(forbiddenCreate.status, 403)
})

test('requires task assignees to belong to the selected team and project', async () => {
  const admin = await registerAccount('assignment.admin', 'assignment-admin@example.com')
  const employee = await registerAccount('assignment.employee', 'assignment-employee@example.com')
  const otherEmployee = await registerAccount('assignment.other', 'assignment-other@example.com')
  setRole(admin, 'Admin')
  const assignedTeamId = createId()
  const otherTeamId = createId()
  const assignedProjectId = createId()
  const otherProjectId = createId()
  teams.push(
    { id: assignedTeamId, name: 'Assigned team', isActive: true, members: [employee.data.user.id] },
    { id: otherTeamId, name: 'Other team', isActive: true, members: [otherEmployee.data.user.id] },
  )
  projects.push(
    { id: assignedProjectId, name: 'Assigned project', teams: [assignedTeamId] },
    { id: otherProjectId, name: 'Other project', teams: [otherTeamId] },
  )
  const headers = {
    Authorization: `Bearer ${admin.data.token}`,
    'Content-Type': 'application/json',
  }
  const taskInput = {
    title: 'Complete team assignment',
    description: 'Complete a task within the employee’s team and project.',
    assignee: employee.data.user.name,
    assignedTo: employee.data.user.id,
    priority: 'Medium',
    dueDate: '2026-12-10',
    status: 'Pending',
  }

  const validAssignment = await fetch(`${baseUrl}/api/tasks`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ ...taskInput, team: assignedTeamId, project: assignedProjectId }),
  })
  assert.equal(validAssignment.status, 201)

  const mismatchedTeam = await fetch(`${baseUrl}/api/tasks`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ ...taskInput, team: otherTeamId, project: otherProjectId }),
  })
  assert.equal(mismatchedTeam.status, 400)
  assert.match((await mismatchedTeam.json()).error, /must belong to the selected team/)

  const mismatchedProject = await fetch(`${baseUrl}/api/tasks`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ ...taskInput, project: otherProjectId }),
  })
  assert.equal(mismatchedProject.status, 400)
  assert.match((await mismatchedProject.json()).error, /team linked to this project/)
})

test('prevents demoting the last active Admin', async () => {
  for (const user of users) user.role = 'Employee'
  const admin = await registerAccount('only.admin', 'only-admin@example.com')
  setRole(admin, 'Admin')
  const response = await fetch(`${baseUrl}/api/users/${admin.data.user.id}`, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${admin.data.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ role: 'Employee' }),
  })
  assert.equal(response.status, 409)
})

test('employees only see their team roster and linked project names', async () => {
  const admin = await registerAccount('team-project.admin', 'team-project-admin@example.com')
  const employee = await registerAccount('team-project.employee', 'team-project-employee@example.com')
  const teammate = await registerAccount('team-project.teammate', 'team-project-teammate@example.com')
  const outsider = await registerAccount('team-project.outsider', 'team-project-outsider@example.com')
  setRole(admin, 'Admin')

  const ownTeamId = createId()
  const otherTeamId = createId()
  const ownProjectId = createId()
  const otherProjectId = createId()
  teams.push(
    {
      id: ownTeamId,
      _id: ownTeamId,
      name: 'Product Team',
      description: 'Internal team details',
      leader: admin.data.user.id,
      members: [admin.data.user.id, employee.data.user.id, teammate.data.user.id],
      isActive: true,
    },
    {
      id: otherTeamId,
      _id: otherTeamId,
      name: 'Finance Team',
      leader: admin.data.user.id,
      members: [admin.data.user.id, outsider.data.user.id],
      isActive: true,
    },
  )
  projects.push(
    {
      id: ownProjectId,
      _id: ownProjectId,
      name: 'Product Roadmap',
      description: 'Private project description',
      startDate: '2026-12-01',
      endDate: '2027-01-01',
      manager: admin.data.user.id,
      teams: [ownTeamId],
      status: 'Active',
      progress: 75,
    },
    {
      id: otherProjectId,
      _id: otherProjectId,
      name: 'Finance Forecast',
      manager: admin.data.user.id,
      teams: [otherTeamId],
      status: 'Active',
      progress: 40,
    },
  )

  const headers = { Authorization: `Bearer ${employee.data.token}` }
  const teamResponse = await fetch(`${baseUrl}/api/teams`, { headers })
  assert.equal(teamResponse.status, 200)
  const visibleTeams = await teamResponse.json()
  assert.deepEqual(visibleTeams.map((team) => team.name), ['Product Team'])
  assert.deepEqual(
    visibleTeams[0].members.map((member) => member.name).sort(),
    [employee.data.user.name, teammate.data.user.name, admin.data.user.name].sort(),
  )
  assert.equal(visibleTeams[0].description, undefined)

  const projectResponse = await fetch(`${baseUrl}/api/projects`, { headers })
  assert.equal(projectResponse.status, 200)
  const visibleProjects = await projectResponse.json()
  assert.deepEqual(visibleProjects.map((project) => project.name), ['Product Roadmap'])
  assert.equal(visibleProjects[0].progress, undefined)
  assert.equal(visibleProjects[0].status, undefined)
  assert.equal(visibleProjects[0].description, undefined)
  const filteredProjects = await fetch(`${baseUrl}/api/projects?status=Completed`, { headers })
  assert.deepEqual((await filteredProjects.json()).map((project) => project.name), ['Product Roadmap'])

  const otherProjectResponse = await fetch(`${baseUrl}/api/projects/${otherProjectId}`, { headers })
  assert.equal(otherProjectResponse.status, 404)
  const otherTeamResponse = await fetch(`${baseUrl}/api/teams/${otherTeamId}`, { headers })
  assert.equal(otherTeamResponse.status, 404)

  const deniedTeamCreate = await fetch(`${baseUrl}/api/teams`, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  })
  assert.equal(deniedTeamCreate.status, 403)
  const deniedProjectCreate = await fetch(`${baseUrl}/api/projects`, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  })
  assert.equal(deniedProjectCreate.status, 403)

  const adminHeaders = {
    Authorization: `Bearer ${admin.data.token}`,
    'Content-Type': 'application/json',
  }
  const adminTeamCreate = await fetch(`${baseUrl}/api/teams`, {
    method: 'POST',
    headers: adminHeaders,
    body: JSON.stringify({}),
  })
  assert.equal(adminTeamCreate.status, 400)
  const adminProjectCreate = await fetch(`${baseUrl}/api/projects`, {
    method: 'POST',
    headers: adminHeaders,
    body: JSON.stringify({}),
  })
  assert.equal(adminProjectCreate.status, 400)
})

test('public registration cannot grant Admin and login role selection is verified', async () => {
  const employee = await registerAccount('role.employee', 'role-employee@example.com')
  const invalidRegistration = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Role Employee',
      username: 'role.requested.admin',
      email: 'role-requested-admin@example.com',
      password: 'secure-password-123',
      role: 'Admin',
    }),
  })
  assert.equal(invalidRegistration.status, 400)

  const mismatchedRole = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'role.employee', password: 'secure-password-123', role: 'Admin' }),
  })
  assert.equal(mismatchedRole.status, 401)

  const employeeHeaders = { Authorization: `Bearer ${employee.data.token}` }
  const scopedProjects = await fetch(`${baseUrl}/api/projects`, { headers: employeeHeaders })
  assert.equal(scopedProjects.status, 200)
  assert.deepEqual(await scopedProjects.json(), [])
  const adminOnlyAi = await fetch(`${baseUrl}/api/ai/summarize`, {
    method: 'POST',
    headers: { ...employeeHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify({ description: 'Task summary' }),
  })
  assert.equal(adminOnlyAi.status, 503)
  assert.match((await adminOnlyAi.json()).error, /GEMINI_API_KEY/)
})

test('normalizes lowercase Admin roles for login and Admin-only user lookups', async () => {
  const account = await registerAccount('case.admin', 'case-admin@example.com')
  setRole(account, 'admin')
  const loginResponse = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: 'case.admin',
      password: 'secure-password-123',
      role: 'Admin',
    }),
  })

  assert.equal(loginResponse.status, 200)
  assert.equal((await loginResponse.json()).user.role, 'Admin')

  const token = loginResponse.headers.get('set-cookie')?.match(/pulseworks_token=([^;]+)/)?.[1]
  const userResponse = await fetch(`${baseUrl}/api/users/${account.data.user.id}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  assert.equal(userResponse.status, 200)
  assert.equal((await userResponse.json()).role, 'Admin')

  const adminsResponse = await fetch(`${baseUrl}/api/users?role=Admin&active=true`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  assert.equal(adminsResponse.status, 200)
  const admins = await adminsResponse.json()
  assert.equal(admins.users.some((user) => user.id === account.data.user.id), true)
})

test('stores user-specific notifications and task comments', async () => {
  const admin = await registerAccount('activity.admin', 'activity-admin@example.com')
  setRole(admin, 'Admin')
  const secondAdmin = await registerAccount('activity.admin2', 'activity-admin2@example.com')
  setRole(secondAdmin, 'Admin')
  const employee = await registerAccount('activity.employee', 'activity-employee@example.com')
  const adminHeaders = {
    Authorization: `Bearer ${admin.data.token}`,
    'Content-Type': 'application/json',
  }
  const employeeHeaders = {
    Authorization: `Bearer ${employee.data.token}`,
    'Content-Type': 'application/json',
  }
  const secondAdminHeaders = { Authorization: `Bearer ${secondAdmin.data.token}` }

  const adminActivitiesResponse = await fetch(`${baseUrl}/api/activities`, { headers: adminHeaders })
  const adminActivities = await adminActivitiesResponse.json()
  assert.equal(adminActivitiesResponse.status, 200)
  const userCreatedActivity = adminActivities.find((activity) => activity.type === 'user.created'
    && activity.targetUser === employee.data.user.id)
  assert.ok(userCreatedActivity)
  assert.deepEqual(userCreatedActivity.details.map((detail) => detail.label), ['Changed by', 'User', 'Role', 'Status'])

  const taskResponse = await fetch(`${baseUrl}/api/tasks`, {
    method: 'POST',
    headers: adminHeaders,
    body: JSON.stringify({
      title: 'Review notification flow',
      description: 'Validate the notification and comment lifecycle.',
      assignee: 'Activity employee',
      assignedTo: employee.data.user.id,
      priority: 'Medium',
      dueDate: '2026-12-10',
      status: 'Pending',
    }),
  })
  assert.equal(taskResponse.status, 201)
  const task = await taskResponse.json()

  const employeeNotificationsResponse = await fetch(`${baseUrl}/api/notifications`, { headers: employeeHeaders })
  const employeeNotifications = await employeeNotificationsResponse.json()
  const taskCreatedNotification = employeeNotifications.find((notification) => notification.type === 'task.created'
    && notification.targetTask === task.id)
  assert.ok(taskCreatedNotification)
  assert.ok(taskCreatedNotification.details.some((detail) => detail.label === 'Due date'
    && detail.value === '2026-12-10'))

  const taskUpdateResponse = await fetch(`${baseUrl}/api/tasks/${task.id}`, {
    method: 'PUT',
    headers: adminHeaders,
    body: JSON.stringify({ ...task, priority: 'High' }),
  })
  assert.equal(taskUpdateResponse.status, 200)
  const updatedEmployeeNotifications = await fetch(`${baseUrl}/api/notifications`, { headers: employeeHeaders })
  assert.ok((await updatedEmployeeNotifications.json()).some((notification) => notification.type === 'task.updated'
    && notification.targetTask === task.id))

  const employeeStatusResponse = await fetch(`${baseUrl}/api/tasks/${task.id}`, {
    method: 'PUT',
    headers: employeeHeaders,
    body: JSON.stringify({ ...task, priority: 'High', status: 'In Progress' }),
  })
  assert.equal(employeeStatusResponse.status, 200)
  const adminTaskNotificationsResponse = await fetch(`${baseUrl}/api/notifications`, { headers: adminHeaders })
  const adminTaskNotifications = await adminTaskNotificationsResponse.json()
  const employeeChange = adminTaskNotifications.find((notification) => notification.type === 'task.updated'
    && notification.targetTask === task.id
    && notification.details.some((detail) => detail.label === 'Changed by'
      && detail.value.includes(employee.data.user.name)))
  assert.ok(employeeChange)
  assert.ok(employeeChange.message.startsWith(`${employee.data.user.name}:`))
  assert.ok(employeeChange.details.some((detail) => detail.label === 'Change'
    && detail.value === 'Status changed from Pending to In Progress'))

  const commentResponse = await fetch(`${baseUrl}/api/tasks/${task.id}/comments`, {
    method: 'POST',
    headers: employeeHeaders,
    body: JSON.stringify({ body: 'I have started the review.' }),
  })
  assert.equal(commentResponse.status, 201)
  assert.equal((await commentResponse.json()).body, 'I have started the review.')

  const commentNotificationsResponse = await fetch(`${baseUrl}/api/notifications`, { headers: adminHeaders })
  const commentNotifications = await commentNotificationsResponse.json()
  const commentNotification = commentNotifications.find((notification) => notification.type === 'task.comment_added')
  assert.ok(commentNotification)

  const markReadResponse = await fetch(`${baseUrl}/api/notifications/${commentNotification.id}/read`, {
    method: 'PATCH',
    headers: adminHeaders,
  })
  assert.equal(markReadResponse.status, 200)
  assert.equal((await markReadResponse.json()).isRead, true)

  const forbiddenReadResponse = await fetch(`${baseUrl}/api/notifications/${commentNotification.id}/read`, {
    method: 'PATCH',
    headers: employeeHeaders,
  })
  assert.equal(forbiddenReadResponse.status, 404)

  const deactivateResponse = await fetch(`${baseUrl}/api/users/${employee.data.user.id}`, {
    method: 'PUT',
    headers: adminHeaders,
    body: JSON.stringify({ isActive: false }),
  })
  assert.equal(deactivateResponse.status, 200)
  const deactivatedLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: 'activity.employee',
      password: 'secure-password-123',
      role: 'Employee',
    }),
  })
  assert.equal(deactivatedLogin.status, 403)
  assert.match((await deactivatedLogin.json()).error, /contact your workspace administrator/i)

  const wrongPasswordLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'activity.employee', password: 'wrong-password', role: 'Employee' }),
  })
  assert.equal(wrongPasswordLogin.status, 401)
  assert.equal((await wrongPasswordLogin.json()).error, 'Invalid username or password.')

  const latestAdminActivities = await fetch(`${baseUrl}/api/activities`, { headers: secondAdminHeaders })
  assert.ok((await latestAdminActivities.json()).some((activity) => activity.type === 'user.deactivated'
    && activity.targetUser === employee.data.user.id))
})

test('AI task suggestions are available to authenticated users and validate prompts and Gemini configuration', async () => {
  const anonymousResponse = await fetch(`${baseUrl}/api/ai/task-suggestion`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt: 'Prepare a project launch checklist' }),
  })
  assert.equal(anonymousResponse.status, 401)

  const account = await registerAccount('ai.user', 'ai@example.com')
  const employeeHeaders = { Authorization: `Bearer ${account.data.token}` }
  const employeeAiRequest = await fetch(`${baseUrl}/api/ai/task-suggestion`, {
    method: 'POST',
    headers: { ...employeeHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt: 'Prepare a project launch checklist' }),
  })
  assert.equal(employeeAiRequest.status, 503)
  assert.match((await employeeAiRequest.json()).error, /GEMINI_API_KEY/)
  setRole(account, 'Admin')
  const headers = {
    Authorization: `Bearer ${account.data.token}`,
    'Content-Type': 'application/json',
  }
  const invalidPrompt = await fetch(`${baseUrl}/api/ai/task-suggestion`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ prompt: '  ' }),
  })
  assert.equal(invalidPrompt.status, 400)

  const unconfigured = await fetch(`${baseUrl}/api/ai/task-suggestion`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ prompt: 'Prepare a project launch checklist' }),
  })
  assert.equal(unconfigured.status, 503)
  assert.match((await unconfigured.json()).error, /GEMINI_API_KEY/)

  let limited
  for (let request = 0; request < 99; request += 1) {
    limited = await fetch(`${baseUrl}/api/ai/task-suggestion`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ prompt: 'Prepare a project launch checklist' }),
    })
  }
  assert.equal(limited.status, 429)
  assert.equal(limited.headers.get('ratelimit-limit'), '100')
  assert.match((await limited.json()).error, /Too many AI requests/)
})

test('stores Cloudinary upload URLs in MongoDB and links them to tasks', async () => {
  const { data: account } = await registerAccount('attachment.user', 'attachment@example.com')
  const accountRecord = { data: { user: account.user } }
  setRole(accountRecord, 'Admin')
  const assignee = await registerAccount('attachment.assignee', 'attachment-assignee@example.com')
  const headers = { Authorization: `Bearer ${account.token}` }
  const fileBytes = Buffer.from('test image bytes')
  const formData = new FormData()
  formData.append('file', new Blob([fileBytes], { type: 'image/png' }), 'roadmap.png')

  const uploadResponse = await fetch(`${baseUrl}/api/uploads`, {
    method: 'POST',
    headers,
    body: formData,
  })
  assert.equal(uploadResponse.status, 201)
  const uploaded = await uploadResponse.json()
  assert.equal(uploaded.originalName, 'roadmap.png')
  assert.equal(uploaded.contentType, 'image/png')
  assert.equal(uploaded.url, 'https://res.cloudinary.com/test-cloud/image/upload/pulseworks/roadmap.png')
  assert.equal(uploads[0].url, uploaded.url)
  assert.equal(uploads[0].publicId, 'pulseworks/roadmap')
  assert.equal(uploads[0].owner, account.user.id)

  const taskHeaders = { ...headers, 'Content-Type': 'application/json' }
  const attachment = {
    uploadId: uploaded.id,
    url: uploaded.url,
    name: uploaded.originalName,
    publicId: uploaded.publicId,
    contentType: uploaded.contentType,
  }
  const taskInput = {
    title: 'Review project roadmap',
    description: 'Review the attached roadmap.',
    assignee: 'Product team',
    assignedTo: assignee.data.user.id,
    priority: 'Medium',
    dueDate: '2026-12-10',
    status: 'Pending',
    attachment,
  }

  const createResponse = await fetch(`${baseUrl}/api/tasks`, {
    method: 'POST',
    headers: taskHeaders,
    body: JSON.stringify(taskInput),
  })
  assert.equal(createResponse.status, 201)
  const created = await createResponse.json()
  assert.deepEqual(created.attachment, attachment)

  const getResponse = await fetch(`${baseUrl}/api/tasks/${created.id}`, { headers: taskHeaders })
  assert.equal(getResponse.status, 200)
  const fetched = await getResponse.json()
  assert.deepEqual(fetched.attachment, attachment)
})

test('rejects duplicate usernames and invalid auth/task input', async () => {
  const duplicate = await registerAccount('pulse.user', 'different@example.com')
  assert.equal(duplicate.response.status, 409)

  const invalidRegistration = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Invalid',
      username: 'bad name',
      email: 'invalid@example.com',
      password: 'password123',
    }),
  })
  assert.equal(invalidRegistration.status, 400)

  const { data: account } = await registerAccount('task.user', 'task@example.com')
  setRole({ data: account }, 'Admin')
  const invalidTaskDate = await fetch(`${baseUrl}/api/tasks`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${account.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      title: 'Prepare release notes',
      description: 'Summarize the release.',
      assignee: 'Product team',
      priority: 'High',
      dueDate: '2026-02-31',
      status: 'Pending',
    }),
  })
  assert.equal(invalidTaskDate.status, 400)
})
