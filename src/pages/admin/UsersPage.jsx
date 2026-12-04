import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import AdminPanelHeading from './AdminPanelHeading.jsx'
import { adminRequest, formatDate } from './api.js'

export default function UsersPage() {
  const { refreshKey } = useOutletContext()
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    async function loadUsers() {
      try {
        const payload = await adminRequest('/admin/users')
        if (active) {
          setUsers(payload.users || [])
          setError('')
        }
      } catch (requestError) {
        console.error('Unable to load registered users', requestError)
        if (active) setError(requestError.message)
      } finally {
        if (active) setLoading(false)
      }
    }

    loadUsers()
    return () => { active = false }
  }, [refreshKey])

  return (
    <>
      {error && <p className="admin-alert admin-alert-error" role="alert">{error}</p>}
      <section className="admin-panel">
        <AdminPanelHeading icon="♙">Registered Users ({users.length})</AdminPanelHeading>
        {loading && !users.length ? (
          <div className="admin-loading" role="status">Loading users…</div>
        ) : users.length ? (
          <div className="admin-table-scroll">
            <table className="admin-table">
              <thead><tr><th>Name</th><th>Email</th><th>Joined</th></tr></thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.id}>
                    <td><strong>{user.name}</strong></td>
                    <td>{user.email}</td>
                    <td>{formatDate(user.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="admin-empty-state"><strong>No registered users yet</strong><p>Customer accounts will appear here after sign-in.</p></div>
        )}
      </section>
    </>
  )
}
