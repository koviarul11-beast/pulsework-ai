import axios from 'axios'

const configuredBaseUrl = import.meta.env.VITE_API_URL?.trim()
const productionApiUrl = 'https://pulsework-ai-j1ii.onrender.com/api'
const baseURL = import.meta.env.PROD
  ? (configuredBaseUrl?.startsWith('http')
    ? configuredBaseUrl.replace(/\/+$/, '')
    : productionApiUrl)
  : (configuredBaseUrl
    ? configuredBaseUrl.replace(/\/+$/, '')
    : '/api')

export const api = axios.create({
  baseURL,
  timeout: 10000,
  headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
  withCredentials: true,
})
