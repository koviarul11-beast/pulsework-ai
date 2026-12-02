const { after, before, test } = require('node:test')
const assert = require('node:assert/strict')
const createApp = require('../app')
const Task = require('../models/Task')
const User = require('../models/User')

let server
let baseUrl
let tasks
let users
let nextId

const originalTaskMethods = {
  find: Task.find,
  findOne: Task.findOne,
  create: Task.create,
  findOneAndUpdate: Task.findOneAndUpdate,
  findOneAndDelete: Task.findOneAndDelete,
}
const originalUserMethods = {
  findById: User.findById,
  findOne: User.findOne,
  create: User.create,
}

function createId() {
  nextId += 1
  return nextId.toString(16).padStart(24, '0')
}

function mockUserModel() {
  User.findById = async (id) => users.find((user) => user.id === id) || null
  User.findOne = (filter) => ({
    select: async () => users.find((user) => user.username === filter.username) || null,
  })
  User.create = async (data) => {
    if (users.some((user) => user.username === data.username || user.email === data.email)) {
      const error = new Error('Duplicate account identifier')
      error.code = 11000
      throw error
    }

    const user = { id: createId(), ...data }
    users.push(user)
    return user
  }
}

function mockTaskModel() {
  Task.find = (filter) => ({
    sort: async () => tasks.filter((task) => task.owner === filter.owner),
  })
  Task.findOne = async (filter) => tasks.find(
    (task) => task.id === filter._id && task.owner === filter.owner,
  ) || null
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
    const task = tasks.find((entry) => entry.id === filter._id && entry.owner === filter.owner)
    if (task) Object.assign(task, data)
    return task || null
  }
  Task.findOneAndDelete = async (filter) => {
    const index = tasks.findIndex((task) => task.id === filter._id && task.owner === filter.owner)
    return index === -1 ? null : tasks.splice(index, 1)[0]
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
  return { response, data: await response.json() }
}

before(async () => {
  process.env.JWT_SECRET = 'test-secret-with-more-than-thirty-two-characters'
  tasks = []
  users = []
  nextId = 0
  mockUserModel()
  mockTaskModel()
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
  delete process.env.JWT_SECRET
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
  const { response, data } = await registerAccount('pulse.user', 'user@example.com')
  assert.equal(response.status, 201)
  assert.ok(data.token)
  assert.equal(data.user.username, 'pulse.user')
  assert.equal(data.user.passwordHash, undefined)
  assert.notEqual(users[0].passwordHash, 'secure-password-123')

  const loginResponse = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'PULSE.USER', password: 'secure-password-123' }),
  })
  assert.equal(loginResponse.status, 200)
  assert.ok((await loginResponse.json()).token)

  const incorrectPassword = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'pulse.user', password: 'wrong-password' }),
  })
  assert.equal(incorrectPassword.status, 401)
})

test('requires authentication and scopes task data to the signed-in user', async () => {
  const anonymousResponse = await fetch(`${baseUrl}/api/tasks`)
  assert.equal(anonymousResponse.status, 401)

  const firstAccount = await registerAccount('first.user', 'first@example.com')
  const secondAccount = await registerAccount('second.user', 'second@example.com')
  const firstHeaders = {
    Authorization: `Bearer ${firstAccount.data.token}`,
    'Content-Type': 'application/json',
  }
  const secondHeaders = { Authorization: `Bearer ${secondAccount.data.token}` }
  const taskInput = {
    title: 'Prepare release notes',
    description: 'Summarize the upcoming release.',
    assignee: 'Product team',
    priority: 'High',
    dueDate: '2026-12-10',
    status: 'Pending',
  }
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
