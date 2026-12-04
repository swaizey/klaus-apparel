import { useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import AdminPanelHeading from './AdminPanelHeading.jsx'
import { adminRequest, fabricCategories, formatPrice, postWithCsrf } from './api.js'

const FABRICS_PER_PAGE = 8
const blankFabric = {
  name: '',
  price: '',
  category: 'Ankara',
  description: '',
  featured: false,
  available: true,
}

function FabricSwitch({ checked, label, disabled, onChange }) {
  return (
    <button
      type="button"
      className={`admin-switch${checked ? ' is-on' : ''}`}
      role="switch"
      aria-label={label}
      aria-checked={checked}
      disabled={disabled}
      onClick={onChange}
    >
      <span />
    </button>
  )
}

function FabricGrid({ fabrics, onEdit, onDelete, deletingKey, view, onToggleAvailable, updatingKey }) {
  if (!fabrics.length) {
    return (
      <div className="admin-empty-state">
        <span aria-hidden="true">▧</span>
        <strong>No fabrics found</strong>
        <p>Try a different search or upload a fabric image to build your catalog.</p>
      </div>
    )
  }

  return (
    <div className={`admin-fabric-grid${view === 'list' ? ' is-list' : ''}`}>
      {fabrics.map((fabric) => (
        <article className="admin-fabric-card" key={fabric.objectKey}>
          <div className="admin-fabric-image-wrap">
            <img src={fabric.image} alt={`${fabric.name} fabric`} />
            {fabric.featured && <span className="admin-fabric-featured">★ Featured</span>}
            <FabricSwitch
              checked={fabric.available !== false}
              label={`${fabric.available === false ? 'Make' : 'Mark'} ${fabric.name} ${fabric.available === false ? 'available' : 'unavailable'}`}
              disabled={updatingKey === fabric.objectKey}
              onChange={() => onToggleAvailable(fabric)}
            />
          </div>
          <div className="admin-fabric-copy">
            <strong>{fabric.name}</strong>
            <span>{fabric.category} · {fabric.sku}</span>
            <b>{formatPrice(fabric.price)} /yd</b>
            <small className={`admin-fabric-stock${fabric.available === false ? ' is-unavailable' : ''}`}>
              {fabric.available === false ? 'Out of stock' : 'In stock'}
            </small>
          </div>
          <div className="admin-fabric-actions">
            <button type="button" onClick={() => onEdit(fabric)}>Edit</button>
            <button type="button" className="delete" disabled={deletingKey === fabric.objectKey} onClick={() => onDelete(fabric)}>
              {deletingKey === fabric.objectKey ? 'Deleting…' : 'Delete'}
            </button>
          </div>
        </article>
      ))}
    </div>
  )
}

function FabricPagination({ page, pageCount, total, onPageChange }) {
  const firstPage = Math.min(Math.max(1, page - 1), Math.max(1, pageCount - 2))
  const pageNumbers = Array.from({ length: Math.min(3, pageCount) }, (_, index) => firstPage + index)
  const firstFabric = total ? (page - 1) * FABRICS_PER_PAGE + 1 : 0
  const lastFabric = Math.min(page * FABRICS_PER_PAGE, total)

  return (
    <footer className="admin-orders-pagination admin-fabrics-pagination">
      <span>Showing {firstFabric}–{lastFabric} of {total} fabrics</span>
      <nav aria-label="Fabric pages">
        <button type="button" aria-label="Previous fabric page" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>‹</button>
        {pageNumbers.map((pageNumber) => (
          <button
            type="button"
            className={page === pageNumber ? 'active' : ''}
            aria-label={`Fabric page ${pageNumber}`}
            aria-current={page === pageNumber ? 'page' : undefined}
            key={pageNumber}
            onClick={() => onPageChange(pageNumber)}
          >
            {pageNumber}
          </button>
        ))}
        <button type="button" aria-label="Next fabric page" disabled={page >= pageCount} onClick={() => onPageChange(page + 1)}>›</button>
      </nav>
    </footer>
  )
}

function FabricForm({ values, file, editingKey, saving, fileInputKey, onChange, onFileChange, onFileDrop, onToggle, onSubmit, onCancel }) {
  return (
    <section className="admin-panel admin-fabric-form-panel" aria-labelledby="admin-fabric-form-heading">
      <AdminPanelHeading icon="＋">
        <span id="admin-fabric-form-heading">{editingKey ? 'Edit Fabric' : 'Add New Fabric'}</span>
      </AdminPanelHeading>
      <form className="admin-fabric-form" onSubmit={onSubmit}>
        <label>
          <span>Fabric Name <b>*</b></span>
          <input name="name" value={values.name} onChange={onChange} maxLength={100} placeholder="Enter fabric name" required />
        </label>
        <label>
          <span>Price (₦/yard) <b>*</b></span>
          <input name="price" value={values.price} onChange={onChange} type="number" min="1" max="100000000" step="1" placeholder="Enter price" required />
        </label>
        <label>
          <span>Category <b>*</b></span>
          <select name="category" value={values.category} onChange={onChange}>
            {fabricCategories.map((category) => <option value={category} key={category}>{category}</option>)}
          </select>
        </label>
        <label>
          <span>Description</span>
          <textarea name="description" value={values.description} onChange={onChange} maxLength={1000} placeholder="Brief description of the fabric..." rows="3" />
        </label>
        <div className="admin-fabric-option-row">
          <div><strong>Featured Fabric</strong><small>Show it first in the collection</small></div>
          <span>{values.featured ? 'Yes' : 'No'}</span>
          <FabricSwitch checked={values.featured} label="Featured fabric" onChange={() => onToggle('featured')} />
        </div>
        <div className="admin-fabric-option-row">
          <div><strong>Availability</strong><small>Allow customers to order</small></div>
          <span>{values.available ? 'In Stock' : 'Out of Stock'}</span>
          <FabricSwitch checked={values.available} label="Fabric available for ordering" onChange={() => onToggle('available')} />
        </div>
        {!editingKey && (
          <label
            className="admin-upload-box"
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault()
              onFileDrop(event.dataTransfer.files.item(0))
            }}
          >
            <input key={fileInputKey} type="file" accept="image/png,image/jpeg,image/webp" onChange={onFileChange} />
            <span className="admin-upload-icon" aria-hidden="true">☁↑</span>
            <strong>{file ? file.name : 'Click to upload fabric image'}</strong>
            <small>PNG, JPG, WEBP · max 5 MB</small>
          </label>
        )}
        <div className="admin-form-actions">
          {editingKey ? (
            <button className="admin-reset-button" type="button" onClick={onCancel}>Cancel</button>
          ) : (
            <button className="admin-reset-button" type="button" onClick={onCancel}>Reset</button>
          )}
          <button className="admin-submit-button" type="submit" disabled={saving}>
            {saving ? 'Saving…' : editingKey ? 'Save Changes' : 'Add Fabric'}
          </button>
        </div>
      </form>
    </section>
  )
}

