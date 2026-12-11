import axios from 'axios'

const configuredBaseUrl = import.meta.env.VITE_API_URL?.trim()
const baseURL = configuredBaseUrl
  ? configuredBaseUrl.replace(/\/+$/, '')
  : '/api'

export const api = axios.create({
  baseURL,
  timeout: 10000,
  headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
  withCredentials: true,
})
