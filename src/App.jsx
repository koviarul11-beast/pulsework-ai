import { useEffect, useState } from 'react'
import { BrowserRouter, Link, Navigate, NavLink, Route, Routes, useNavigate, useParams } from 'react-router-dom'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  CheckCircle2,
  CircleHelp,
  Clock3,
  Command,
  LayoutDashboard,
  ListTodo,
  LockKeyhole,
  Mail,
  Menu,
  Paperclip,
  Plus,
  ShieldCheck,
  Sparkles,
  UsersRound,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { api } from '@/lib/api'
import { suggestTask } from '@/lib/ai'
import { createTask, deleteTask, getTask, getTasks, updateTask } from '@/lib/tasks'
import { uploadFile } from '@/lib/uploads'
import './App.css'

const taskSchema = z.object({
  title: z.string().trim().min(3, 'Use at least 3 characters for the task title.'),
  description: z.string().trim().min(1, 'Add a short task description.'),
  assignee: z.string().trim().min(1, 'Enter who this task is assigned to.'),
  priority: z.enum(['Low', 'Medium', 'High'], { error: 'Choose a priority.' }),
  dueDate: z.string().min(1, 'Choose a due date.').refine(
    (value) => !Number.isNaN(Date.parse(value)),
    'Enter a valid due date.',
  ),
  status: z.enum(['Pending', 'In Progress', 'Completed'], { error: 'Choose a task status.' }),
})

const loginSchema = z.object({
  username: z.string().trim().min(3, 'Enter your username.'),
  password: z.string().min(8, 'Password must be at least 8 characters.'),
})

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Enter your full name.'),
  username: z.string().trim().min(3, 'Username must be at least 3 characters.').max(30, 'Username must be 30 characters or fewer.').regex(/^[a-zA-Z0-9._-]+$/, 'Use only letters, numbers, dots, underscores, or hyphens.'),
  email: z.email({ error: 'Enter a valid email address.' }),
  password: z.string().min(8, 'Use at least 8 characters.'),
  confirmPassword: z.string().min(1, 'Confirm your password.'),
}).refine((values) => values.password === values.confirmPassword, {
  path: ['confirmPassword'],
  message: 'Passwords do not match.',
})

const featureItems = [
  {
    icon: ListTodo,
    title: 'Work, in one clear view',
    description: 'Bring priorities, deadlines, and ownership together so every next step feels obvious.',
  },
  {
    icon: UsersRound,
    title: 'Teams that move together',
    description: 'Keep people connected to the work and give everyone a shared picture of progress.',
  },
  {
    icon: Sparkles,
    title: 'More focus, less busywork',
    description: 'Make room for deep work with thoughtful workflows that take the friction out of planning.',
  },
]

function Brand({ light = false }) {
  return (
    <Link className={`brand ${light ? 'brand-light' : ''}`} to="/" aria-label="Pulseworks home">
      <span className="brand-name">pulseworks</span>
      <span className="brand-ai">AI</span>
    </Link>
  )
}

