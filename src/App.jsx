import { useEffect, useState } from 'react'
import { BrowserRouter, Link, Navigate, NavLink, Route, Routes, useNavigate, useParams } from 'react-router-dom'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm, useWatch } from 'react-hook-form'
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
import { AuthProvider } from '@/lib/auth'
import { useAuth } from '@/lib/authContext'
import { suggestTask, summarizeTask } from '@/lib/ai'
import { createTask, deleteTask, getTask, getTasks, updateTask } from '@/lib/tasks'
import { uploadFile } from '@/lib/uploads'
import { ActivityFeed, NotificationCenter, TaskComments } from '@/components/ActivityNotifications'
import AdminProjectsPage from '@/pages/AdminProjectsPage'
import AdminTeamsPage from '@/pages/AdminTeamsPage'
import EmployeeTeamProjectsPage from '@/pages/EmployeeTeamProjectsPage'
import './App.css'

const taskSchema = z.object({
  title: z.string().trim().min(3, 'Use at least 3 characters for the task title.'),
  description: z.string().trim().min(1, 'Add a short task description.'),
  assignee: z.string().trim().min(1, 'Enter who this task is assigned to.'),
  assignedTo: z.string().optional(),
  project: z.string().optional(),
  team: z.string().optional(),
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
  role: z.enum(['Admin', 'Employee'], { error: 'Choose your account role.' }),
})

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Enter your full name.'),
  username: z.string().trim().min(3, 'Username must be at least 3 characters.').max(30, 'Username must be 30 characters or fewer.').regex(/^[a-zA-Z0-9._-]+$/, 'Use only letters, numbers, dots, underscores, or hyphens.'),
  email: z.email({ error: 'Enter a valid email address.' }),
  role: z.literal('Employee'),
  password: z.string().min(8, 'Use at least 8 characters.'),
  confirmPassword: z.string().min(1, 'Confirm your password.'),
}).refine((values) => values.password === values.confirmPassword, {
  path: ['confirmPassword'],
  message: 'Passwords do not match.',
})

function getRecordId(record) {
  if (record === null || record === undefined) return ''
  if (typeof record === 'object') return String(record.id || record._id || '')
  return String(record)
}

function getEmployeeTeams(teams, employeeId) {
  if (!employeeId) return []
  return teams.filter((team) => team.isActive !== false
    && (team.members || []).some((member) => getRecordId(member) === employeeId))
}

function getTeamProjects(projects, teamId) {
  if (!teamId) return []
  return projects.filter((project) => (project.teams || []).some((team) => getRecordId(team) === teamId))
}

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

function EmployeeAiAssistant() {
  const [prompt, setPrompt] = useState('')
  const [draft, setDraft] = useState(null)
  const [state, setState] = useState({ loading: false, error: '' })

  const handleSubmit = async (event) => {
    event.preventDefault()
    setState({ loading: true, error: '' })
    setDraft(null)
    try {
      setDraft(await suggestTask(prompt.trim()))
      setState({ loading: false, error: '' })
    } catch (error) {
      setState({
        loading: false,
        error: error.response?.data?.error || 'AI could not draft a task. Please try again.',
      })
    }
  }

  return (
    <section className="ai-task-assistant" aria-labelledby="employee-ai-heading">
      <div className="ai-task-heading">
        <span className="ai-task-icon"><Sparkles size={16} /></span>
        <div><strong id="employee-ai-heading">Draft with Pulseworks AI</strong><span>Get a task draft to share with your Admin. This does not create or assign a task.</span></div>
      </div>
      <form className="ai-task-controls" onSubmit={handleSubmit}>
        <textarea
          className="ai-task-prompt"
          aria-label="Describe the work for an AI task draft"
          maxLength={500}
          placeholder="Describe the work you need help planning…"
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
        />
        <Button className="ai-task-button" type="submit" disabled={state.loading || !prompt.trim()}>
          <Sparkles size={14} /> {state.loading ? 'Drafting…' : 'Draft task'}
        </Button>
      </form>
      {state.error && <p className="ai-task-feedback" role="alert">{state.error}</p>}
      {draft && (
        <div className="ai-task-feedback ai-task-success employee-ai-draft" role="status">
          <strong>{draft.title}</strong>
          <p>{draft.description}</p>
          <small>{draft.priority} priority · Due {draft.dueDate} · Suggested assignee: {draft.assignee}</small>
        </div>
      )}
    </section>
  )
}

