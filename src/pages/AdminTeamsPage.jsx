import { useEffect, useState } from 'react'
import { api } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

const emptyDraft = { name: '', description: '', members: [], isActive: true }
const getId = (record) => record?.id || record?._id

export default function AdminTeamsPage() {
  const [teams, setTeams] = useState([])
  const [employees, setEmployees] = useState([])
  const [draft, setDraft] = useState(emptyDraft)
  const [editingId, setEditingId] = useState('')
  const [state, setState] = useState({ loading: true, saving: false, error: '', success: '' })

  useEffect(() => {
    let active = true
    Promise.all([
      api.get('/teams'),
      api.get('/users', { params: { role: 'Employee', active: true, limit: 100 } }),
    ])
      .then(([teamsResponse, usersResponse]) => {
        if (!active) return
        setTeams(teamsResponse.data)
        setEmployees(usersResponse.data.users)
        setState((current) => ({ ...current, loading: false, error: '' }))
      })
      .catch((error) => {
        if (active) {
          setState((current) => ({
            ...current,
            loading: false,
            error: error.response?.data?.error || 'Team data could not be loaded.',
          }))
        }
      })
    return () => { active = false }
  }, [])

  const refreshTeams = async () => {
    const { data } = await api.get('/teams')
    setTeams(data)
  }

  const toggleMember = (employeeId) => {
    setDraft((current) => ({
      ...current,
      members: current.members.includes(employeeId)
        ? current.members.filter((id) => id !== employeeId)
        : [...current.members, employeeId],
    }))
  }

  const resetForm = () => {
    setDraft(emptyDraft)
    setEditingId('')
  }

  const editTeam = (team) => {
    const employeeIds = new Set(employees.map(getId))
    setDraft({
      name: team.name,
      description: team.description || '',
      members: (team.members || []).map(getId).filter((id) => employeeIds.has(id)),
      isActive: team.isActive !== false,
    })
    setEditingId(getId(team))
    setState((current) => ({ ...current, error: '', success: '' }))
  }

  const saveTeam = async (event) => {
    event.preventDefault()
    setState((current) => ({ ...current, saving: true, error: '', success: '' }))
    try {
      const payload = {
        name: draft.name.trim(),
        description: draft.description.trim(),
        members: draft.members,
        isActive: draft.isActive,
      }
      if (editingId) {
        await api.put(`/teams/${editingId}`, payload)
      } else {
        await api.post('/teams', payload)
      }
      await refreshTeams()
      setState({ loading: false, saving: false, error: '', success: editingId ? 'Team updated.' : 'Team created.' })
      resetForm()
    } catch (error) {
      setState((current) => ({
        ...current,
        saving: false,
        error: error.response?.data?.error || 'The team could not be saved.',
      }))
    }
  }

  const deleteTeam = async (team) => {
    if (!window.confirm(`Delete the ${team.name} team?`)) return
    setState((current) => ({ ...current, error: '', success: '' }))
    try {
      await api.delete(`/teams/${getId(team)}`)
      await refreshTeams()
      setState((current) => ({ ...current, success: 'Team deleted.' }))
      if (editingId === getId(team)) resetForm()
    } catch (error) {
      setState((current) => ({
        ...current,
        error: error.response?.data?.error || 'The team could not be deleted.',
      }))
    }
  }

  return (
    <div className="management-pages">
      <Card className="dashboard-card management-form-card">
        <CardContent>
          <div className="card-heading"><div><span className="card-kicker">ADMIN ONLY</span><h3>{editingId ? 'Edit team' : 'Create a team'}</h3></div></div>
          {state.error && <p className="api-feedback" role="alert">{state.error}</p>}
          {state.success && <p className="form-success" role="status">{state.success}</p>}
          <form className="task-form" onSubmit={saveTeam}>
            <div className="field-group">
              <Label htmlFor="team-name">Team name</Label>
              <Input id="team-name" required minLength={2} maxLength={100} value={draft.name} onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))} />
            </div>
            <div className="field-group">
              <Label htmlFor="team-description">Description</Label>
              <textarea id="team-description" className="app-textarea" maxLength={1000} value={draft.description} onChange={(event) => setDraft((current) => ({ ...current, description: event.target.value }))} />
            </div>
            <fieldset className="member-picker">
              <legend>Employees in this team</legend>
              {employees.length ? employees.map((employee) => {
                const employeeId = getId(employee)
                return (
                  <label className="member-option" key={employeeId}>
                    <input type="checkbox" checked={draft.members.includes(employeeId)} onChange={() => toggleMember(employeeId)} />
                    <span>{employee.name} <small>{employee.username}</small></span>
                  </label>
                )
              }) : <p className="api-feedback">No active employees are available.</p>}
            </fieldset>
            <label className="member-option">
              <input type="checkbox" checked={draft.isActive} onChange={(event) => setDraft((current) => ({ ...current, isActive: event.target.checked }))} />
              <span>Team is active</span>
            </label>
            <div className="task-submit-row">
              {editingId ? <Button className="button-light" type="button" onClick={resetForm}>Cancel edit</Button> : <span>Team leader is the Admin creating the team.</span>}
              <Button className="button-dark" type="submit" disabled={state.saving}>{state.saving ? 'Saving…' : editingId ? 'Save team' : 'Create team'}</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card className="dashboard-card management-list-card">
        <CardContent>
          <div className="card-heading"><div><span className="card-kicker">WORKSPACE TEAMS</span><h3>Teams</h3></div></div>
          {state.loading ? <p className="api-feedback">Loading teams…</p> : teams.length ? (
            <div className="managed-task-list">
              {teams.map((team) => (
                <article className="managed-task-card" key={getId(team)}>
                  <CardContent>
                    <div className="managed-task-copy">
                      <strong className="managed-task-title">{team.name}</strong>
                      <span>{team.members?.length || 0} members · {team.isActive === false ? 'Inactive' : 'Active'}</span>
                      {team.description && <span>{team.description}</span>}
                    </div>
                    <Button className="button-light" type="button" onClick={() => editTeam(team)}>Edit</Button>
                    <Button className="button-delete" type="button" onClick={() => deleteTeam(team)}>Delete</Button>
                  </CardContent>
                </article>
              ))}
            </div>
          ) : <p className="api-feedback">No teams have been created.</p>}
        </CardContent>
      </Card>
    </div>
  )
}
