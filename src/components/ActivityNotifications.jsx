import { useEffect, useState } from 'react'
import { Bell, Check, Clock3, X } from 'lucide-react'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/authContext'

function activityId(activity) {
  return activity.id || activity._id
}

function addActivity(current, activity) {
  if (current.some((item) => activityId(item) === activityId(activity))) return current
  return [activity, ...current].slice(0, 20)
}

function activityTime(activity) {
  return new Date(activity.createdAt).toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export function NotificationCenter() {
  const { socket, user } = useAuth()
  const [notifications, setNotifications] = useState([])
  const [open, setOpen] = useState(false)
  const [selectedId, setSelectedId] = useState('')
  const [toast, setToast] = useState(null)
  const [error, setError] = useState('')
  const unreadCount = notifications.filter((notification) => !notification.isRead).length

  useEffect(() => {
    let active = true
    api.get('/notifications', { params: { limit: 20 } })
      .then(({ data }) => {
        if (active) {
          setNotifications(data)
          setError('')
        }
      })
      .catch(() => {
        if (active) setError('Notifications could not be loaded.')
      })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!socket) return undefined
    const handleNotification = (notification) => {
      setNotifications((current) => addActivity(current, notification))
      setToast(notification)
    }
    socket.on('notification', handleNotification)
    return () => socket.off('notification', handleNotification)
  }, [socket])

  useEffect(() => {
    if (!toast) return undefined
    const timeout = window.setTimeout(() => setToast(null), 7000)
    return () => window.clearTimeout(timeout)
  }, [toast])

  const markRead = async (notification) => {
    if (notification.isRead) return
    try {
      const { data } = await api.patch(`/notifications/${activityId(notification)}/read`)
      setNotifications((current) => current.map((item) => (
        activityId(item) === activityId(notification) ? data : item
      )))
    } catch {
      setError('This notification could not be marked as read.')
    }
  }

  const selectNotification = (notification) => {
    setSelectedId(activityId(notification))
    markRead(notification)
  }

  const openToastNotification = () => {
    if (!toast) return
    setOpen(true)
    selectNotification(toast)
    setToast(null)
  }

  const selectedNotification = notifications.find((notification) => activityId(notification) === selectedId)
  const detailHeading = selectedNotification
    ? user?.role === 'Admin' && ['Admin', 'Team', 'Project'].includes(selectedNotification.category)
      ? 'Administrative details'
      : `${selectedNotification.category || 'Activity'} details`
    : ''

  return (
    <div className="notification-center">
      <button
        className="notification-trigger"
        type="button"
        aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`}
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        <Bell size={17} />
        {unreadCount > 0 && <span className="notification-count">{unreadCount > 9 ? '9+' : unreadCount}</span>}
      </button>
      {open && (
        <section className="notification-popover" aria-label="Notifications">
          <div className="notification-popover-heading">
            <div><strong>Notifications</strong><span>{unreadCount ? `${unreadCount} unread` : 'You’re all caught up'}</span></div>
            <button type="button" className="notification-close" onClick={() => setOpen(false)} aria-label="Close notifications">×</button>
          </div>
          {error && <p className="notification-error" role="alert">{error}</p>}
          <div className="notification-list">
            {!notifications.length && !error && <p className="notification-empty">New workspace updates will appear here.</p>}
            {notifications.map((notification) => (
              <button
                type="button"
                className={`notification-item ${notification.isRead ? '' : 'notification-item-unread'} ${selectedId === activityId(notification) ? 'notification-item-selected' : ''}`}
                key={activityId(notification)}
                aria-expanded={selectedId === activityId(notification)}
                onClick={() => selectNotification(notification)}
              >
                <span className="notification-indicator">{notification.isRead ? <Check size={13} /> : <span />}</span>
                <span className="notification-item-copy">
                  <strong>{notification.message}</strong>
                  <small><Clock3 size={12} /> {activityTime(notification)}</small>
                </span>
              </button>
            ))}
          </div>
          {selectedNotification && (
            <section className="notification-details" aria-label="Notification details">
              <div className="notification-details-heading">
                <div><span className="card-kicker">{selectedNotification.category || 'WORKSPACE UPDATE'}</span><strong>{detailHeading}</strong></div>
                <button type="button" className="notification-close" onClick={() => setSelectedId('')} aria-label="Close notification details"><X size={16} /></button>
              </div>
              <p className="notification-details-message">{selectedNotification.message}</p>
              <dl className="notification-details-list">
                {(selectedNotification.details || []).map((detail, index) => (
                  <div key={`${detail.label}-${index}`}>
                    <dt>{detail.label}</dt>
                    <dd>{detail.value}</dd>
                  </div>
                ))}
                <div><dt>Received</dt><dd>{activityTime(selectedNotification)}</dd></div>
              </dl>
              {(!selectedNotification.details || selectedNotification.details.length === 0) && (
                <p className="notification-empty">There are no extra details for this update.</p>
              )}
            </section>
          )}
        </section>
      )}
      {toast && (
        <aside className="notification-toast" role="status">
          <button type="button" className="notification-toast-open" onClick={openToastNotification}>
            <span className="notification-toast-icon"><Bell size={17} /></span>
            <span className="notification-toast-copy">
              <small>New {toast.category || 'workspace'} update</small>
              <strong>{toast.message}</strong>
              {toast.details?.find((detail) => detail.label === 'Changed by') && (
                <span>Changed by {toast.details.find((detail) => detail.label === 'Changed by').value}</span>
              )}
              <em>Click to view details</em>
            </span>
          </button>
          <button type="button" className="notification-toast-dismiss" onClick={() => setToast(null)} aria-label="Dismiss notification">
            <X size={15} />
          </button>
        </aside>
      )}
    </div>
  )
}

export function ActivityFeed() {
  const { socket } = useAuth()
  const [activities, setActivities] = useState([])
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    api.get('/activities', { params: { limit: 8 } })
      .then(({ data }) => {
        if (active) {
          setActivities(data)
          setError('')
        }
      })
      .catch(() => {
        if (active) setError('Activity could not be loaded.')
      })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!socket) return undefined
    const handleNotification = (activity) => setActivities((current) => addActivity(current, activity).slice(0, 8))
    socket.on('notification', handleNotification)
    return () => socket.off('notification', handleNotification)
  }, [socket])

  return (
    <section className="activity-feed" aria-labelledby="activity-feed-heading">
      <div className="activity-feed-heading">
        <div><span className="card-kicker">STAY IN THE LOOP</span><h3 id="activity-feed-heading">Recent activity</h3></div>
      </div>
      {error ? <p className="notification-error" role="alert">{error}</p> : activities.length ? (
        <ol className="activity-feed-list">
          {activities.map((activity) => (
            <li className="activity-feed-item" key={activityId(activity)}>
              <span className="activity-feed-dot" />
              <div><strong>{activity.message}</strong><small>{activity.performedBy?.name ? `${activity.performedBy.name} · ` : ''}{activityTime(activity)}</small></div>
            </li>
          ))}
        </ol>
      ) : <p className="notification-empty">Workspace updates will show up here.</p>}
    </section>
  )
}

export function TaskComments({ taskId }) {
  const [comments, setComments] = useState([])
  const [body, setBody] = useState('')
  const [state, setState] = useState({ loading: true, saving: false, error: '' })

  useEffect(() => {
    let active = true
    api.get(`/tasks/${taskId}/comments`)
      .then(({ data }) => {
        if (active) {
          setComments(data)
          setState({ loading: false, saving: false, error: '' })
        }
      })
      .catch((requestError) => {
        if (active) setState({
          loading: false,
          saving: false,
          error: requestError.response?.data?.error || 'Comments could not be loaded.',
        })
      })
    return () => { active = false }
  }, [taskId])

  const submitComment = async (event) => {
    event.preventDefault()
    if (!body.trim()) return
    setState((current) => ({ ...current, saving: true, error: '' }))
    try {
      const { data } = await api.post(`/tasks/${taskId}/comments`, { body })
      setComments((current) => [...current, data])
      setBody('')
      setState((current) => ({ ...current, saving: false }))
    } catch (requestError) {
      setState((current) => ({
        ...current,
        saving: false,
        error: requestError.response?.data?.error || 'Your comment could not be added.',
      }))
    }
  }

  return (
    <section className="task-comments">
      <div className="activity-feed-heading"><div><span className="card-kicker">KEEP THE CONVERSATION GOING</span><h3>Task updates</h3></div></div>
      {state.error && <p className="api-feedback" role="alert">{state.error}</p>}
      {state.loading ? <p className="notification-empty">Loading updates…</p> : (
        <div className="task-comment-list">
          {!comments.length && <p className="notification-empty">No updates yet. Add the first one.</p>}
          {comments.map((comment) => (
            <article className="task-comment" key={comment.id || comment._id}>
              <strong>{comment.performedBy?.name || 'Workspace member'}</strong>
              <p>{comment.body}</p>
              <small>{activityTime(comment)}</small>
            </article>
          ))}
        </div>
      )}
      <form className="task-comment-form" onSubmit={submitComment}>
        <label className="sr-only" htmlFor={`task-comment-${taskId}`}>Add a task update</label>
        <textarea id={`task-comment-${taskId}`} maxLength={2000} value={body} onChange={(event) => setBody(event.target.value)} placeholder="Share an update with the team…" />
        <button className="button-light" type="submit" disabled={state.saving || !body.trim()}>{state.saving ? 'Posting…' : 'Post update'}</button>
      </form>
    </section>
  )
}