function LoginPage() {
  const navigate = useNavigate()
  const { setUser } = useAuth()
  const [message, setMessage] = useState('')
  const [authError, setAuthError] = useState('')
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { role: 'Employee' },
  })

  const onSubmit = async (values) => {
    setAuthError('')
    try {
      const { data } = await api.post('/auth/login', values)
      setUser(data.user)
      setMessage('You’re signed in. Your workspace is ready.')
      navigate(data.user.role === 'Admin' ? '/admin' : '/employee', { replace: true })
    } catch (error) {
      setAuthError(error.response?.data?.error || 'Sign in failed. Check your connection and try again.')
    }
  }

  return (
    <AuthLayout mode="login" heading={<>A better way to<br />move work forward.</>} description="A focused home for your people, projects, and next great ideas.">
      <form className="auth-form" onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className="field-group">
          <Label htmlFor="login-role">Sign in as</Label>
          <select id="login-role" className="app-select" aria-invalid={Boolean(errors.role)} {...register('role')}>
            <option value="Employee">Employee</option>
            <option value="Admin">Admin</option>
          </select>
          <FormError>{errors.role?.message}</FormError>
        </div>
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
  const { setUser } = useAuth()
  const [authError, setAuthError] = useState('')
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: { role: 'Employee' },
  })

  const onSubmit = async (values) => {
    setAuthError('')
    try {
      const { data } = await api.post('/auth/register', {
        name: values.name,
        username: values.username,
        email: values.email,
        password: values.password,
        role: values.role,
      })
      setUser(data.user)
      navigate('/employee', { replace: true })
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
        <div className="field-group">
          <Label htmlFor="register-role">Account role</Label>
          <select id="register-role" className="app-select" {...register('role')}>
            <option value="Employee">Employee</option>
          </select>
          <small>Admin access is assigned by an existing Admin.</small>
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
  const [signOutError, setSignOutError] = useState('')
  const navigate = useNavigate()
  const { user, setUser } = useAuth()
  const closeSidebar = () => setSidebarOpen(false)
  const signOut = async () => {
    setSignOutError('')
    try {
      await api.post('/auth/logout')
      setUser(null)
      navigate('/login', { replace: true })
    } catch {
      setSignOutError('Sign out failed. Check your connection and try again.')
    }
  }
  return (
    <main className="workspace">
      <aside className={`workspace-sidebar ${sidebarOpen ? 'workspace-sidebar-open' : ''}`}>
        <div className="workspace-brand-row"><Brand /><button className="sidebar-close" type="button" onClick={closeSidebar} aria-label="Close menu"><X size={18} /></button></div>
        <p className="sidebar-label">WORKSPACE</p>
        <nav className="workspace-nav" aria-label="Workspace navigation">
          <NavLink to={user?.role === 'Admin' ? '/admin' : '/employee'} onClick={closeSidebar}><LayoutDashboard size={17} /> Overview</NavLink>
          <NavLink to="/tasks" end onClick={closeSidebar}><ListTodo size={17} /> {user?.role === 'Admin' ? 'All tasks' : 'My tasks'}</NavLink>
          {user?.role === 'Admin' && <NavLink to="/tasks/new" onClick={closeSidebar}><ListTodo size={17} /> Create a task</NavLink>}
          {user?.role === 'Admin' && <NavLink to="/admin/users" onClick={closeSidebar}><UsersRound size={17} /> Manage users</NavLink>}
          {user?.role === 'Admin' && <NavLink to="/admin/teams" onClick={closeSidebar}><UsersRound size={17} /> Manage teams</NavLink>}
          {user?.role === 'Admin' && <NavLink to="/admin/projects" onClick={closeSidebar}><ListTodo size={17} /> Manage projects</NavLink>}
          {user?.role === 'Employee' && <NavLink to="/employee/team-projects" onClick={closeSidebar}><UsersRound size={17} /> My team & projects</NavLink>}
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
          <div className="workspace-topbar-actions">
            <NotificationCenter />
            <div className="user-avatar" aria-label={`${user?.name || 'User'} - ${user?.role || 'Employee'}`}>{user?.name?.slice(0, 2).toUpperCase() || 'PW'}</div>
          </div>
        </header>
        <div className="workspace-content">
          <div className="workspace-page-heading"><div><p className="eyebrow"><span className="eyebrow-line" /> YOUR TEAM, IN SYNC</p><h1>{title}</h1><p>{description}</p></div></div>
          {signOutError && <p className="api-feedback" role="alert">{signOutError}</p>}
          {children}
        </div>
      </section>
    </main>
  )
}

function DashboardPage({ role }) {
  const [tasks, setTasks] = useState([])
  const [taskError, setTaskError] = useState('')
  const [statusDrafts, setStatusDrafts] = useState({})
  const [statusSavingId, setStatusSavingId] = useState('')
  const [statusError, setStatusError] = useState('')
  const completedTasks = tasks.filter((task) => task.status === 'Completed').length
  const taskProgress = tasks.length ? Math.round((completedTasks / tasks.length) * 100) : 0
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
    const loadTasks = () => {
      getTasks()
        .then((data) => {
          if (!active) return
          setTasks(data)
          setStatusDrafts({})
          setTaskError('')
        })
        .catch(() => {
          if (active) setTaskError('Tasks could not be loaded. Check your connection and try again.')
        })
    }
    loadTasks()
    window.addEventListener('focus', loadTasks)
    return () => {
      active = false
      window.removeEventListener('focus', loadTasks)
    }
  }, [])

  const handleEmployeeTaskStatus = async (event, task) => {
    event.preventDefault()
    const status = statusDrafts[task.id] || task.status
    setStatusSavingId(task.id)
    setStatusError('')
    try {
      await updateTask(task.id, { ...task, status })
      setTasks((current) => current.map((item) => item.id === task.id ? { ...item, status } : item))
      setStatusDrafts((current) => {
        const next = { ...current }
        delete next[task.id]
        return next
      })
    } catch (error) {
      setStatusError(error.response?.data?.error || 'The task status could not be updated.')
    } finally {
      setStatusSavingId('')
    }
  }

  return (
    <WorkspaceLayout
      title={role === 'Admin' ? 'Admin workspace' : 'Employee workspace'}
      description={role === 'Admin'
        ? 'Manage assignments, AI task drafts, and your team’s workload.'
        : 'See your assigned work and update task progress.'}
    >
      <div className="dashboard-welcome">
        <div><span className="welcome-label">{role === 'Admin' ? 'ADMIN CONTROL CENTER' : 'YOUR ASSIGNED WORK'}</span><h2>Good morning.</h2><p>{role === 'Admin' ? 'Review and assign work across your workspace.' : 'Here are the tasks assigned to you.'}</p></div>
        <div className="welcome-icon"><Command size={24} /></div>
      </div>
      <div className="stats-grid">
        <Card className="stat-card"><CardContent><span>Active tasks</span><strong>{tasks.filter((task) => task.status !== 'Completed').length.toString().padStart(2, '0')}</strong><small><span className="stat-trend">On track</span> across your workspace</small><div className="stat-icon stat-rose"><ListTodo size={19} /></div></CardContent></Card>
        <Card className="stat-card"><CardContent><span>Completed tasks</span><strong>{tasks.filter((task) => task.status === 'Completed').length.toString().padStart(2, '0')}</strong><small>Every finish moves work forward</small><div className="stat-icon stat-gold"><CheckCircle2 size={19} /></div></CardContent></Card>
        <Card className="stat-card"><CardContent><span>Due this week</span><strong>{dueThisWeek.toString().padStart(2, '0')}</strong><small>Keep the momentum going</small><div className="stat-icon stat-peach"><CalendarDays size={19} /></div></CardContent></Card>
      </div>
      {role === 'Employee' && (
        <Card className="employee-progress-card">
          <CardContent>
            <div className="employee-progress-heading"><div><span className="card-kicker">YOUR PROGRESS</span><h3>My completed tasks</h3></div><strong>{taskProgress}%</strong></div>
            <div className="employee-progress-track" role="progressbar" aria-label="Your completed task progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow={taskProgress}>
              <span style={{ width: `${taskProgress}%` }} />
            </div>
            <p>{completedTasks} of {tasks.length} assigned tasks completed</p>
          </CardContent>
        </Card>
      )}
      {role === 'Employee' && <EmployeeAiAssistant />}
      <div className="dashboard-columns">
        <Card className="dashboard-card task-list-card">
          <CardContent>
            <div className="card-heading"><div><span className="card-kicker">{role === 'Admin' ? 'WORKSPACE TASKS' : 'ASSIGNED TO YOU'}</span><h3>{role === 'Admin' ? 'All tasks' : 'My tasks'}</h3></div><div className="card-heading-actions"><Link className="view-all-link" to="/tasks">View all</Link>{role === 'Admin' && <Button className="button-light" render={<Link to="/tasks/new" />}>Assign a task <Plus size={16} /></Button>}</div></div>
            {taskError ? <p className="api-feedback" role="alert">{taskError}</p> : tasks.length ? (
              <div className="recent-task-list">
                {tasks.slice(-4).reverse().map((task) => (
                  <div className="recent-task-row" key={task.id}>
                    <Link className="recent-task" to={`/tasks/${task.id}`}>
                      <span className={`task-status-dot status-${task.status.toLowerCase().replace(' ', '-')}`} />
                      <div className="recent-task-main"><strong>{task.title}</strong><span>{task.assignee} · Due {task.dueDate}</span></div>
                      <span className={`priority-pill priority-${task.priority.toLowerCase()}`}>{task.priority}</span>
                      {role === 'Admin' && <span className={`status-pill status-pill-${task.status.toLowerCase().replace(' ', '-')}`}>{task.status}</span>}
                    </Link>
                    {role === 'Employee' && (
                      <form className="employee-status-form" onSubmit={(event) => handleEmployeeTaskStatus(event, task)}>
                        <label className="sr-only" htmlFor={`dashboard-status-${task.id}`}>Update status for {task.title}</label>
                        <select
                          id={`dashboard-status-${task.id}`}
                          className="app-select"
                          value={statusDrafts[task.id] || task.status}
                          onChange={(event) => setStatusDrafts((current) => ({ ...current, [task.id]: event.target.value }))}
                        >
                          <option>Pending</option><option>In Progress</option><option>Completed</option>
                        </select>
                        <Button className="button-light" type="submit" disabled={statusSavingId === task.id}>Update</Button>
                      </form>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="empty-tasks"><span className="empty-icon"><ListTodo size={21} /></span><strong>{role === 'Admin' ? 'No tasks yet.' : 'No tasks assigned yet.'}</strong><p>{role === 'Admin' ? 'Create a task and assign it to an employee.' : 'Your Admin will assign tasks to you here.'}</p>{role === 'Admin' && <Button variant="outline" render={<Link to="/tasks/new" />}>Create your first task <ArrowRight size={15} /></Button>}</div>
            )}
            {statusError && <p className="api-feedback" role="alert">{statusError}</p>}
          </CardContent>
        </Card>
      </div>
      <ActivityFeed />
    </WorkspaceLayout>
  )
}

function AdminUsersPage() {
  const [users, setUsers] = useState([])
  const [roleDrafts, setRoleDrafts] = useState({})
  const [search, setSearch] = useState('')
  const [state, setState] = useState({ loading: true, savingId: '', error: '', success: '' })

  useEffect(() => {
    let active = true
    api.get('/users', { params: { search, page: 1, limit: 100 } })
      .then(({ data }) => {
        if (!active) return
        setUsers(data.users)
        setState((current) => ({ ...current, loading: false, error: '' }))
      })
      .catch((error) => {
        if (active) {
          setState((current) => ({
            ...current,
            loading: false,
            error: error.response?.data?.error || 'Users could not be loaded.',
          }))
        }
      })
    return () => { active = false }
  }, [search])

  const reloadUsers = async () => {
    const { data } = await api.get('/users', { params: { search, page: 1, limit: 100 } })
    setUsers(data.users)
  }

  const updateUser = async (user, update) => {
    setState({ loading: false, savingId: user.id, error: '', success: '' })
    try {
      await api.put(`/users/${user.id}`, update)
      await reloadUsers()
      setState({ loading: false, savingId: '', error: '', success: `${user.name}'s account was updated.` })
    } catch (error) {
      setState({
        loading: false,
        savingId: '',
        error: error.response?.data?.error || 'The user could not be updated.',
        success: '',
      })
    }
  }

  return (
    <WorkspaceLayout title="Manage users" description="Set account roles and enable or disable access.">
      <Card className="dashboard-card">
        <CardContent>
          <div className="card-heading">
            <div><span className="card-kicker">ADMIN ONLY</span><h3>Workspace users</h3></div>
            <Input aria-label="Search users" placeholder="Search name, username, or email" value={search} onChange={(event) => {
              setState((current) => ({ ...current, loading: true }))
              setSearch(event.target.value)
            }} />
          </div>
          {state.error && <p className="api-feedback" role="alert">{state.error}</p>}
          {state.success && <p className="form-success" role="status">{state.success}</p>}
          {state.loading ? <p className="api-feedback">Loading users…</p> : users.length ? (
            <div className="managed-task-list">
              {users.map((user) => (
                <div className="managed-task-card" key={user.id}>
                  <div className="managed-task-copy">
                    <strong>{user.name}</strong>
                    <span>{user.username} · {user.email}</span>
                  </div>
                  <select
                    className="app-select"
                    aria-label={`Role for ${user.name}`}
                    value={roleDrafts[user.id] || user.role}
                    onChange={(event) => setRoleDrafts((current) => ({ ...current, [user.id]: event.target.value }))}
                  >
                    <option value="Employee">Employee</option>
                    <option value="Admin">Admin</option>
                  </select>
                  <Button
                    className="button-light"
                    type="button"
                    disabled={state.savingId === user.id}
                    onClick={() => updateUser(user, { role: roleDrafts[user.id] || user.role })}
                  >
                    Save role
                  </Button>
                  <Button
                    className={user.isActive ? 'button-delete' : 'button-light'}
                    type="button"
                    disabled={state.savingId === user.id}
                    onClick={() => updateUser(user, { isActive: !user.isActive })}
                  >
                    {user.isActive ? 'Deactivate' : 'Activate'}
                  </Button>
                </div>
              ))}
            </div>
          ) : <p className="api-feedback">No users found.</p>}
        </CardContent>
      </Card>
    </WorkspaceLayout>
  )
}

function TaskListPage() {
  const { user } = useAuth()
  const [tasks, setTasks] = useState([])
  const [taskState, setTaskState] = useState({ loading: true, error: '' })
  const [statusFilter, setStatusFilter] = useState('All statuses')
  const [search, setSearch] = useState('')
  useEffect(() => {
    let active = true
    const loadTasks = () => {
      getTasks()
        .then((data) => {
          if (!active) return
          setTasks(data)
          setTaskState({ loading: false, error: '' })
        })
        .catch(() => {
          if (active) setTaskState({ loading: false, error: 'Tasks could not be loaded. Check your connection and try again.' })
        })
    }
    loadTasks()
    window.addEventListener('focus', loadTasks)
    return () => {
      active = false
      window.removeEventListener('focus', loadTasks)
    }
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
            <option>All statuses</option><option>Pending</option><option>In Progress</option><option>Completed</option>
          </select>
        </label>
        {user?.role === 'Admin' && <Button className="button-dark" render={<Link to="/tasks/new" />}>Assign a task <Plus size={16} /></Button>}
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
          {!tasks.length && user?.role === 'Admin' && <Button className="button-dark" render={<Link to="/tasks/new" />}>Create a task <ArrowRight size={15} /></Button>}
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
  const { user } = useAuth()
  const { taskId } = useParams()
  const [task, setTask] = useState(null)
  const [taskState, setTaskState] = useState({ loading: true, error: '' })
  const [summaryState, setSummaryState] = useState({ loading: false, error: '', summary: '' })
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

  const handleEmployeeStatus = async (event) => {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const status = formData.get('status')
    try {
      await updateTask(taskId, { ...task, status })
      setTask((current) => ({ ...current, status }))
      setTaskState({ loading: false, error: '' })
    } catch (error) {
      setTaskState({
        loading: false,
        error: error.response?.data?.error || 'The task status could not be updated.',
      })
    }
  }

  const handleSummarizeTask = async () => {
    setSummaryState({ loading: true, error: '', summary: '' })
    try {
      const summary = await summarizeTask(task.description)
      setSummaryState({ loading: false, error: '', summary })
    } catch (error) {
      setSummaryState({
        loading: false,
        error: error.response?.data?.error || 'The task could not be summarized. Please try again.',
        summary: '',
      })
    }
  }

  if (taskState.loading) return <WorkspaceLayout title="Task details" description=""><p className="api-feedback">Loading task…</p></WorkspaceLayout>
  if (!task) return <NotFoundPage />

  return (
    <WorkspaceLayout title="Task details" description="A clear view of the work, its owner, and what comes next.">
      <div className="task-detail-actions">
        <Link className="back-link-inline" to="/tasks">← All tasks</Link>
        <div>
          {user?.role === 'Employee' ? (
            <form className="task-detail-status-form" onSubmit={handleEmployeeStatus}>
              <label className="sr-only" htmlFor="assigned-task-status">Update task status</label>
              <select id="assigned-task-status" className="app-select" name="status" defaultValue={task.status}>
                <option>Pending</option><option>In Progress</option><option>Completed</option>
              </select>
              <Button className="button-light" type="submit">Update status</Button>
            </form>
          ) : (
            <>
              <Button className="button-light" render={<Link to={`/tasks/${task.id}/edit`} />}>Edit task</Button>
              {user?.role === 'Admin' && <Button className="button-delete" type="button" onClick={handleDeleteTask}>Delete task</Button>}
            </>
          )}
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
            <section className="task-ai-summary">
              <span className="detail-label">AI summary</span>
              {summaryState.summary && <p className="task-ai-summary-text" aria-live="polite">{summaryState.summary}</p>}
              {summaryState.error && <p className="ai-task-feedback" role="alert">{summaryState.error}</p>}
              <Button className="button-light" type="button" disabled={summaryState.loading} onClick={handleSummarizeTask}>
                <Sparkles size={14} /> {summaryState.loading ? 'Summarizing…' : 'Summarize with AI'}
              </Button>
            </section>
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
      <Card className="task-comments-card"><CardContent><TaskComments taskId={taskId} /></CardContent></Card>
    </WorkspaceLayout>
  )
}

function EditTaskPage() {
  const { taskId } = useParams()
  const navigate = useNavigate()
  const [task, setTask] = useState(null)
  const [taskState, setTaskState] = useState({ loading: true, error: '' })
  const [employeeError, setEmployeeError] = useState('')
  const [relatedOptionsError, setRelatedOptionsError] = useState('')
  const [attachment, setAttachment] = useState(null)
  const [employees, setEmployees] = useState([])
  const [assignmentOptions, setAssignmentOptions] = useState({ teams: [], projects: [] })
  const [assignmentOptionsLoaded, setAssignmentOptionsLoaded] = useState(false)
  const { register, handleSubmit, reset, setValue, control, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(taskSchema),
  })
  const selectedEmployeeId = useWatch({ control, name: 'assignedTo' }) || ''
  const selectedTeamId = useWatch({ control, name: 'team' }) || ''
  const selectedProjectId = useWatch({ control, name: 'project' }) || ''
  const employeeTeams = getEmployeeTeams(assignmentOptions.teams, selectedEmployeeId)
  const availableProjects = getTeamProjects(assignmentOptions.projects, selectedTeamId)

  useEffect(() => {
    let active = true
    api.get('/users', { params: { role: 'Employee', active: true, limit: 100 } })
      .then(({ data }) => {
        if (active) setEmployees(data.users)
      })
      .catch((error) => {
        if (active) setEmployeeError(error.response?.data?.error || 'Employee accounts could not be loaded.')
      })
    Promise.all([api.get('/teams'), api.get('/projects')])
      .then(([teamsResponse, projectsResponse]) => {
        if (active) {
          setAssignmentOptions({ teams: teamsResponse.data, projects: projectsResponse.data })
          setAssignmentOptionsLoaded(true)
        }
      })
      .catch((error) => {
        if (active) setRelatedOptionsError(error.response?.data?.error || 'Team and project options could not be loaded.')
      })
    return () => { active = false }
  }, [])

  const selectEmployee = (employeeId) => {
    const employee = employees.find((user) => user.id === employeeId)
    const teamsForEmployee = getEmployeeTeams(assignmentOptions.teams, employeeId)
    const teamId = teamsForEmployee.length === 1 ? getRecordId(teamsForEmployee[0]) : ''
    const projectsForTeam = getTeamProjects(assignmentOptions.projects, teamId)
    setValue('assignedTo', employeeId, { shouldValidate: true, shouldDirty: true })
    setValue('assignee', employee?.name || '', { shouldValidate: true, shouldDirty: true })
    setValue('team', teamId, { shouldValidate: true, shouldDirty: true })
    setValue('project', projectsForTeam.length === 1 ? getRecordId(projectsForTeam[0]) : '', { shouldValidate: true, shouldDirty: true })
  }

  const selectTeam = (teamId) => {
    const projectsForTeam = getTeamProjects(assignmentOptions.projects, teamId)
    setValue('team', teamId, { shouldValidate: true, shouldDirty: true })
    setValue('project', projectsForTeam.length === 1 ? getRecordId(projectsForTeam[0]) : '', { shouldValidate: true, shouldDirty: true })
  }

  useEffect(() => {
    if (!assignmentOptionsLoaded || !selectedEmployeeId) return
    const teamsForEmployee = getEmployeeTeams(assignmentOptions.teams, selectedEmployeeId)
    let resolvedTeamId = selectedTeamId
    if (!teamsForEmployee.some((team) => getRecordId(team) === selectedTeamId)) {
      resolvedTeamId = teamsForEmployee.length === 1 ? getRecordId(teamsForEmployee[0]) : ''
      setValue('team', resolvedTeamId, { shouldValidate: true })
    }

    const projectsForTeam = getTeamProjects(assignmentOptions.projects, resolvedTeamId)
    if (!projectsForTeam.some((project) => getRecordId(project) === selectedProjectId)) {
      setValue('project', projectsForTeam.length === 1 ? getRecordId(projectsForTeam[0]) : '', { shouldValidate: true })
    }
  }, [assignmentOptions, assignmentOptionsLoaded, selectedEmployeeId, selectedTeamId, selectedProjectId, setValue])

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
          assignedTo: getRecordId(data.assignedTo),
          team: getRecordId(data.team),
          project: getRecordId(data.project),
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
    if (!assignmentOptionsLoaded) {
      setTaskState({
        loading: false,
        error: relatedOptionsError || 'Team and project options are still loading. Please try again.',
      })
      return
    }
    if (!values.assignedTo) {
      setTaskState({ loading: false, error: 'Assign this task to an active Employee before saving.' })
      return
    }
    if (employeeTeams.length > 0 && !values.team) {
      setTaskState({ loading: false, error: "Choose which of the employee's teams this task belongs to." })
      return
    }
    if (getTeamProjects(assignmentOptions.projects, values.team).length > 0 && !values.project) {
      setTaskState({ loading: false, error: 'Choose a project for the selected team.' })
      return
    }
    try {
      await updateTask(taskId, { ...values, attachment })
      navigate(`/tasks/${taskId}`)
    } catch (error) {
      setTaskState({
        loading: false,
        error: error.response?.data?.error || 'Changes could not be saved. Check your connection and try again.',
      })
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
              <Label htmlFor="edit-task-assigned-user">Assigned to employee <span className="required-mark">*</span></Label>
              <select
                id="edit-task-assigned-user"
                className="app-select"
                aria-invalid={Boolean(errors.assignedTo || errors.assignee)}
                value={selectedEmployeeId}
                onChange={(event) => selectEmployee(event.target.value)}
              >
                <option value="">Select an employee</option>
                {employees.map((user) => <option value={user.id} key={user.id}>{user.name} ({user.username})</option>)}
              </select>
              <input type="hidden" {...register('assignedTo')} />
              <input type="hidden" {...register('assignee')} />
              <FormError>{employeeError || errors.assignedTo?.message || errors.assignee?.message}</FormError>
            </div>
            <div className="task-fields-row">
              <div className="field-group">
                <Label htmlFor="edit-task-team">Team{employeeTeams.length > 0 && <span className="required-mark"> *</span>}</Label>
                <select
                  id="edit-task-team"
                  className="app-select"
                  value={selectedTeamId}
                  disabled={!selectedEmployeeId || employeeTeams.length === 0}
                  onChange={(event) => selectTeam(event.target.value)}
                >
                  <option value="">{employeeTeams.length > 1 ? 'Choose a team' : employeeTeams.length === 1 ? 'Auto-selected from membership' : 'No team available'}</option>
                  {employeeTeams.map((team) => <option value={getRecordId(team)} key={getRecordId(team)}>{team.name}</option>)}
                </select>
                <input type="hidden" {...register('team')} />
              </div>
              <div className="field-group">
                <Label htmlFor="edit-task-project">Project{availableProjects.length > 0 && <span className="required-mark"> *</span>}</Label>
                <select
                  id="edit-task-project"
                  className="app-select"
                  value={selectedProjectId}
                  disabled={!selectedTeamId || availableProjects.length === 0}
                  onChange={(event) => setValue('project', event.target.value, { shouldValidate: true, shouldDirty: true })}
                >
                  <option value="">{availableProjects.length > 1 ? 'Choose a project' : availableProjects.length === 1 ? 'Auto-selected for team' : 'No project available'}</option>
                  {availableProjects.map((project) => <option value={getRecordId(project)} key={getRecordId(project)}>{project.name}</option>)}
                </select>
                <input type="hidden" {...register('project')} />
              </div>
            </div>
            {relatedOptionsError && <p className="api-feedback" role="alert">{relatedOptionsError}</p>}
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
                  <option value="">Select status</option><option>Pending</option><option>In Progress</option><option>Completed</option>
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
  const { register, handleSubmit, formState: { errors, isSubmitting }, setValue, control } = useForm({
    resolver: zodResolver(taskSchema),
    defaultValues: {
      title: '', description: '', assignee: '', assignedTo: '', team: '', project: '',
      priority: '', dueDate: '', status: '',
    },
  })
  const [submitError, setSubmitError] = useState('')
  const [assignmentOptions, setAssignmentOptions] = useState({ users: [], teams: [], projects: [] })
  const [assignmentOptionsLoaded, setAssignmentOptionsLoaded] = useState(false)
  const [assignmentError, setAssignmentError] = useState('')
  const [relatedOptionsError, setRelatedOptionsError] = useState('')
  const [employeesLoading, setEmployeesLoading] = useState(true)
  const [attachment, setAttachment] = useState(null)
  const [aiPrompt, setAiPrompt] = useState('')
  const [aiState, setAiState] = useState({ loading: false, error: '', success: false })
  const selectedEmployeeId = useWatch({ control, name: 'assignedTo' }) || ''
  const selectedTeamId = useWatch({ control, name: 'team' }) || ''
  const selectedProjectId = useWatch({ control, name: 'project' }) || ''
  const employeeTeams = getEmployeeTeams(assignmentOptions.teams, selectedEmployeeId)
  const availableProjects = getTeamProjects(assignmentOptions.projects, selectedTeamId)

  useEffect(() => {
    let active = true
    api.get('/users', { params: { role: 'Employee', limit: 100, active: true } })
      .then(({ data }) => {
        if (!active) return
        setAssignmentOptions((current) => ({ ...current, users: data.users }))
        setEmployeesLoading(false)
      })
      .catch((error) => {
        if (active) {
          setAssignmentError(error.response?.data?.error || 'Employee accounts could not be loaded.')
          setEmployeesLoading(false)
        }
      })
    Promise.all([api.get('/teams'), api.get('/projects')])
      .then(([teamsResponse, projectsResponse]) => {
        if (active) {
          setAssignmentOptions((current) => ({
            ...current,
            teams: teamsResponse.data,
            projects: projectsResponse.data,
          }))
          setAssignmentOptionsLoaded(true)
        }
      })
      .catch((error) => {
        if (active) setRelatedOptionsError(error.response?.data?.error || 'Team and project options could not be loaded.')
      })
    return () => { active = false }
  }, [])

  const selectEmployee = (employeeId) => {
    const employee = assignmentOptions.users.find((user) => user.id === employeeId)
    const teamsForEmployee = getEmployeeTeams(assignmentOptions.teams, employeeId)
    const teamId = teamsForEmployee.length === 1 ? getRecordId(teamsForEmployee[0]) : ''
    const projectsForTeam = getTeamProjects(assignmentOptions.projects, teamId)
    setValue('assignedTo', employeeId, { shouldValidate: true, shouldDirty: true })
    setValue('assignee', employee?.name || '', { shouldValidate: true, shouldDirty: true })
    setValue('team', teamId, { shouldValidate: true, shouldDirty: true })
    setValue('project', projectsForTeam.length === 1 ? getRecordId(projectsForTeam[0]) : '', { shouldValidate: true, shouldDirty: true })
  }

  const selectTeam = (teamId) => {
    const projectsForTeam = getTeamProjects(assignmentOptions.projects, teamId)
    setValue('team', teamId, { shouldValidate: true, shouldDirty: true })
    setValue('project', projectsForTeam.length === 1 ? getRecordId(projectsForTeam[0]) : '', { shouldValidate: true, shouldDirty: true })
  }

  useEffect(() => {
    if (!assignmentOptionsLoaded || !selectedEmployeeId) return
    const teamsForEmployee = getEmployeeTeams(assignmentOptions.teams, selectedEmployeeId)
    let resolvedTeamId = selectedTeamId
    if (!teamsForEmployee.some((team) => getRecordId(team) === selectedTeamId)) {
      resolvedTeamId = teamsForEmployee.length === 1 ? getRecordId(teamsForEmployee[0]) : ''
      setValue('team', resolvedTeamId, { shouldValidate: true })
    }

    const projectsForTeam = getTeamProjects(assignmentOptions.projects, resolvedTeamId)
    if (!projectsForTeam.some((project) => getRecordId(project) === selectedProjectId)) {
      setValue('project', projectsForTeam.length === 1 ? getRecordId(projectsForTeam[0]) : '', { shouldValidate: true })
    }
  }, [assignmentOptions, assignmentOptionsLoaded, selectedEmployeeId, selectedTeamId, selectedProjectId, setValue])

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
    if (!assignmentOptionsLoaded) {
      setSubmitError(relatedOptionsError || 'Team and project options are still loading. Please try again.')
      return
    }
    if (!values.assignedTo) {
      setSubmitError('Select an employee to assign this task.')
      return
    }
    if (employeeTeams.length > 0 && !values.team) {
      setSubmitError("Choose which of the employee's teams this task belongs to.")
      return
    }
    if (getTeamProjects(assignmentOptions.projects, values.team).length > 0 && !values.project) {
      setSubmitError('Choose a project for the selected team.')
      return
    }
    try {
      const { assignedTo, team, project, ...taskValues } = values
      await createTask({
        ...taskValues,
        ...(assignedTo ? { assignedTo } : {}),
        ...(team ? { team } : {}),
        ...(project ? { project } : {}),
        ...(attachment ? { attachment } : {}),
      })
      navigate('/dashboard')
    } catch (error) {
      setSubmitError(error.response?.data?.error || 'The task could not be created. Check your connection and try again.')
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
                <input type="hidden" {...register('assignee')} />
                <Label htmlFor="task-assigned-user">Assigned to employee <span className="required-mark">*</span></Label>
                <select
                  id="task-assigned-user"
                  className="app-select"
                  aria-invalid={Boolean(errors.assignedTo || errors.assignee)}
                  value={selectedEmployeeId}
                  onChange={(event) => selectEmployee(event.target.value)}
                >
                  <option value="">{employeesLoading ? 'Loading employees…' : assignmentOptions.users.length ? 'Select an employee' : 'No active employees found'}</option>
                  {assignmentOptions.users.map((user) => <option value={user.id} key={user.id}>{user.name} ({user.username})</option>)}
                </select>
                <input type="hidden" {...register('assignedTo')} />
                <FormError>{assignmentError || errors.assignedTo?.message || errors.assignee?.message}</FormError>
              </div>
              <div className="task-fields-row">
                <div className="field-group">
                  <Label htmlFor="task-team">Team{employeeTeams.length > 0 && <span className="required-mark"> *</span>}</Label>
                  <select
                    id="task-team"
                    className="app-select"
                    value={selectedTeamId}
                    disabled={!selectedEmployeeId || employeeTeams.length === 0}
                    onChange={(event) => selectTeam(event.target.value)}
                  >
                    <option value="">{employeeTeams.length > 1 ? 'Choose a team' : employeeTeams.length === 1 ? 'Auto-selected from membership' : 'No team available'}</option>
                    {employeeTeams.map((team) => <option value={getRecordId(team)} key={getRecordId(team)}>{team.name}</option>)}
                  </select>
                  <input type="hidden" {...register('team')} />
                </div>
                <div className="field-group">
                  <Label htmlFor="task-project">Project{availableProjects.length > 0 && <span className="required-mark"> *</span>}</Label>
                  <select
                    id="task-project"
                    className="app-select"
                    value={selectedProjectId}
                    disabled={!selectedTeamId || availableProjects.length === 0}
                    onChange={(event) => setValue('project', event.target.value, { shouldValidate: true, shouldDirty: true })}
                  >
                    <option value="">{availableProjects.length > 1 ? 'Choose a project' : availableProjects.length === 1 ? 'Auto-selected for team' : 'No project available'}</option>
                    {availableProjects.map((project) => <option value={getRecordId(project)} key={getRecordId(project)}>{project.name}</option>)}
                  </select>
                  <input type="hidden" {...register('project')} />
                </div>
              </div>
              {relatedOptionsError && <p className="api-feedback" role="alert">{relatedOptionsError}</p>}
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
                    <option value="">Select status</option><option>Pending</option><option>In Progress</option><option>Completed</option>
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
          <Link className="cancel-task-link" to="/admin">Cancel and return to overview</Link>
        </aside>
      </div>
    </WorkspaceLayout>
  )
}

function NotFoundPage() {
  return <main className="not-found"><Brand /><p className="eyebrow">NOT QUITE THE RIGHT PLACE</p><h1>This page took a wrong turn.</h1><Link className="text-link" to="/">Back to the home page <ArrowRight size={16} /></Link></main>
}

function RequireAuth({ children, roles }) {
  const { user, loading } = useAuth()
  if (loading) return <main className="not-found"><p role="status">Checking your sign-in…</p></main>
  if (!user) return <Navigate to="/login" replace />
  if (roles && !roles.includes(user.role)) return <Navigate to={user.role === 'Admin' ? '/admin' : '/employee'} replace />
  return children
}

function DashboardRedirect() {
  const { user } = useAuth()
  return <Navigate to={user?.role === 'Admin' ? '/admin' : '/employee'} replace />
}

function AdminDashboardPage() {
  return <DashboardPage role="Admin" />
}

function EmployeeDashboardPage() {
  return <DashboardPage role="Employee" />
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/dashboard" element={<RequireAuth><DashboardRedirect /></RequireAuth>} />
          <Route path="/admin" element={<RequireAuth roles={['Admin']}><AdminDashboardPage /></RequireAuth>} />
          <Route path="/admin/users" element={<RequireAuth roles={['Admin']}><AdminUsersPage /></RequireAuth>} />
          <Route path="/admin/teams" element={<RequireAuth roles={['Admin']}><WorkspaceLayout title="Manage teams" description="Create teams and choose their active employee members."><AdminTeamsPage /></WorkspaceLayout></RequireAuth>} />
          <Route path="/admin/projects" element={<RequireAuth roles={['Admin']}><WorkspaceLayout title="Manage projects" description="Create projects and assign them to active teams."><AdminProjectsPage /></WorkspaceLayout></RequireAuth>} />
          <Route path="/employee" element={<RequireAuth roles={['Employee']}><EmployeeDashboardPage /></RequireAuth>} />
          <Route path="/employee/team-projects" element={<RequireAuth roles={['Employee']}><WorkspaceLayout title="My team & projects" description="See your teammates and the projects linked to your teams."><EmployeeTeamProjectsPage /></WorkspaceLayout></RequireAuth>} />
          <Route path="/tasks" element={<RequireAuth><TaskListPage /></RequireAuth>} />
          <Route path="/tasks/new" element={<RequireAuth roles={['Admin']}><TaskPage /></RequireAuth>} />
          <Route path="/tasks/:taskId" element={<RequireAuth><TaskDetailsPage /></RequireAuth>} />
          <Route path="/tasks/:taskId/edit" element={<RequireAuth roles={['Admin']}><EditTaskPage /></RequireAuth>} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
