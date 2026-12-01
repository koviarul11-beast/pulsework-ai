const { after, before, test } = require('node:test')
const assert = require('node:assert/strict')
const createApp = require('../app')

let server
let baseUrl

before(async () => {
  server = createApp().listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  baseUrl = `http://127.0.0.1:${server.address().port}`
})

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve())
  })
})

test('sets Helmet headers and restricts CORS to the configured frontend', async () => {
  const allowed = await fetch(`${baseUrl}/api/employees`, {
    headers: { Origin: 'http://localhost:5173' },
  })
  assert.equal(allowed.headers.get('access-control-allow-origin'), 'http://localhost:5173')
  assert.ok(allowed.headers.get('x-content-type-options'))

  const denied = await fetch(`${baseUrl}/api/employees`, {
    headers: { Origin: 'https://unauthorized.example' },
  })
  assert.equal(denied.headers.get('access-control-allow-origin'), null)

  const preflight = await fetch(`${baseUrl}/api/employees`, {
    method: 'OPTIONS',
    headers: {
      Origin: 'http://localhost:5173',
      'Access-Control-Request-Method': 'DELETE',
    },
  })
  assert.equal(preflight.status, 204)
  assert.match(preflight.headers.get('access-control-allow-methods'), /GET.*POST.*PUT.*DELETE/)
})

test('supports employee read, create, update, and delete operations', async () => {
  const createdResponse = await fetch(`${baseUrl}/api/employees`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Taylor Quinn', email: 'taylor@example.com' }),
  })
  assert.equal(createdResponse.status, 201)
  const created = await createdResponse.json()

  const getResponse = await fetch(`${baseUrl}/api/employees/${created.id}`)
  assert.equal(getResponse.status, 200)
  assert.equal((await getResponse.json()).name, 'Taylor Quinn')

  const updateResponse = await fetch(`${baseUrl}/api/employees/${created.id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Taylor Morgan', email: 'taylor.morgan@example.com' }),
  })
  assert.equal(updateResponse.status, 200)
  assert.equal((await updateResponse.json()).name, 'Taylor Morgan')

  const deleteResponse = await fetch(`${baseUrl}/api/employees/${created.id}`, {
    method: 'DELETE',
  })
  assert.equal(deleteResponse.status, 204)

  const missingResponse = await fetch(`${baseUrl}/api/employees/${created.id}`)
  assert.equal(missingResponse.status, 404)
})

test('returns useful errors for invalid input and IDs', async () => {
  const invalidBody = await fetch(`${baseUrl}/api/employees`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'No Email' }),
  })
  assert.equal(invalidBody.status, 400)
  assert.equal((await invalidBody.json()).error, 'A valid email is required.')

  const invalidId = await fetch(`${baseUrl}/api/employees/not-an-id`)
  assert.equal(invalidId.status, 400)

  const missingId = await fetch(`${baseUrl}/api/employees/999999`)
  assert.equal(missingId.status, 404)
})