function LandingPage() {
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <main className="landing-page">
      <header className="site-header">
        <div className="header-inner">
          <Brand />
          <button
            type="button"
            className="mobile-menu-button"
            aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
          <nav className={`site-nav ${menuOpen ? 'site-nav-open' : ''}`} aria-label="Main navigation">
            <a href="#features" onClick={() => setMenuOpen(false)}>Why Pulseworks</a>
            <a href="#approach" onClick={() => setMenuOpen(false)}>Our approach</a>
            <div className="nav-actions">
              <Button variant="ghost" render={<Link to="/login" />}>Log in</Button>
              <Button className="button-gold" render={<Link to="/register" />}>Get started <ArrowRight size={16} /></Button>
            </div>
          </nav>
        </div>
      </header>

      <section className="hero-section">
        <div className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-line" /> A calmer way to get work done</div>
          <h1>Good work happens when <span>everything</span> comes together.</h1>
          <p className="hero-description">
            A thoughtful workspace for ambitious teams. Plan the work, bring your people along,
            and make progress you can actually feel.
          </p>
          <div className="hero-actions">
            <Button className="button-dark" size="lg" render={<Link to="/register" />}>Build your workspace <ArrowRight size={17} /></Button>
            <a className="text-link" href="#features">Explore the platform <ArrowDownRight size={16} /></a>
          </div>
          <div className="hero-proof">
            <div className="proof-avatars" aria-hidden="true">
              <span>AM</span><span>JR</span><span>SK</span><span>+</span>
            </div>
            <p><strong>Made for teams that care</strong><br />Thoughtful work starts with a better rhythm.</p>
          </div>
        </div>
        <div className="hero-visual">
          <img
            className="hero-photo"
            src="https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=1400&q=85"
            alt="Colleagues collaborating around a table"
          />
          <div className="hero-photo-shade" />
          <div className="visual-caption">
            <span className="caption-dot" />
            <span>Better together, every day</span>
          </div>
          <div className="floating-note">
            <span className="note-icon"><Check size={16} /></span>
            <div><strong>Project momentum</strong><span>Looking really good</span></div>
            <ArrowUpRight size={16} className="note-arrow" />
          </div>
          <div className="visual-index">01 <span>/</span> 03</div>
        </div>
      </section>

      <section className="trust-strip" aria-label="Platform benefits">
        <p>SPACE TO DO YOUR BEST WORK</p>
        <div><ShieldCheck size={16} /> Private by design</div>
        <div><Clock3 size={16} /> Clear by default</div>
        <div><UsersRound size={16} /> Better together</div>
      </section>

      <section className="features-section" id="features">
        <div className="section-heading">
          <div>
            <div className="eyebrow"><span className="eyebrow-line" /> The workday, reimagined</div>
            <h2>Less juggling.<br /><span>More meaningful work.</span></h2>
          </div>
          <p>Everything your team needs to stay aligned and make progress, without adding another layer of complexity.</p>
        </div>
        <div className="feature-grid">
          {featureItems.map(({ icon: Icon, title, description }, index) => (
            <article className="feature-card" key={title}>
              <div className={`feature-icon feature-icon-${index}`}><Icon size={20} strokeWidth={1.8} /></div>
              <span className="feature-number">0{index + 1}</span>
              <h3>{title}</h3>
              <p>{description}</p>
              <ArrowUpRight className="feature-arrow" size={18} />
            </article>
          ))}
        </div>
      </section>

      <section className="story-section" id="approach">
        <div className="story-image-wrap">
          <img
            src="https://images.unsplash.com/photo-1556761175-b413da4baf72?auto=format&fit=crop&w=1200&q=85"
            alt="Team sharing ideas during a working session"
            loading="lazy"
          />
          <div className="image-label">Space for your next big idea</div>
        </div>
        <div className="story-copy">
          <div className="eyebrow"><span className="eyebrow-line" /> A little more human</div>
          <h2>Make room for the work that <span>matters.</span></h2>
          <p>Less switching between tools. More clarity around who is doing what, and why. Pulseworks helps your team build a rhythm that feels good and gets great work over the line.</p>
          <Link className="text-link" to="/register">Find your team’s rhythm <ArrowRight size={16} /></Link>
          <div className="story-stat"><strong>One</strong><span>shared place to get everyone moving forward.</span></div>
        </div>
      </section>

      <footer className="site-footer">
        <Brand />
        <p>Make meaningful work, together.</p>
        <div><Link to="/login">Log in</Link><Link to="/register">Create account</Link></div>
        <span className="footer-copy">© 2026 Pulseworks</span>
      </footer>
    </main>
  )
}

function AuthLayout({ children, heading, description, mode }) {
  return (
    <main className="auth-page">
      <section className="auth-story">
        <Brand light />
        <div className="auth-story-content">
          <div className="eyebrow eyebrow-light"><span className="eyebrow-line" /> A workspace with room to grow</div>
          <h1>{heading}</h1>
          <p>{description}</p>
          <div className="auth-photo">
            <img src="https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=1100&q=85" alt="Team collaborating in a bright studio" />
            <span>Good ideas move further together.</span>
          </div>
        </div>
        <span className="auth-copyright">© 2026 Pulseworks · Thoughtfully made for teams</span>
      </section>
      <section className="auth-main">
        <div className="auth-mobile-brand"><Brand /></div>
        <Card className="auth-card">
          <CardContent>
            <div className="auth-heading">
              <span className="auth-kicker">{mode === 'login' ? 'YOUR WORKSPACE IS WAITING' : 'START SOMETHING GOOD'}</span>
              <h2>{mode === 'login' ? 'Welcome back' : 'Create your account'}</h2>
              <p>{mode === 'login' ? 'Sign in to pick up where you left off.' : 'A better workday starts with a few details.'}</p>
            </div>
            {children}
            <p className="auth-switch">
              {mode === 'login' ? 'New to Pulseworks?' : 'Already part of Pulseworks?'}{' '}
              <Link to={mode === 'login' ? '/register' : '/login'}>
                {mode === 'login' ? 'Create an account' : 'Sign in'}
              </Link>
            </p>
            <div className="auth-secure"><LockKeyhole size={14} /> Your team’s information stays private.</div>
          </CardContent>
        </Card>
      </section>
    </main>
  )
}

function FormError({ children }) {
  if (!children) return null
  return <p className="field-error" role="alert">{children}</p>
}

function LoginPage() {
  const navigate = useNavigate()
  const [message, setMessage] = useState('')
  const [authError, setAuthError] = useState('')
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(loginSchema),
  })

  const onSubmit = async (values) => {
    setAuthError('')
    try {
      const { data } = await api.post('/auth/login', values)
      window.sessionStorage.setItem('pulseworks.authToken', data.token)
      setMessage('You’re signed in. Your workspace is ready.')
      navigate('/dashboard', { replace: true })
    } catch (error) {
      setAuthError(error.response?.data?.error || 'Sign in failed. Check your connection and try again.')
    }
  }

  return (
    <AuthLayout mode="login" heading={<>A better way to<br />move work forward.</>} description="A focused home for your people, projects, and next great ideas.">
      <form className="auth-form" onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className="field-group">
          <Label htmlFor="login-username">Username</Label>
          <div className="input-with-icon"><Mail size={17} /><Input id="login-username" placeholder="Your username" autoComplete="username" aria-invalid={Boolean(errors.username)} {...register('username')} /></div>
          <FormError>{errors.username?.message}</FormError>
        </div>
        <div className="field-group">
          <div className="field-label-row"><Label htmlFor="login-password">Password</Label><Link to="/forgot-password">Forgot password?</Link></div>
          <div className="input-with-icon"><LockKeyhole size={17} /><Input id="login-password" type="password" placeholder="Enter your password" autoComplete="current-password" aria-invalid={Boolean(errors.password)} {...register('password')} /></div>
          <FormError>{errors.password?.message}</FormError>
        </div>
        {authError && <p className="field-error" role="alert">{authError}</p>}
        {message && <p className="form-success" role="status">{message}</p>}
        <Button className="auth-submit" type="submit" disabled={isSubmitting}>Sign in <ArrowRight size={16} /></Button>
      </form>
    </AuthLayout>
  )
}

