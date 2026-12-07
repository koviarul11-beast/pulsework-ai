import { useEffect, useState } from 'react'
import { api } from '@/lib/api'
import { Card, CardContent } from '@/components/ui/card'

export default function EmployeeTeamProjectsPage() {
  const [teams, setTeams] = useState([])
  const [projects, setProjects] = useState([])
  const [state, setState] = useState({ loading: true, error: '' })

  useEffect(() => {
    let active = true
    Promise.all([api.get('/teams'), api.get('/projects')])
      .then(([teamsResponse, projectsResponse]) => {
        if (!active) return
        setTeams(teamsResponse.data)
        setProjects(projectsResponse.data)
        setState({ loading: false, error: '' })
      })
      .catch((error) => {
        if (active) {
          setState({
            loading: false,
            error: error.response?.data?.error || 'Your team and project details could not be loaded.',
          })
        }
      })
    return () => { active = false }
  }, [])

  return (
    <>
      {state.error && <p className="api-feedback" role="alert">{state.error}</p>}
      {state.loading ? <p className="api-feedback">Loading your team and projects…</p> : (
        <div className="team-project-grid">
          <Card className="dashboard-card">
            <CardContent>
              <div className="card-heading"><div><span className="card-kicker">YOUR TEAM</span><h3>Team members</h3></div></div>
              {teams.length ? teams.map((team) => (
                <section className="employee-team-card" key={team.id || team._id}>
                  <h4>{team.name}</h4>
                  <ul>
                    {team.members.map((member) => <li key={member.id || member._id}>{member.name}</li>)}
                  </ul>
                </section>
              )) : <p className="api-feedback">You are not currently assigned to a team.</p>}
            </CardContent>
          </Card>
          <Card className="dashboard-card">
            <CardContent>
              <div className="card-heading"><div><span className="card-kicker">YOUR TEAM PROJECTS</span><h3>Projects you work on</h3></div></div>
              {projects.length ? (
                <ul className="employee-project-list">
                  {projects.map((project) => <li key={project.id}>{project.name}</li>)}
                </ul>
              ) : <p className="api-feedback">No projects are linked to your teams.</p>}
            </CardContent>
          </Card>
        </div>
      )}
    </>
  )
}
