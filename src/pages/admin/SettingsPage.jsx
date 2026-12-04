import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import AdminPanelHeading from './AdminPanelHeading.jsx'
import { adminRequest } from './api.js'

export default function SettingsPage() {
  const { refreshKey } = useOutletContext()
  const [summary, setSummary] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    adminRequest('/admin/summary')
      .then((payload) => {
        if (active) {
          setSummary(payload)
          setError('')
        }
      })
      .catch((requestError) => {
        console.error('Unable to load admin settings summary', requestError)
        if (active) setError(requestError.message)
      })
    return () => { active = false }
  }, [refreshKey])

  return (
    <>
      {error && <p className="admin-alert admin-alert-error" role="alert">{error}</p>}
      <section className="admin-panel admin-settings-panel">
        <AdminPanelHeading icon="⚙">Settings</AdminPanelHeading>
        <div className="admin-settings-row"><strong>Admin accounts</strong><span>{summary?.adminEmailCount ?? 0} allowlisted email(s), plus provisioned phone accounts</span></div>
        <div className="admin-settings-row"><strong>Configure email access</strong><span>Set <code>ADMIN_EMAILS</code> in <code>server/wrangler.jsonc</code>.</span></div>
        <div className="admin-settings-row"><strong>Create phone access</strong><span>Use <code>npm run admin:create</code> in the server directory to provision an administrator.</span></div>
        <div className="admin-settings-row"><strong>Order storage</strong><span>Cloudflare D1 plus a local browser copy.</span></div>
        <div className="admin-settings-row"><strong>Fabric storage</strong><span>Cloudflare R2.</span></div>
        <div className="admin-settings-row"><strong>Message storage</strong><span>Customer conversations are stored in Cloudflare D1.</span></div>
      </section>
    </>
  )
}
