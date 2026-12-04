import { useEffect, useMemo, useState } from 'react'
import SiteHeader from '../SiteHeader'

const bundledFabricFiles = import.meta.glob('../assets/fabrics/*.{png,jpg,jpeg,webp}', {
  eager: true,
  import: 'default',
})

const bundledFabrics = Object.entries(bundledFabricFiles)
  .filter(([path]) => !path.endsWith('/logo.png'))
  .sort(([left], [right]) => left.localeCompare(right))
  .map(([, image], index) => ({
    image,
    sku: `AF-${String(index + 1).padStart(3, '0')}`,
    price: 45000,
    name: `Feem ${index + 1}`,
    category: 'Ankara',
  }))

function formatPrice(amount) {
  return `₦${Number(amount || 0).toLocaleString('en-NG')}`
}

export default function Fabrics({ cartCount, onAddToCart }) {
  const [fabrics, setFabrics] = useState(bundledFabrics)
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('all')
  const [loadError, setLoadError] = useState('')
  const [truncated, setTruncated] = useState(false)

  useEffect(() => {
    let active = true

    fetch('/api/fabrics')
      .then(async (response) => {
        if (!response.ok) throw new Error(`Fabric storage returned ${response.status}`)
        return response.json()
      })
      .then(({ fabrics: catalog, truncated: isTruncated }) => {
        if (!active) return
        if (Array.isArray(catalog)) setFabrics(catalog)
        setTruncated(Boolean(isTruncated))
        setLoadError('')
      })
      .catch((error) => {
        console.error('Unable to load fabrics from R2; showing bundled fabrics instead', error)
        if (active) setLoadError('The live catalog is unavailable. Showing the bundled fabric collection instead.')
      })

    return () => {
      active = false
    }
  }, [])

  const categories = useMemo(
    () => [...new Set(fabrics.map((fabric) => fabric.category || 'Other'))].sort(),
    [fabrics],
  )
  const visibleFabrics = useMemo(() => {
    const searchTerm = search.trim().toLowerCase()
    return fabrics.filter((fabric) => {
      if (category !== 'all' && fabric.category !== category) return false
      return !searchTerm || [fabric.name, fabric.sku, fabric.category, fabric.description || '']
        .join(' ')
        .toLowerCase()
        .includes(searchTerm)
    })
  }, [category, fabrics, search])

  return (
    <main className="catalog-page">
      <SiteHeader cartCount={cartCount} activePage="fabrics" />
      <section className="catalog-hero" aria-labelledby="catalog-title">
        <p>Made for your next look</p>
        <h1 id="catalog-title">Our Fabrics</h1>
        <span>Explore the Klaus Apparel collection of premium African fabrics.</span>
      </section>

      <section className="catalog-content" aria-label="Fabric collection">
        <header className="catalog-toolbar">
          <div>
            <h2>All Fabrics</h2>
            <p>{visibleFabrics.length} {visibleFabrics.length === 1 ? 'fabric' : 'fabrics'} in the collection</p>
          </div>
          <div className="catalog-filters">
            <label>
              <span className="visually-hidden">Search fabrics</span>
              <input
                type="search"
                placeholder="Search fabrics..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
            <label>
              <span className="visually-hidden">Filter by category</span>
              <select value={category} onChange={(event) => setCategory(event.target.value)}>
                <option value="all">All categories</option>
                {categories.map((item) => <option value={item} key={item}>{item}</option>)}
              </select>
            </label>
          </div>
        </header>

        {loadError && <p className="catalog-notice" role="status">{loadError}</p>}
        {truncated && <p className="catalog-notice" role="status">Showing the first 100 fabrics. More are available in the catalog.</p>}

        {visibleFabrics.length ? (
          <div className="catalog-grid">
            {visibleFabrics.map((fabric) => (
              <article className="catalog-card" key={fabric.id || fabric.image}>
                <div className="catalog-card-image">
                  <img src={fabric.image} alt={`${fabric.name} ${fabric.category || 'fabric'}`} loading="lazy" />
                  {fabric.featured && <span>Featured</span>}
                </div>
                <div className="catalog-card-copy">
                  <div>
                    <h3>{fabric.name}</h3>
                    <p>{fabric.category || 'African fabric'}{fabric.sku ? ` · ${fabric.sku}` : ''}</p>
                  </div>
                  <strong>{formatPrice(fabric.price)} <small>/ yard</small></strong>
                  <button type="button" onClick={() => onAddToCart(fabric)}>Add to cart</button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="catalog-empty-state">
            <h3>No fabrics found</h3>
            <p>Try changing your search or category.</p>
          </div>
        )}
      </section>
    </main>
  )
}
