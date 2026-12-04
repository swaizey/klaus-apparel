import { useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import AdminPanelHeading from './AdminPanelHeading.jsx'
import { adminRequest, formatDate, formatPrice, orderStatuses, postWithCsrf } from './api.js'

const ORDERS_PER_PAGE = 8

function OrderPagination({ page, pageCount, total, onPageChange }) {
  const firstPage = Math.min(Math.max(1, page - 1), Math.max(1, pageCount - 2))
  const pageNumbers = Array.from({ length: Math.min(3, pageCount) }, (_, index) => firstPage + index)
  const firstOrder = total ? (page - 1) * ORDERS_PER_PAGE + 1 : 0
  const lastOrder = Math.min(page * ORDERS_PER_PAGE, total)

  return (
    <footer className="admin-orders-pagination">
      <span>Showing {firstOrder}–{lastOrder} of {total} orders</span>
      <nav aria-label="Order pages">
        <button type="button" aria-label="Previous order page" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>‹</button>
        {pageNumbers.map((pageNumber) => (
          <button
            type="button"
            className={page === pageNumber ? 'active' : ''}
            aria-label={`Order page ${pageNumber}`}
            aria-current={page === pageNumber ? 'page' : undefined}
            key={pageNumber}
            onClick={() => onPageChange(pageNumber)}
          >
            {pageNumber}
          </button>
        ))}
        <button type="button" aria-label="Next order page" disabled={page >= pageCount} onClick={() => onPageChange(page + 1)}>›</button>
      </nav>
    </footer>
  )
}

function OrderDetails({ order, draftStatus, saving, onStatusChange, onSaveStatus, onCopy }) {
  return (
    <section className="admin-panel admin-order-details">
      <AdminPanelHeading icon="▤">Order Details</AdminPanelHeading>
      {!order ? (
        <div className="admin-empty-state"><strong>Select an order to view details</strong><p>Order information and status controls will appear here.</p></div>
      ) : (
        <div className="admin-order-detail-content">
          <div className="admin-order-id-card">
            <div><span>Order ID</span><strong>{order.reference}</strong></div>
            <button type="button" onClick={() => onCopy(order.reference)}>Copy</button>
          </div>
          <div className="admin-order-customer">
            <span aria-hidden="true">{(order.customerName || 'G').slice(0, 2).toUpperCase()}</span>
            <div>
              <strong>{order.customerName}</strong>
              {order.customerEmail ? <a href={`mailto:${order.customerEmail}`}>{order.customerEmail}</a> : <small>No email provided</small>}
            </div>
          </div>
          <div className="admin-order-date-card">
            <span aria-hidden="true">▦</span>
            <div><small>Order Date</small><strong>{formatDate(order.createdAt)}</strong></div>
          </div>
          <h3>Items Ordered</h3>
          <ul className="admin-order-items">
            {order.items.map((item, index) => (
              <li key={`${item.sku}-${index}`}>
                <span className="admin-order-item-mark" aria-hidden="true">▧</span>
                <span className="admin-order-item-copy">
                  <strong>{item.name}</strong>
                  <small>{item.quantity} {item.quantity === 1 ? 'item' : 'items'} · {formatPrice(item.price)} each</small>
                </span>
                <b>{formatPrice(item.price * item.quantity)}</b>
              </li>
            ))}
          </ul>
          <div className="admin-order-total"><strong>Total Amount</strong><strong>{formatPrice(order.total)}</strong></div>
          <label className="admin-order-status-field">
            <span>Update Status</span>
            <select value={draftStatus} onChange={(event) => onStatusChange(order.id, event.target.value)}>
              {orderStatuses.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
            </select>
          </label>
          <button
            type="button"
            className="admin-order-save-button"
            disabled={draftStatus === order.status || saving}
            onClick={() => onSaveStatus(order)}
          >
            {saving ? 'Updating…' : '✓  Update Order'}
          </button>
          {order.customerEmail && <a className="admin-order-contact-button" href={`mailto:${order.customerEmail}`}>Contact Customer</a>}
        </div>
      )}
    </section>
  )
}

export default function OrdersPage() {
  const { refreshKey } = useOutletContext()
  const [orders, setOrders] = useState([])
  const [summary, setSummary] = useState(null)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [page, setPage] = useState(1)
  const [selectedId, setSelectedId] = useState('')
  const [draftStatuses, setDraftStatuses] = useState({})
  const [savingId, setSavingId] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let active = true
    async function loadOrders() {
      try {
        const [orderPayload, summaryPayload] = await Promise.all([
          adminRequest('/admin/orders'),
          adminRequest('/admin/summary'),
        ])
        if (!active) return
        setOrders(orderPayload.orders || [])
        setSummary(summaryPayload)
        setError('')
      } catch (requestError) {
        console.error('Unable to load admin orders', requestError)
        if (active) setError(requestError.message)
      } finally {
        if (active) setLoading(false)
      }
    }

    loadOrders()
    return () => { active = false }
  }, [refreshKey, reload])

  const filteredOrders = useMemo(() => {
    const searchTerm = search.trim().toLowerCase()
    return orders.filter((order) => {
      if (statusFilter !== 'all' && order.status !== statusFilter) return false
      if (!searchTerm) return true
      return [
        order.reference,
        order.customerName,
        order.customerEmail || '',
        ...order.items.flatMap((item) => [item.name, item.sku]),
      ].join(' ').toLowerCase().includes(searchTerm)
    })
  }, [orders, search, statusFilter])
  const pageCount = Math.max(1, Math.ceil(filteredOrders.length / ORDERS_PER_PAGE))
  const currentPage = Math.min(page, pageCount)
  const firstIndex = (currentPage - 1) * ORDERS_PER_PAGE
  const pageOrders = filteredOrders.slice(firstIndex, firstIndex + ORDERS_PER_PAGE)
  const selectedOrder = pageOrders.find((order) => order.id === selectedId) || pageOrders[0] || null

  async function updateOrder(order) {
    const status = draftStatuses[order.id] || order.status
    if (status === order.status) return
    setSavingId(order.id)
    setError('')
    setNotice('')
    try {
      await postWithCsrf(`/admin/orders/${encodeURIComponent(order.id)}`, 'PATCH', { status })
      const label = orderStatuses.find(([value]) => value === status)?.[1] || status
      setNotice(`Order ${order.reference} updated to ${label}.`)
      setDraftStatuses((current) => ({ ...current, [order.id]: status }))
      setReload((current) => current + 1)
    } catch (requestError) {
      console.error('Unable to update order status', requestError)
      setError(requestError.message)
    } finally {
      setSavingId('')
    }
  }

  async function copyReference(reference) {
    try {
      await navigator.clipboard.writeText(reference)
      setError('')
      setNotice(`Order ${reference} copied.`)
    } catch (copyError) {
      console.error('Unable to copy order reference', copyError)
      setError('Unable to copy the order reference. Please copy it manually.')
    }
  }

  const countByStatus = (status) => orders.filter((order) => order.status === status).length

  return (
    <>
      {error && <p className="admin-alert admin-alert-error" role="alert">{error}</p>}
      {notice && <p className="admin-alert admin-alert-success" role="status">{notice}</p>}
      <section className="admin-stat-grid admin-order-stat-grid" aria-label="Order summary">
        <article className="admin-stat-card stat-orders"><span className="admin-stat-icon" aria-hidden="true">▣</span><div><strong>{summary?.totalOrders ?? orders.length}</strong><span>Total Orders</span><small>All customer orders</small></div><span className="admin-stat-spark spark-green" aria-hidden="true" /></article>
        <article className="admin-stat-card stat-pending"><span className="admin-stat-icon" aria-hidden="true">◷</span><div><strong>{summary?.pendingOrders ?? countByStatus('pending')}</strong><span>Pending Orders</span><small>Awaiting confirmation</small></div><span className="admin-stat-spark spark-gold" aria-hidden="true" /></article>
        <article className="admin-stat-card stat-delivered"><span className="admin-stat-icon" aria-hidden="true">✓</span><div><strong>{summary?.deliveredOrders ?? countByStatus('delivered')}</strong><span>Delivered</span><small>Successfully completed</small></div><span className="admin-stat-spark spark-green" aria-hidden="true" /></article>
        <article className="admin-stat-card stat-cancelled"><span className="admin-stat-icon" aria-hidden="true">⊗</span><div><strong>{summary?.cancelledOrders ?? countByStatus('cancelled')}</strong><span>Cancelled</span><small>Cancelled orders</small></div><span className="admin-stat-spark spark-gold" aria-hidden="true" /></article>
      </section>

      <div className="admin-orders-layout">
        <section className="admin-panel admin-orders-list-panel">
          <AdminPanelHeading
            icon="▣"
            action={(
              <div className="admin-orders-controls">
                <label className="admin-order-search">
                  <span aria-hidden="true">⌕</span>
                  <input
                    type="search"
                    aria-label="Search orders"
                    placeholder="Search by order ID, customer..."
                    value={search}
                    onChange={(event) => { setSearch(event.target.value); setPage(1); setSelectedId('') }}
                  />
                </label>
                <label className="admin-order-filter">
                  <span aria-hidden="true">⌄</span>
                  <select
                    aria-label="Filter orders by status"
                    value={statusFilter}
                    onChange={(event) => { setStatusFilter(event.target.value); setPage(1); setSelectedId('') }}
                  >
                    <option value="all">All Statuses</option>
                    {orderStatuses.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
                  </select>
                </label>
              </div>
            )}
          >
            All Orders ({summary?.totalOrders ?? orders.length})
          </AdminPanelHeading>
          {loading && !orders.length ? (
            <div className="admin-loading" role="status">Loading orders…</div>
          ) : pageOrders.length ? (
            <div className="admin-table-scroll">
              <table className="admin-table admin-orders-table">
                <thead><tr><th>#</th><th>Order ID</th><th>Customer</th><th>Items</th><th>Total</th><th>Date</th><th>Status</th><th>Action</th></tr></thead>
                <tbody>
                  {pageOrders.map((order, index) => {
                    const itemCount = order.items.reduce((count, item) => count + item.quantity, 0)
                    return (
                      <tr className={selectedOrder?.id === order.id ? 'is-selected' : ''} key={order.id}>
                        <td>{firstIndex + index + 1}</td>
                        <td className="admin-order-reference">{order.reference}</td>
                        <td><strong>{order.customerName}</strong>{order.customerEmail && <small>{order.customerEmail}</small>}</td>
                        <td>{itemCount} {itemCount === 1 ? 'item' : 'items'}</td>
                        <td><strong>{formatPrice(order.total)}</strong></td>
                        <td>{formatDate(order.createdAt)}</td>
                        <td><span className={`admin-status status-${order.status}`}>{order.status}</span></td>
                        <td><button type="button" className="admin-order-view-button" aria-label={`View order ${order.reference}`} onClick={() => setSelectedId(order.id)}>View <span aria-hidden="true">⌄</span></button></td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="admin-empty-state"><strong>No matching orders</strong><p>Try changing the search text or status filter.</p></div>
          )}
          <OrderPagination page={currentPage} pageCount={pageCount} total={filteredOrders.length} onPageChange={setPage} />
        </section>

        <OrderDetails
          order={selectedOrder}
          draftStatus={selectedOrder ? draftStatuses[selectedOrder.id] || selectedOrder.status : ''}
          saving={selectedOrder ? savingId === selectedOrder.id : false}
          onStatusChange={(id, value) => setDraftStatuses((current) => ({ ...current, [id]: value }))}
          onSaveStatus={updateOrder}
          onCopy={copyReference}
        />
      </div>
    </>
  )
}