function RegisterPage() {
  const navigate = useNavigate()
  const [authError, setAuthError] = useState('')
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(registerSchema),
  })

  const onSubmit = async (values) => {
    setAuthError('')
    try {
      const { data } = await api.post('/auth/register', {
        name: values.name,
        username: values.username,
        email: values.email,
        password: values.password,
      })
      window.sessionStorage.setItem('pulseworks.authToken', data.token)
      navigate('/dashboard', { replace: true })
    } catch (error) {
      setAuthError(error.response?.data?.error || 'Your account could not be created. Check your connection and try again.')
    }
  }

  return (
    <AuthLayout mode="register" heading={<>Good work starts<br />with a good team.</>} description="Create your space to plan clearly, collaborate openly, and make progress together.">
      <form className="auth-form" onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className="field-group">
          <Label htmlFor="register-name">Full name</Label>
          <Input id="register-name" placeholder="Your name" autoComplete="name" aria-invalid={Boolean(errors.name)} {...register('name')} />
          <FormError>{errors.name?.message}</FormError>
        </div>
        <div className="field-group">
          <Label htmlFor="register-username">Username</Label>
          <Input id="register-username" placeholder="Choose a username" autoComplete="username" aria-invalid={Boolean(errors.username)} {...register('username')} />
          <FormError>{errors.username?.message}</FormError>
        </div>
        <div className="field-group">
          <Label htmlFor="register-email">Email address</Label>
          <Input id="register-email" type="email" placeholder="you@company.com" autoComplete="email" aria-invalid={Boolean(errors.email)} {...register('email')} />
          <FormError>{errors.email?.message}</FormError>
        </div>
        <div className="auth-input-grid">
          <div className="field-group">
            <Label htmlFor="register-password">Password</Label>
            <Input id="register-password" type="password" placeholder="8+ characters" autoComplete="new-password" aria-invalid={Boolean(errors.password)} {...register('password')} />
            <FormError>{errors.password?.message}</FormError>
          </div>
          <div className="field-group">
            <Label htmlFor="register-confirm">Confirm password</Label>
            <Input id="register-confirm" type="password" placeholder="Repeat password" autoComplete="new-password" aria-invalid={Boolean(errors.confirmPassword)} {...register('confirmPassword')} />
            <FormError>{errors.confirmPassword?.message}</FormError>
          </div>
        </div>
        {authError && <p className="field-error" role="alert">{authError}</p>}
        <Button className="auth-submit" type="submit" disabled={isSubmitting}>Create account <ArrowRight size={16} /></Button>
        <p className="terms-note">By creating an account, you agree to keep things thoughtful and respectful.</p>
      </form>
    </AuthLayout>
  )
}

function ForgotPasswordPage() {
  const [sent, setSent] = useState(false)
  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(z.object({ email: z.email({ error: 'Enter a valid email address.' }) })),
  })
  return (
    <main className="forgot-page">
      <Brand />
      <Card className="forgot-card">
        <CardContent>
          <span className="auth-kicker">ACCOUNT SUPPORT</span>
          <h1>Reset your password</h1>
          <p>Enter your email and we’ll send you a link to reset your password.</p>
          {sent ? (
            <p className="form-success" role="status">If an account exists for that email, a reset link is on its way.</p>
          ) : (
            <form className="auth-form" onSubmit={handleSubmit(() => setSent(true))} noValidate>
              <div className="field-group">
                <Label htmlFor="reset-email">Email address</Label>
                <Input id="reset-email" type="email" placeholder="you@company.com" {...register('email')} />
                <FormError>{errors.email?.message}</FormError>
              </div>
              <Button className="auth-submit" type="submit">Send reset link <ArrowRight size={16} /></Button>
            </form>
          )}
          <Link className="back-link" to="/login">Back to sign in</Link>
        </CardContent>
      </Card>
    </main>
  )
}

