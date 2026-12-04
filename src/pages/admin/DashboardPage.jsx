import { useEffect, useState } from 'react'
import { useNavigate, useOutletContext } from 'react-router-dom'
import AdminPanelHeading from './AdminPanelHeading.jsx'
import { adminRequest, formatDate, formatPrice } from './api.js'

export default function DashboardPage() {
  const navigate = useNavigate()
  const { refreshKey } = useOutletContext()
  const [summary, setSummary] = useState(null)
  const [orders, setOrders] = useState([])
  const [fabrics, setFabrics] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    async function loadDashboard() {
      try {
        const [nextSummary, nextOrders, nextFabrics] = await Promise.all([
          adminRequest('/admin/summary'),
          adminRequest('/admin/orders'),
          adminRequest('/admin/fabrics'),
        ])
        if (!active) return
        setSummary(nextSummary)
        setOrders(nextOrders.orders || [])
        setFabrics(nextFabrics.fabrics || [])
        setError('')
      } catch (requestError) {
        console.error('Unable to load admin dashboard', requestError)
        if (active) setError(requestError.message)
      } finally {
        if (active) setLoading(false)
      }
    }

    loadDashboard()
    return () => { active = false }
  }, [refreshKey])

  if (loading) return <div className="admin-loading" role="status">Loading store overview…</div>

  return (
    <>
      {error && <p className="admin-alert admin-alert-error" role="alert">{error}</p>}
      <section className="admin-stat-grid" aria-label="Store overview">
        <article className="admin-stat-card stat-orders">
          <span className="admin-stat-icon" aria-hidden="true">▣</span>
          <div><strong>{summary?.totalOrders ?? 0}</strong><span>Total Orders</span><small>{summary?.pendingOrders ?? 0} pending</small></div>
          <span className="admin-stat-spark spark-green" aria-hidden="true" />
        </article>
        <article className="admin-stat-card stat-fabrics">
          <span className="admin-stat-icon" aria-hidden="true">▧</span>
          <div><strong>{summary?.totalFabrics ?? 0}{summary?.fabricsTruncated ? '+' : ''}</strong><span>Total Fabrics</span><small>Images in R2</small></div>
          <span className="admin-stat-spark spark-gold" aria-hidden="true" />
        </article>
        <article className="admin-stat-card stat-users">
          <span className="admin-stat-icon" aria-hidden="true">♙</span>
          <div><strong>{summary?.totalUsers ?? 0}</strong><span>Registered Users</span><small>Customer accounts</small></div>
          <span className="admin-stat-spark spark-green" aria-hidden="true" />
        </article>
        <article className="admin-stat-card stat-sales">
          <span className="admin-stat-icon" aria-hidden="true">₦</span>
          <div><strong>{formatPrice(summary?.completedOrderValue)}</strong><span>Delivered Order Value</span><small>Not payment-verified</small></div>
          <span className="admin-stat-spark spark-gold" aria-hidden="true" />
        </article>
      </section>

      <div className="admin-dashboard-grid">
        <div className="admin-primary-column">
          <section className="admin-panel">
            <AdminPanelHeading
              icon="▣"
              action={<button type="button" className="admin-heading-link" onClick={() => navigate('/admin/orders')}>View All Orders →</button>}
            >
              Recent Orders
            </AdminPanelHeading>
            {orders.length ? (
              <div className="admin-table-scroll">
                <table className="admin-table">
                  <thead><tr><th>Order ID</th><th>Customer</th><th>Amount</th><th>Date</th><th>Status</th></tr></thead>
                  <tbody>
                    {orders.slice(0, 5).map((order) => (
                      <tr key={order.id}>
                        <td className="admin-order-reference">{order.reference}</td>
                        <td><strong>{order.customerName}</strong></td>
                        <td><strong>{formatPrice(order.total)}</strong></td>
                        <td>{formatDate(order.createdAt)}</td>
                        <td><span className={`admin-status status-${order.status}`}>{order.status}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="admin-empty-state"><strong>No server orders yet</strong><p>Orders placed from checkout will appear here.</p></div>
            )}
          </section>

          <section className="admin-panel">
            <AdminPanelHeading
              icon="▦"
              action={<button type="button" className="admin-heading-link" onClick={() => navigate('/admin/fabrics')}>Manage Fabrics →</button>}
            >
              Featured Catalog
            </AdminPanelHeading>
            {fabrics.length ? (
              <div className="admin-fabric-grid">
                {fabrics.slice(0, 4).map((fabric) => (
                  <article className="admin-fabric-card" key={fabric.objectKey}>
                    <div className="admin-fabric-image-wrap"><img src={fabric.image} alt={`${fabric.name} fabric`} /></div>
                    <div className="admin-fabric-copy">
                      <strong>{fabric.name}</strong>
                      <span>{fabric.category} · {fabric.sku}</span>
                      <b>{formatPrice(fabric.price)} /yd</b>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="admin-empty-state"><strong>No fabrics listed</strong><p>Add fabrics to show them in your catalog.</p></div>
            )}
          </section>
        </div>

        <aside className="admin-secondary-column">
          <section className="admin-panel admin-quick-actions">
            <AdminPanelHeading icon="✣">Quick Actions</AdminPanelHeading>
            <div className="admin-quick-grid">
              <button type="button" onClick={() => navigate('/admin/orders')}><span>▣</span>View Orders</button>
              <button type="button" onClick={() => navigate('/admin/fabrics')}><span>▦</span>Manage Fabrics</button>
              <button type="button" onClick={() => navigate('/admin/users')}><span>♙</span>View Users</button>
              <button type="button" onClick={() => navigate('/admin/sales')}><span>▥</span>View Reports</button>
            </div>
          </section>
          <section className="admin-panel admin-quick-actions">
            <AdminPanelHeading icon="▥">Order Summary</AdminPanelHeading>
            <div className="admin-sales-statuses">
              <div><span className="admin-status status-pending">Pending</span><strong>{summary?.pendingOrders ?? 0}</strong></div>
              <div><span className="admin-status status-confirmed">Confirmed</span><strong>{summary?.confirmedOrders ?? 0}</strong></div>
              <div><span className="admin-status status-delivered">Delivered</span><strong>{summary?.deliveredOrders ?? 0}</strong></div>
              <div><span className="admin-status status-cancelled">Cancelled</span><strong>{summary?.cancelledOrders ?? 0}</strong></div>
            </div>
          </section>
        </aside>
      </div>
    </>
  )
}
