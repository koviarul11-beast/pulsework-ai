import axios from 'axios'

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  timeout: 10000,
  headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
  withCredentials: true,
})

api.interceptors.request.use((config) => {
  const token = window.sessionStorage.getItem('pulseworks.authToken')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})
