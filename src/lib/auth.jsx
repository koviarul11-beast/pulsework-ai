import { useEffect, useRef, useState } from 'react'
import { io } from 'socket.io-client'
import { api } from '@/lib/api'
import { AuthContext } from '@/lib/authContext'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [socket, setSocket] = useState(null)
  const authRequestId = useRef(0)

  const updateUser = (nextUser) => {
    authRequestId.current += 1
    setUser(nextUser)
  }

  useEffect(() => {
    let active = true
    const requestId = authRequestId.current
    api.get('/auth/me')
      .then(({ data }) => {
        if (active && authRequestId.current === requestId) setUser(data.user)
      })
      .catch(() => {
        if (active && authRequestId.current === requestId) setUser(null)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!user?.id) return undefined

    const apiBaseUrl = String(api.defaults.baseURL || '/api')
    const apiUrl = new URL(apiBaseUrl, window.location.origin)
    const connection = io(apiUrl.origin, {
      withCredentials: true,
      transports: ['websocket', 'polling'],
      reconnection: true,
    })
    const handleConnect = () => setSocket(connection)
    const handleDisconnect = () => setSocket((current) => current === connection ? null : current)
    connection.on('connect', handleConnect)
    connection.on('disconnect', handleDisconnect)
    return () => {
      connection.disconnect()
    }
  }, [user?.id])

  return (
    <AuthContext.Provider value={{ user, setUser: updateUser, loading, socket }}>
      {children}
    </AuthContext.Provider>
  )
}
