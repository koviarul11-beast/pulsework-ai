import { useEffect, useRef, useState } from 'react'
import { api } from '@/lib/api'
import { AuthContext } from '@/lib/authContext'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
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

  return (
    <AuthContext.Provider value={{ user, setUser: updateUser, loading }}>
      {children}
    </AuthContext.Provider>
  )
}