export default function FabricsPage() {
  const { refreshKey } = useOutletContext()
  const [fabrics, setFabrics] = useState([])
  const [summary, setSummary] = useState(null)
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [view, setView] = useState('grid')
  const [page, setPage] = useState(1)
  const [values, setValues] = useState(blankFabric)
  const [file, setFile] = useState(null)
  const [fileInputKey, setFileInputKey] = useState(0)
  const [editingKey, setEditingKey] = useState('')
  const [saving, setSaving] = useState(false)
  const [deletingKey, setDeletingKey] = useState('')
  const [updatingKey, setUpdatingKey] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [reload, setReload] = useState(0)

  async function loadFabrics() {
    const [summaryPayload, fabricPayload] = await Promise.all([
      adminRequest('/admin/summary'),
      adminRequest('/admin/fabrics'),
    ])
    setSummary(summaryPayload)
    setFabrics(fabricPayload.fabrics || [])
  }

  useEffect(() => {
    let active = true
    async function refreshFabrics() {
      try {
        const [summaryPayload, fabricPayload] = await Promise.all([
          adminRequest('/admin/summary'),
          adminRequest('/admin/fabrics'),
        ])
        if (!active) return
        setSummary(summaryPayload)
        setFabrics(fabricPayload.fabrics || [])
        setError('')
      } catch (requestError) {
        console.error('Unable to load admin fabrics', requestError)
        if (active) setError(requestError.message)
      } finally {
        if (active) setLoading(false)
      }
    }

    refreshFabrics()
    return () => { active = false }
  }, [refreshKey, reload])

  const filteredFabrics = useMemo(() => {
    const searchTerm = search.trim().toLowerCase()
    return fabrics.filter((fabric) => {
      if (categoryFilter !== 'all' && fabric.category !== categoryFilter) return false
      return !searchTerm || [fabric.name, fabric.sku, fabric.category, fabric.description || '']
        .join(' ')
        .toLowerCase()
        .includes(searchTerm)
    })
  }, [categoryFilter, fabrics, search])
  const pageCount = Math.max(1, Math.ceil(filteredFabrics.length / FABRICS_PER_PAGE))
  const currentPage = Math.min(page, pageCount)
  const firstIndex = (currentPage - 1) * FABRICS_PER_PAGE
  const pageFabrics = filteredFabrics.slice(firstIndex, firstIndex + FABRICS_PER_PAGE)

  function resetForm() {
    setValues(blankFabric)
    setFile(null)
    setFileInputKey((current) => current + 1)
    setEditingKey('')
  }

  function editFabric(fabric) {
    setValues({
      name: fabric.name,
      price: String(fabric.price),
      category: fabric.category,
      description: fabric.description || '',
      featured: Boolean(fabric.featured),
      available: fabric.available !== false,
    })
    setFile(null)
    setEditingKey(fabric.objectKey)
    setNotice('')
    document.getElementById('admin-fabric-form-heading')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  function updateField(event) {
    const { name, value } = event.target
    setValues((current) => ({ ...current, [name]: value }))
  }

  function toggleField(field) {
    setValues((current) => ({ ...current, [field]: !current[field] }))
  }

  async function submitFabric(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setNotice('')
    const wasEditing = Boolean(editingKey)
    try {
      const challenge = await adminRequest('/auth/csrf')
      if (editingKey) {
        await adminRequest(`/admin/fabrics/${encodeURIComponent(editingKey)}`, {
          method: 'PATCH',
          body: JSON.stringify({ ...values, price: Number(values.price), csrfToken: challenge.csrfToken }),
        })
      } else {
        if (!file) throw new Error('Choose a fabric image before submitting.')
        const formData = new FormData()
        formData.set('name', values.name)
        formData.set('price', values.price)
        formData.set('category', values.category)
        formData.set('description', values.description)
        formData.set('featured', String(values.featured))
        formData.set('available', String(values.available))
        formData.set('csrfToken', challenge.csrfToken)
        formData.set('image', file)
        await adminRequest('/admin/fabrics', { method: 'POST', body: formData })
      }

      resetForm()
      setNotice(wasEditing ? 'Fabric details updated.' : 'Fabric added to the R2 catalog.')
      setReload((current) => current + 1)
    } catch (requestError) {
      console.error('Unable to save fabric', requestError)
      setError(requestError.message)
    } finally {
      setSaving(false)
    }
  }

  async function deleteFabric(fabric) {
    if (!window.confirm(`Delete "${fabric.name}" from the fabric catalog?`)) return
    setDeletingKey(fabric.objectKey)
    setError('')
    setNotice('')
    try {
      await postWithCsrf(`/admin/fabrics/${encodeURIComponent(fabric.objectKey)}`, 'DELETE', {})
      setNotice(`${fabric.name} was deleted.`)
      if (editingKey === fabric.objectKey) resetForm()
      setReload((current) => current + 1)
    } catch (requestError) {
      console.error('Unable to delete fabric', requestError)
      setError(requestError.message)
    } finally {
      setDeletingKey('')
    }
  }

  async function toggleAvailability(fabric) {
    const available = fabric.available === false
    setUpdatingKey(fabric.objectKey)
    setError('')
    setNotice('')
    try {
      await postWithCsrf(`/admin/fabrics/${encodeURIComponent(fabric.objectKey)}`, 'PATCH', {
        name: fabric.name,
        category: fabric.category,
        description: fabric.description || '',
        price: Number(fabric.price),
        featured: Boolean(fabric.featured),
        available,
      })
      setNotice(`${fabric.name} availability updated.`)
      setReload((current) => current + 1)
    } catch (requestError) {
      console.error('Unable to update fabric availability', requestError)
      setError(requestError.message)
    } finally {
      setUpdatingKey('')
    }
  }

  async function refreshCatalog() {
    setLoading(true)
    setError('')
    try {
      await loadFabrics()
    } catch (requestError) {
      console.error('Unable to refresh admin fabrics', requestError)
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }

  const totalFabrics = summary?.totalFabrics ?? fabrics.length

  return (
    <>
      {error && <p className="admin-alert admin-alert-error" role="alert">{error}</p>}
      {notice && <p className="admin-alert admin-alert-success" role="status">{notice}</p>}
      <section className="admin-stat-grid admin-fabric-stat-grid" aria-label="Fabric catalog summary">
        <article className="admin-stat-card stat-fabrics"><span className="admin-stat-icon" aria-hidden="true">▧</span><div><strong>{totalFabrics}{summary?.fabricsTruncated ? '+' : ''}</strong><span>Total Fabrics</span><small>Catalog images in R2</small></div><span className="admin-stat-spark spark-green" aria-hidden="true" /></article>
        <article className="admin-stat-card stat-featured"><span className="admin-stat-icon" aria-hidden="true">★</span><div><strong>{summary?.featuredFabrics ?? fabrics.filter((fabric) => fabric.featured).length}</strong><span>Featured</span><small>Highlighted fabrics</small></div><span className="admin-stat-spark spark-gold" aria-hidden="true" /></article>
        <article className="admin-stat-card stat-available"><span className="admin-stat-icon" aria-hidden="true">◉</span><div><strong>{summary?.availableFabrics ?? fabrics.filter((fabric) => fabric.available !== false).length}</strong><span>In Stock</span><small>Available online</small></div><span className="admin-stat-spark spark-green" aria-hidden="true" /></article>
        <article className="admin-stat-card stat-sales"><span className="admin-stat-icon" aria-hidden="true">▣</span><div><strong>{summary?.totalOrders ?? 0}</strong><span>Total Orders</span><small>Store orders</small></div><span className="admin-stat-spark spark-gold" aria-hidden="true" /></article>
      </section>

      <div className="admin-dashboard-grid admin-fabrics-layout">
        <section className="admin-panel admin-fabric-catalog-panel">
          <AdminPanelHeading
            icon="▦"
            action={(
              <div className="admin-fabric-toolbar">
                <label className="admin-order-search">
                  <span aria-hidden="true">⌕</span>
                  <input type="search" aria-label="Search fabrics" placeholder="Search fabrics..." value={search} onChange={(event) => { setSearch(event.target.value); setPage(1) }} />
                </label>
                <label className="admin-order-filter">
                  <span aria-hidden="true">⌄</span>
                  <select aria-label="Filter fabrics by category" value={categoryFilter} onChange={(event) => { setCategoryFilter(event.target.value); setPage(1) }}>
                    <option value="all">All Categories</option>
                    {fabricCategories.map((category) => <option value={category} key={category}>{category}</option>)}
                  </select>
                </label>
                <div className="admin-fabric-view-toggle" aria-label="Fabric layout">
                  <button type="button" className={view === 'grid' ? 'active' : ''} aria-label="Grid view" aria-pressed={view === 'grid'} onClick={() => setView('grid')}>▦</button>
                  <button type="button" className={view === 'list' ? 'active' : ''} aria-label="List view" aria-pressed={view === 'list'} onClick={() => setView('list')}>☷</button>
                </div>
              </div>
            )}
          >
            All Fabrics ({totalFabrics})
          </AdminPanelHeading>
          {loading && !fabrics.length ? (
            <div className="admin-loading" role="status">Loading fabrics…</div>
          ) : (
            <FabricGrid
              fabrics={pageFabrics}
              onEdit={editFabric}
              onDelete={deleteFabric}
              deletingKey={deletingKey}
              view={view}
              onToggleAvailable={toggleAvailability}
              updatingKey={updatingKey}
            />
          )}
          {summary?.fabricsTruncated && <p className="admin-note">Showing the first 100 fabrics. Refine the catalog or paginate to see more.</p>}
          <FabricPagination page={currentPage} pageCount={pageCount} total={filteredFabrics.length} onPageChange={setPage} />
          <button type="button" className="admin-refresh-button admin-fabric-refresh" onClick={refreshCatalog} disabled={loading}>
            {loading ? 'Refreshing…' : 'Refresh catalog'}
          </button>
        </section>
        <FabricForm
          values={values}
          file={file}
          editingKey={editingKey}
          saving={saving}
          fileInputKey={fileInputKey}
          onChange={updateField}
          onFileChange={(event) => setFile(event.target.files?.[0] || null)}
          onFileDrop={setFile}
          onToggle={toggleField}
          onSubmit={submitFabric}
          onCancel={resetForm}
        />
      </div>
    </>
  )
}