function WorkspaceLayout({ children, title, description }) {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const navigate = useNavigate()
  const closeSidebar = () => setSidebarOpen(false)
  const signOut = async () => {
    try { await api.post('/auth/logout') } catch { /* local sign-out remains safe */ }
    window.sessionStorage.removeItem('pulseworks.authToken')
    navigate('/login', { replace: true })
  }
  return (
    <main className="workspace">
      <aside className={`workspace-sidebar ${sidebarOpen ? 'workspace-sidebar-open' : ''}`}>
        <div className="workspace-brand-row"><Brand /><button className="sidebar-close" type="button" onClick={closeSidebar} aria-label="Close menu"><X size={18} /></button></div>
        <p className="sidebar-label">WORKSPACE</p>
        <nav className="workspace-nav" aria-label="Workspace navigation">
          <NavLink to="/dashboard" onClick={closeSidebar}><LayoutDashboard size={17} /> Overview</NavLink>
          <NavLink to="/tasks" end onClick={closeSidebar}><ListTodo size={17} /> All tasks</NavLink>
          <NavLink to="/tasks/new" onClick={closeSidebar}><ListTodo size={17} /> Create a task</NavLink>
        </nav>
        <div className="sidebar-bottom">
          <div className="help-card"><CircleHelp size={17} /><div><strong>Need a hand?</strong><span>We’re here to help.</span></div></div>
          <Link to="/" className="sidebar-home">← Back to Pulseworks</Link>
          <button type="button" className="sidebar-home sidebar-signout" onClick={signOut}>Sign out</button>
        </div>
      </aside>
      {sidebarOpen && <button className="sidebar-backdrop" onClick={closeSidebar} aria-label="Close menu" />}
      <section className="workspace-main">
        <header className="workspace-topbar">
          <button type="button" className="workspace-menu-button" onClick={() => setSidebarOpen(true)} aria-label="Open menu"><Menu size={20} /></button>
          <div className="workspace-breadcrumb"><span>Workspace</span><span>/</span><strong>{title}</strong></div>
          <div className="user-avatar" aria-label="Account menu">PW</div>
        </header>
        <div className="workspace-content">
          <div className="workspace-page-heading"><div><p className="eyebrow"><span className="eyebrow-line" /> YOUR TEAM, IN SYNC</p><h1>{title}</h1><p>{description}</p></div></div>
          {children}
        </div>
      </section>
    </main>
  )
}

