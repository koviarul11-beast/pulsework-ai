import { useEffect, useState } from 'react'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/authContext'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

const makeEmptyDraft = (manager = '') => ({
  name: '',
  description: '',
  startDate: '',
  endDate: '',
  status: 'Planning',
  manager,
  teams: [],
})
const getId = (record) => record?.id || record?._id

export default function AdminProjectsPage() {
  const { user } = useAuth()
  const [projects, setProjects] = useState([])
  const [teams, setTeams] = useState([])
  const [admins, setAdmins] = useState([])
  const [draft, setDraft] = useState(() => makeEmptyDraft(user?.id))
  const [editingId, setEditingId] = useState('')
  const [state, setState] = useState({ loading: true, saving: false, error: '', success: '' })

  useEffect(() => {
    let active = true
    Promise.all([
      api.get('/projects'),
      api.get('/teams'),
      api.get('/users', { params: { role: 'Admin', active: true, limit: 100 } }),
    ])
      .then(([projectsResponse, teamsResponse, usersResponse]) => {
        if (!active) return
        setProjects(projectsResponse.data)
        setTeams(teamsResponse.data)
        setAdmins(usersResponse.data.users)
        setState((current) => ({ ...current, loading: false, error: '' }))
      })
      .catch((error) => {
        if (active) {
          setState((current) => ({
            ...current,
            loading: false,
            error: error.response?.data?.error || 'Project data could not be loaded.',
          }))
        }
      })
    return () => { active = false }
  }, [])

  useEffect(() => {
    let active = true
    const refreshProgress = () => {
      api.get('/projects')
        .then(({ data }) => {
          if (active) setProjects(data)
        })
        .catch((error) => {
          if (active) {
            setState((current) => ({
              ...current,
              error: error.response?.data?.error || 'Project progress could not be refreshed.',
            }))
          }
        })
    }
    window.addEventListener('focus', refreshProgress)
    return () => {
      active = false
      window.removeEventListener('focus', refreshProgress)
    }
  }, [])

  const refreshProjects = async () => {
    const { data } = await api.get('/projects')
    setProjects(data)
  }

  const toggleTeam = (teamId) => {
    setDraft((current) => ({
      ...current,
      teams: current.teams.includes(teamId)
        ? current.teams.filter((id) => id !== teamId)
        : [...current.teams, teamId],
    }))
  }

  const resetForm = () => {
    setDraft(makeEmptyDraft(user?.id))
    setEditingId('')
  }

  const editProject = (project) => {
    setDraft({
      name: project.name,
      description: project.description || '',
      startDate: project.startDate,
      endDate: project.endDate,
      status: project.status,
      manager: getId(project.manager) || user?.id || '',
      teams: (project.teams || []).map(getId),
    })
    setEditingId(getId(project))
    setState((current) => ({ ...current, error: '', success: '' }))
  }

  const saveProject = async (event) => {
    event.preventDefault()
    setState((current) => ({ ...current, saving: true, error: '', success: '' }))
    try {
      const payload = {
        ...draft,
        name: draft.name.trim(),
        description: draft.description.trim(),
        manager: draft.manager || user?.id,
      }
      if (editingId) {
        await api.put(`/projects/${editingId}`, payload)
      } else {
        await api.post('/projects', payload)
      }
      await refreshProjects()
      setState({ loading: false, saving: false, error: '', success: editingId ? 'Project updated.' : 'Project created.' })
      resetForm()
    } catch (error) {
      setState((current) => ({
        ...current,
        saving: false,
        error: error.response?.data?.error || 'The project could not be saved.',
      }))
    }
  }

  const deleteProject = async (project) => {
    if (!window.confirm(`Delete the ${project.name} project?`)) return
    setState((current) => ({ ...current, error: '', success: '' }))
    try {
      await api.delete(`/projects/${getId(project)}`)
      await refreshProjects()
      setState((current) => ({ ...current, success: 'Project deleted.' }))
      if (editingId === getId(project)) resetForm()
    } catch (error) {
      setState((current) => ({
        ...current,
        error: error.response?.data?.error || 'The project could not be deleted.',
      }))
    }
  }

  return (
    <div className="management-pages">
      <Card className="dashboard-card management-form-card">
        <CardContent>
          <div className="card-heading"><div><span className="card-kicker">ADMIN ONLY</span><h3>{editingId ? 'Edit project' : 'Create a project'}</h3></div></div>
          {state.error && <p className="api-feedback" role="alert">{state.error}</p>}
          {state.success && <p className="form-success" role="status">{state.success}</p>}
          <form className="task-form" onSubmit={saveProject}>
            <div className="field-group">
              <Label htmlFor="project-name">Project name</Label>
              <Input id="project-name" required minLength={2} maxLength={100} value={draft.name} onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))} />
            </div>
            <div className="field-group">
              <Label htmlFor="project-description">Description</Label>
              <textarea id="project-description" className="app-textarea" maxLength={2000} value={draft.description} onChange={(event) => setDraft((current) => ({ ...current, description: event.target.value }))} />
            </div>
            <div className="task-fields-row">
              <div className="field-group">
                <Label htmlFor="project-start">Start date</Label>
                <Input id="project-start" type="date" required value={draft.startDate} onChange={(event) => setDraft((current) => ({ ...current, startDate: event.target.value }))} />
              </div>
              <div className="field-group">
                <Label htmlFor="project-end">End date</Label>
                <Input id="project-end" type="date" required value={draft.endDate} onChange={(event) => setDraft((current) => ({ ...current, endDate: event.target.value }))} />
              </div>
            </div>
            <div className="task-fields-row">
              <div className="field-group">
                <Label htmlFor="project-status">Status</Label>
                <select id="project-status" className="app-select" value={draft.status} onChange={(event) => setDraft((current) => ({ ...current, status: event.target.value }))}>
                  <option>Planning</option><option>Active</option><option>On Hold</option><option>Completed</option>
                </select>
              </div>
              <div className="field-group">
                <Label htmlFor="project-manager">Admin manager</Label>
                <select id="project-manager" className="app-select" value={draft.manager} onChange={(event) => setDraft((current) => ({ ...current, manager: event.target.value }))}>
                  <option value="">Select an Admin</option>
                  {admins.map((admin) => <option value={getId(admin)} key={getId(admin)}>{admin.name} ({admin.username})</option>)}
                </select>
              </div>
            </div>
            <fieldset className="member-picker">
              <legend>Teams working on this project</legend>
              {teams.filter((team) => team.isActive !== false).length ? teams.filter((team) => team.isActive !== false).map((team) => {
                const teamId = getId(team)
                return (
                  <label className="member-option" key={teamId}>
                    <input type="checkbox" checked={draft.teams.includes(teamId)} onChange={() => toggleTeam(teamId)} />
                    <span>{team.name}</span>
                  </label>
                )
              }) : <p className="api-feedback">Create an active team before assigning one to a project.</p>}
            </fieldset>
            <div className="task-submit-row">
              {editingId ? <Button className="button-light" type="button" onClick={resetForm}>Cancel edit</Button> : <span>Employees see only project names linked to their teams.</span>}
              <Button className="button-dark" type="submit" disabled={state.saving}>{state.saving ? 'Saving…' : editingId ? 'Save project' : 'Create project'}</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card className="dashboard-card management-list-card">
        <CardContent>
          <div className="card-heading"><div><span className="card-kicker">WORKSPACE PROJECTS</span><h3>Projects</h3></div></div>
          {state.error && <p className="api-feedback" role="alert">{state.error}</p>}
          {state.loading ? <p className="api-feedback">Loading projects…</p> : projects.length ? (
            <div className="managed-task-list">
              {projects.map((project) => (
                <article className="managed-task-card" key={getId(project)}>
                  <CardContent>
                    <div className="managed-task-copy">
                      <strong className="managed-task-title">{project.name}</strong>
                      <span>{project.status} · {project.progress}% complete · {(project.teams || []).map((team) => team.name).join(', ') || 'No teams'}</span>
                    </div>
                    <Button className="button-light" type="button" onClick={() => editProject(project)}>Edit</Button>
                    <Button className="button-delete" type="button" onClick={() => deleteProject(project)}>Delete</Button>
                  </CardContent>
                </article>
              ))}
            </div>
          ) : <p className="api-feedback">No projects have been created.</p>}
        </CardContent>
      </Card>
    </div>
  )
}
