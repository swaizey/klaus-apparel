import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import AdminPanelHeading from './AdminPanelHeading.jsx'
import { adminRequest, formatPrice, orderStatuses } from './api.js'

export default function SalesPage() {
  const { refreshKey } = useOutletContext()
  const [summary, setSummary] = useState(null)
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    async function loadSales() {
      try {
        const [summaryPayload, orderPayload] = await Promise.all([
          adminRequest('/admin/summary'),
          adminRequest('/admin/orders'),
        ])
        if (!active) return
        setSummary(summaryPayload)
        setOrders(orderPayload.orders || [])
        setError('')
      } catch (requestError) {
        console.error('Unable to load sales overview', requestError)
        if (active) setError(requestError.message)
      } finally {
        if (active) setLoading(false)
      }
    }

    loadSales()
    return () => { active = false }
  }, [refreshKey])

  if (loading) return <div className="admin-loading" role="status">Loading sales overview…</div>

  return (
    <>
      {error && <p className="admin-alert admin-alert-error" role="alert">{error}</p>}
      <section className="admin-stat-grid" aria-label="Sales summary">
        <article className="admin-stat-card stat-sales"><span className="admin-stat-icon" aria-hidden="true">₦</span><div><strong>{formatPrice(summary?.completedOrderValue)}</strong><span>Delivered Order Value</span><small>Not payment-verified</small></div><span className="admin-stat-spark spark-gold" aria-hidden="true" /></article>
        <article className="admin-stat-card stat-orders"><span className="admin-stat-icon" aria-hidden="true">▣</span><div><strong>{summary?.totalOrders ?? orders.length}</strong><span>Total Orders</span><small>All customer orders</small></div><span className="admin-stat-spark spark-green" aria-hidden="true" /></article>
      </section>
      <section className="admin-panel admin-sales-panel">
        <AdminPanelHeading icon="▥">Sales Overview</AdminPanelHeading>
        <div className="admin-sales-summary">
          <strong>{formatPrice(summary?.completedOrderValue)}</strong>
          <span>Value of delivered orders</span>
        </div>
        <div className="admin-sales-statuses">
          {orderStatuses.map(([status, label]) => {
            const count = orders.filter((order) => order.status === status).length
            return <div key={status}><span className={`admin-status status-${status}`}>{label}</span><strong>{count}</strong></div>
          })}
        </div>
        <p className="admin-note">These are order values, not confirmed payments. Payment processing and visitor analytics are not connected.</p>
      </section>
    </>
  )
}