function DashboardPage() {
  const [tasks, setTasks] = useState([])
  const [taskError, setTaskError] = useState('')
  const weekStart = new Date()
  weekStart.setHours(0, 0, 0, 0)
  weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7))
  const weekEnd = new Date(weekStart)
  weekEnd.setDate(weekEnd.getDate() + 7)
  const dueThisWeek = tasks.filter((task) => {
    if (task.status === 'Completed') return false
    const dueDate = new Date(`${task.dueDate}T00:00:00`)
    return !Number.isNaN(dueDate.getTime()) && dueDate >= weekStart && dueDate < weekEnd
  }).length

  useEffect(() => {
    let active = true
    getTasks()
      .then((data) => {
        if (active) setTasks(data)
      })
      .catch(() => {
        if (active) setTaskError('Tasks could not be loaded. Check your connection and try again.')
      })
    return () => { active = false }
  }, [])

  return (
    <WorkspaceLayout title="Overview" description="A little clarity for everything you’re moving forward.">
      <div className="dashboard-welcome">
        <div><span className="welcome-label">MONDAY, LET’S MAKE IT COUNT</span><h2>Good morning.</h2><p>Here’s what’s happening across your workspace today.</p></div>
        <div className="welcome-icon"><Command size={24} /></div>
      </div>
      <div className="stats-grid">
        <Card className="stat-card"><CardContent><span>Active tasks</span><strong>{tasks.filter((task) => task.status !== 'Completed').length.toString().padStart(2, '0')}</strong><small><span className="stat-trend">On track</span> across your workspace</small><div className="stat-icon stat-rose"><ListTodo size={19} /></div></CardContent></Card>
        <Card className="stat-card"><CardContent><span>Completed tasks</span><strong>{tasks.filter((task) => task.status === 'Completed').length.toString().padStart(2, '0')}</strong><small>Every finish moves work forward</small><div className="stat-icon stat-gold"><CheckCircle2 size={19} /></div></CardContent></Card>
        <Card className="stat-card"><CardContent><span>Due this week</span><strong>{dueThisWeek.toString().padStart(2, '0')}</strong><small>Keep the momentum going</small><div className="stat-icon stat-peach"><CalendarDays size={19} /></div></CardContent></Card>
      </div>
      <div className="dashboard-columns">
        <Card className="dashboard-card task-list-card">
          <CardContent>
            <div className="card-heading"><div><span className="card-kicker">YOUR FOCUS</span><h3>Recent tasks</h3></div><div className="card-heading-actions"><Link className="view-all-link" to="/tasks">View all</Link><Button className="button-light" render={<Link to="/tasks/new" />}>New task <Plus size={16} /></Button></div></div>
            {taskError ? <p className="api-feedback" role="alert">{taskError}</p> : tasks.length ? (
              <div className="recent-task-list">
                {tasks.slice(-4).reverse().map((task) => (
                  <Link className="recent-task" to={`/tasks/${task.id}`} key={task.id}>
                    <span className={`task-status-dot status-${task.status.toLowerCase().replace(' ', '-')}`} />
                    <div className="recent-task-main"><strong>{task.title}</strong><span>{task.assignee} · Due {task.dueDate}</span></div>
                    <span className={`priority-pill priority-${task.priority.toLowerCase()}`}>{task.priority}</span>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="empty-tasks"><span className="empty-icon"><ListTodo size={21} /></span><strong>Your next great thing starts here.</strong><p>Create a task and give your team a clear next step.</p><Button variant="outline" render={<Link to="/tasks/new" />}>Create your first task <ArrowRight size={15} /></Button></div>
            )}
          </CardContent>
        </Card>
      </div>
    </WorkspaceLayout>
  )
}

function TaskListPage() {
  const [tasks, setTasks] = useState([])
  const [taskState, setTaskState] = useState({ loading: true, error: '' })
  const [statusFilter, setStatusFilter] = useState('All statuses')
  const [search, setSearch] = useState('')
  useEffect(() => {
    let active = true
    getTasks()
      .then((data) => {
        if (!active) return
        setTasks(data)
        setTaskState({ loading: false, error: '' })
      })
      .catch(() => {
        if (active) setTaskState({ loading: false, error: 'Tasks could not be loaded. Check your connection and try again.' })
      })
    return () => { active = false }
  }, [])
  const filteredTasks = tasks.filter((task) => {
    const matchesStatus = statusFilter === 'All statuses' || task.status === statusFilter
    const query = search.trim().toLowerCase()
    const matchesSearch = !query || `${task.title} ${task.assignee}`.toLowerCase().includes(query)
    return matchesStatus && matchesSearch
  }).reverse()

  return (
    <WorkspaceLayout title="All tasks" description="Keep every commitment visible, owned, and moving forward.">
      <div className="task-list-toolbar">
        <label className="task-search">
          <span className="sr-only">Search tasks</span>
          <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search title or assignee" />
        </label>
        <label className="task-filter">
          <span className="sr-only">Filter tasks by status</span>
          <select className="app-select" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option>All statuses</option><option>Pending</option><option>In Progress</option><option>In Review</option><option>Completed</option>
          </select>
        </label>
        <Button className="button-dark" render={<Link to="/tasks/new" />}>New task <Plus size={16} /></Button>
      </div>
      {taskState.loading ? <p className="api-feedback">Loading tasks…</p> : taskState.error ? <p className="api-feedback" role="alert">{taskState.error}</p> : filteredTasks.length ? (
        <div className="managed-task-list">
          {filteredTasks.map((task) => (
            <Card className="managed-task-card" key={task.id}>
              <CardContent>
                <span className={`task-status-dot status-${task.status.toLowerCase().replace(' ', '-')}`} />
                <div className="managed-task-copy">
                  <Link to={`/tasks/${task.id}`} className="managed-task-title">{task.title}</Link>
                  <span>{task.assignee} <span aria-hidden="true">·</span> Due {task.dueDate}</span>
                </div>
                <span className={`priority-pill priority-${task.priority.toLowerCase()}`}>{task.priority}</span>
                <span className={`status-pill status-pill-${task.status.toLowerCase().replace(' ', '-')}`}>{task.status}</span>
                <Link className="managed-task-open" to={`/tasks/${task.id}`}>Details <ArrowRight size={14} /></Link>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="task-empty-state"><CardContent>
          <span className="empty-icon"><ListTodo size={21} /></span>
          <strong>{tasks.length ? 'No tasks match those filters.' : 'Your task list is ready for a first step.'}</strong>
          <p>{tasks.length ? 'Try another search or status.' : 'Create a task to give your team a clear next step.'}</p>
          {!tasks.length && <Button className="button-dark" render={<Link to="/tasks/new" />}>Create a task <ArrowRight size={15} /></Button>}
        </CardContent></Card>
      )}
    </WorkspaceLayout>
  )
}

function TaskAttachmentField({ attachment, onChange }) {
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')

  const handleFile = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    if (file.size > 10 * 1024 * 1024) {
      setUploadError('The file must be 10 MB or smaller.')
      return
    }

    setUploadError('')
    setUploading(true)
    try {
      const uploaded = await uploadFile(file)
      onChange({
        uploadId: uploaded.id,
        name: uploaded.originalName,
        url: uploaded.url,
        publicId: uploaded.publicId,
        contentType: uploaded.contentType,
      })
    } catch (error) {
      setUploadError(error.response?.data?.error || 'The file could not be uploaded.')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="field-group">
      <Label htmlFor="task-attachment">Attachment <span className="optional-mark">(optional)</span></Label>
      {attachment ? (
        <div className="task-attachment-selected">
          <Paperclip size={16} />
          {attachment.contentType?.startsWith('image/') && attachment.url && (
            <a href={attachment.url} target="_blank" rel="noreferrer">
              <img className="task-attachment-preview" src={attachment.url} alt={attachment.name} />
            </a>
          )}
          {attachment.url
            ? <a href={attachment.url} target="_blank" rel="noreferrer">{attachment.name}</a>
            : <span>{attachment.name}</span>}
          <button type="button" aria-label="Remove attachment" onClick={() => onChange(null)}><X size={15} /></button>
        </div>
      ) : (
        <label className="task-upload-area" htmlFor="task-attachment">
          <Paperclip size={17} />
          <span>{uploading ? 'Uploading…' : 'Choose a file to attach'}</span>
          <small>JPEG, PNG, WEBP, GIF or PDF · 10 MB max</small>
        </label>
      )}
      <input
        id="task-attachment"
        className="task-file-input"
        type="file"
        accept=".jpg,.jpeg,.png,.webp,.gif,.pdf,image/jpeg,image/png,image/webp,image/gif,application/pdf"
        onChange={handleFile}
        disabled={uploading}
      />
      {uploadError && <p className="api-feedback" role="alert">{uploadError}</p>}
    </div>
  )
}

function TaskDetailsPage() {
  const { taskId } = useParams()
  const [task, setTask] = useState(null)
  const [taskState, setTaskState] = useState({ loading: true, error: '' })
  const navigate = useNavigate()

  useEffect(() => {
    let active = true
    getTask(taskId)
      .then((data) => {
        if (!active) return
        setTask(data)
        setTaskState({ loading: false, error: '' })
      })
      .catch(() => {
        if (active) setTaskState({ loading: false, error: 'This task could not be loaded. Check your connection and try again.' })
      })
    return () => { active = false }
  }, [taskId])

  const handleDeleteTask = async () => {
    if (!window.confirm(`Delete “${task.title}”? This cannot be undone.`)) return
    try {
      await deleteTask(taskId)
      navigate('/tasks')
    } catch {
      setTaskState({ loading: false, error: 'The task could not be deleted. Check your connection and try again.' })
    }
  }

  if (taskState.loading) return <WorkspaceLayout title="Task details" description=""><p className="api-feedback">Loading task…</p></WorkspaceLayout>
  if (!task) return <NotFoundPage />

  return (
    <WorkspaceLayout title="Task details" description="A clear view of the work, its owner, and what comes next.">
      <div className="task-detail-actions">
        <Link className="back-link-inline" to="/tasks">← All tasks</Link>
        <div>
          <Button className="button-light" render={<Link to={`/tasks/${task.id}/edit`} />}>Edit task</Button>
          <Button className="button-delete" type="button" onClick={handleDeleteTask}>Delete task</Button>
        </div>
      </div>
      {taskState.error && <p className="api-feedback" role="alert">{taskState.error}</p>}
      <Card className="task-detail-card">
        <CardContent>
          <div className="task-detail-heading">
            <div>
              <span className={`status-pill status-pill-${task.status.toLowerCase().replace(' ', '-')}`}>{task.status}</span>
              <h2>{task.title}</h2>
              <p>Created {new Date(task.createdAt).toLocaleDateString()}</p>
            </div>
            <span className={`priority-pill priority-${task.priority.toLowerCase()}`}>{task.priority} priority</span>
          </div>
          <div className="task-detail-grid">
            <section><span className="detail-label">Description</span><p className="task-description">{task.description}</p></section>
            <section><span className="detail-label">Assigned to</span><p>{task.assignee}</p></section>
            <section><span className="detail-label">Due date</span><p>{task.dueDate}</p></section>
            <section><span className="detail-label">Task status</span><p>{task.status}</p></section>
            {task.attachment?.url && (
              <section>
                <span className="detail-label">Attachment</span>
                {task.attachment.contentType?.startsWith('image/') && (
                  <a className="task-detail-image-link" href={task.attachment.url} target="_blank" rel="noreferrer">
                    <img className="task-detail-image" src={task.attachment.url} alt={task.attachment.name || 'Task attachment'} />
                  </a>
                )}
                <a className="task-detail-attachment" href={task.attachment.url} target="_blank" rel="noreferrer">
                  <Paperclip size={15} /> {task.attachment.name || 'View attachment'}
                </a>
              </section>
            )}
          </div>
        </CardContent>
      </Card>
    </WorkspaceLayout>
  )
}

function EditTaskPage() {
  const { taskId } = useParams()
  const navigate = useNavigate()
  const [task, setTask] = useState(null)
  const [taskState, setTaskState] = useState({ loading: true, error: '' })
  const [attachment, setAttachment] = useState(null)
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(taskSchema),
  })

  useEffect(() => {
    let active = true
    getTask(taskId)
      .then((data) => {
        if (!active) return
        setTask(data)
        reset({
          title: data.title,
          description: data.description,
          assignee: data.assignee,
          priority: data.priority,
          dueDate: data.dueDate,
          status: data.status,
        })
        setAttachment(data.attachment || null)
        setTaskState({ loading: false, error: '' })
      })
      .catch(() => {
        if (active) setTaskState({ loading: false, error: 'This task could not be loaded. Check your connection and try again.' })
      })
    return () => { active = false }
  }, [taskId, reset])

  const onSubmit = async (values) => {
    try {
      await updateTask(taskId, { ...values, attachment })
      navigate(`/tasks/${taskId}`)
    } catch {
      setTaskState({ loading: false, error: 'Changes could not be saved. Check your connection and try again.' })
    }
  }

  if (taskState.loading) return <WorkspaceLayout title="Edit task" description=""><p className="api-feedback">Loading task…</p></WorkspaceLayout>
  if (!task) return <NotFoundPage />

  return (
    <WorkspaceLayout title="Edit task" description="Update the details so everyone can keep moving with confidence.">
      <Link className="back-link-inline task-edit-back" to={`/tasks/${taskId}`}>← Back to task</Link>
      <Card className="task-form-card task-edit-card">
        <CardContent>
          <div className="task-form-intro"><span className="task-form-icon"><ListTodo size={19} /></span><div><h2>Update task details</h2><p>Changes are saved to this workspace.</p></div></div>
          {taskState.error && <p className="api-feedback" role="alert">{taskState.error}</p>}
          <form className="task-form" onSubmit={handleSubmit(onSubmit)} noValidate>
            <div className="field-group">
              <Label htmlFor="edit-task-title">Task title <span className="required-mark">*</span></Label>
              <Input id="edit-task-title" aria-invalid={Boolean(errors.title)} {...register('title')} />
              <FormError>{errors.title?.message}</FormError>
            </div>
            <div className="field-group">
              <Label htmlFor="edit-task-description">Description <span className="required-mark">*</span></Label>
              <textarea id="edit-task-description" className="app-textarea" rows={4} aria-invalid={Boolean(errors.description)} {...register('description')} />
              <FormError>{errors.description?.message}</FormError>
            </div>
            <div className="field-group">
              <Label htmlFor="edit-task-assignee">Assigned to <span className="required-mark">*</span></Label>
              <Input id="edit-task-assignee" placeholder="Enter a name or team" aria-invalid={Boolean(errors.assignee)} {...register('assignee')} />
              <FormError>{errors.assignee?.message}</FormError>
            </div>
            <div className="task-fields-row">
              <div className="field-group">
                <Label htmlFor="edit-task-priority">Priority <span className="required-mark">*</span></Label>
                <select id="edit-task-priority" className="app-select" aria-invalid={Boolean(errors.priority)} {...register('priority')}>
                  <option value="">Select priority</option><option>Low</option><option>Medium</option><option>High</option>
                </select>
                <FormError>{errors.priority?.message}</FormError>
              </div>
              <div className="field-group">
                <Label htmlFor="edit-task-status">Task status <span className="required-mark">*</span></Label>
                <select id="edit-task-status" className="app-select" aria-invalid={Boolean(errors.status)} {...register('status')}>
                  <option value="">Select status</option><option>Pending</option><option>In Progress</option><option>In Review</option><option>Completed</option>
                </select>
                <FormError>{errors.status?.message}</FormError>
              </div>
            </div>
            <div className="field-group task-date-group">
              <Label htmlFor="edit-task-due-date">Due date <span className="required-mark">*</span></Label>
              <Input id="edit-task-due-date" type="date" aria-invalid={Boolean(errors.dueDate)} {...register('dueDate')} />
              <FormError>{errors.dueDate?.message}</FormError>
            </div>
            <TaskAttachmentField attachment={attachment} onChange={setAttachment} />
            <div className="task-submit-row">
              <Link className="back-link-inline" to={`/tasks/${taskId}`}>Cancel</Link>
              <Button className="button-dark" type="submit" disabled={isSubmitting}>Save changes <Check size={16} /></Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </WorkspaceLayout>
  )
}

function TaskPage() {
  const navigate = useNavigate()
  const { register, handleSubmit, formState: { errors, isSubmitting }, setValue } = useForm({
    resolver: zodResolver(taskSchema),
    defaultValues: { title: '', description: '', assignee: '', priority: '', dueDate: '', status: '' },
  })

  const [submitError, setSubmitError] = useState('')
  const [attachment, setAttachment] = useState(null)
  const [aiPrompt, setAiPrompt] = useState('')
  const [aiState, setAiState] = useState({ loading: false, error: '', success: false })
  const handleAiSuggestion = async () => {
    if (!aiPrompt.trim()) {
      setAiState({ loading: false, error: 'Describe the task you want help planning.', success: false })
      return
    }

    setAiState({ loading: true, error: '', success: false })
    try {
      const task = await suggestTask(aiPrompt.trim())
      for (const field of ['title', 'description', 'assignee', 'priority', 'dueDate', 'status']) {
        setValue(field, task[field], { shouldDirty: true, shouldValidate: true })
      }
      setAiState({ loading: false, error: '', success: true })
    } catch (error) {
      setAiState({
        loading: false,
        error: error.response?.data?.error || 'AI could not draft the task. Please try again.',
        success: false,
      })
    }
  }
  const onSubmit = async (values) => {
    setSubmitError('')
    try {
      await createTask({ ...values, ...(attachment ? { attachment } : {}) })
      navigate('/dashboard')
    } catch {
      setSubmitError('The task could not be created. Check your connection and try again.')
    }
  }

  return (
    <WorkspaceLayout title="Create a task" description="Make the next step clear, with the right people and details in place.">
      <div className="task-layout">
        <Card className="task-form-card">
          <CardContent>
            <div className="task-form-intro"><span className="task-form-icon"><Plus size={19} /></span><div><h2>Task details</h2><p>Give your team the context to do their best work.</p></div></div>
            <section className="ai-task-assistant" aria-labelledby="ai-task-heading">
              <div className="ai-task-heading"><span className="ai-task-icon"><Sparkles size={16} /></span><div><strong id="ai-task-heading">Draft with Pulseworks AI</strong><span>Describe the work and Gemini will fill in a first draft for you.</span></div></div>
              <div className="ai-task-controls">
                <textarea
                  className="app-textarea ai-task-prompt"
                  aria-label="Describe the task to draft"
                  placeholder="e.g. Plan a launch checklist for our new mobile app, due next Friday"
                  rows={2}
                  maxLength={500}
                  value={aiPrompt}
                  onChange={(event) => setAiPrompt(event.target.value)}
                />
                <Button className="button-light ai-task-button" type="button" disabled={aiState.loading} onClick={handleAiSuggestion}>
                  <Sparkles size={15} /> {aiState.loading ? 'Drafting…' : 'Draft task'}
                </Button>
              </div>
              <p className="ai-safety-note" role="note">
                Safety active: prompts and AI drafts are sanitized; AI use is limited to 100 requests per 15 minutes.
              </p>
              {aiState.error && <p className="ai-task-feedback" role="alert">{aiState.error}</p>}
              {aiState.success && <p className="ai-task-feedback ai-task-success" role="status">Draft ready. AI output was sanitized; review the fields below before creating the task.</p>}
            </section>
            <form className="task-form" onSubmit={handleSubmit(onSubmit)} noValidate>
              <div className="field-group">
                <Label htmlFor="task-title">Task title <span className="required-mark">*</span></Label>
                <Input id="task-title" placeholder="e.g. Prepare the quarterly product update" aria-invalid={Boolean(errors.title)} {...register('title')} />
                <FormError>{errors.title?.message}</FormError>
              </div>
              <div className="field-group">
                <Label htmlFor="task-description">Description <span className="required-mark">*</span></Label>
                <textarea id="task-description" className="app-textarea" placeholder="Add a little context, expected outcome, or anything else the team should know…" rows={4} aria-invalid={Boolean(errors.description)} {...register('description')} />
                <FormError>{errors.description?.message}</FormError>
              </div>
              <div className="field-group">
                <Label htmlFor="task-assignee">Assigned to <span className="required-mark">*</span></Label>
                <Input id="task-assignee" placeholder="Enter a name or team" aria-invalid={Boolean(errors.assignee)} {...register('assignee')} />
                <FormError>{errors.assignee?.message}</FormError>
              </div>
              <div className="task-fields-row">
                <div className="field-group">
                  <Label htmlFor="task-priority">Priority <span className="required-mark">*</span></Label>
                  <select id="task-priority" className="app-select" aria-invalid={Boolean(errors.priority)} {...register('priority')}>
                    <option value="">Select priority</option><option>Low</option><option>Medium</option><option>High</option>
                  </select>
                  <FormError>{errors.priority?.message}</FormError>
                </div>
                <div className="field-group">
                  <Label htmlFor="task-status">Task status <span className="required-mark">*</span></Label>
                  <select id="task-status" className="app-select" aria-invalid={Boolean(errors.status)} {...register('status')}>
                    <option value="">Select status</option><option>Pending</option><option>In Progress</option><option>In Review</option><option>Completed</option>
                  </select>
                  <FormError>{errors.status?.message}</FormError>
                </div>
              </div>
              <div className="field-group task-date-group">
                <Label htmlFor="task-due-date">Due date <span className="required-mark">*</span></Label>
                <Input id="task-due-date" type="date" aria-invalid={Boolean(errors.dueDate)} {...register('dueDate')} />
                <FormError>{errors.dueDate?.message}</FormError>
              </div>
              <TaskAttachmentField attachment={attachment} onChange={setAttachment} />
              <div className="task-submit-row">
                <span>All fields are required</span>
                <Button className="button-dark" type="submit" disabled={isSubmitting}>
                  Create task <ArrowRight size={16} />
                </Button>
              </div>
              {submitError && <p className="api-feedback" role="alert">{submitError}</p>}
            </form>
          </CardContent>
        </Card>
        <aside className="task-aside">
          <Card className="task-aside-card"><CardContent>
            <span className="aside-icon"><Sparkles size={18} /></span>
            <span className="card-kicker">A THOUGHTFUL TIP</span>
            <h3>Clarity is a team superpower.</h3>
            <p>A specific title and a little context can help everyone get started with confidence.</p>
            <div className="aside-rule" />
            <div className="aside-check"><CheckCircle2 size={16} /><span>Clear ownership</span></div>
            <div className="aside-check"><CheckCircle2 size={16} /><span>A realistic due date</span></div>
            <div className="aside-check"><CheckCircle2 size={16} /><span>Room to do great work</span></div>
          </CardContent></Card>
          <Link className="cancel-task-link" to="/dashboard">Cancel and return to overview</Link>
        </aside>
      </div>
    </WorkspaceLayout>
  )
}

function NotFoundPage() {
  return <main className="not-found"><Brand /><p className="eyebrow">NOT QUITE THE RIGHT PLACE</p><h1>This page took a wrong turn.</h1><Link className="text-link" to="/">Back to the home page <ArrowRight size={16} /></Link></main>
}

function RequireAuth({ children }) {
  return window.sessionStorage.getItem('pulseworks.authToken')
    ? children
    : <Navigate to="/login" replace />
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/dashboard" element={<RequireAuth><DashboardPage /></RequireAuth>} />
        <Route path="/tasks" element={<RequireAuth><TaskListPage /></RequireAuth>} />
        <Route path="/tasks/new" element={<RequireAuth><TaskPage /></RequireAuth>} />
        <Route path="/tasks/:taskId" element={<RequireAuth><TaskDetailsPage /></RequireAuth>} />
        <Route path="/tasks/:taskId/edit" element={<RequireAuth><EditTaskPage /></RequireAuth>} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
