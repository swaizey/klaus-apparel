import { useEffect, useRef, useState } from 'react'
import SiteHeader, { BagIcon } from '../SiteHeader'
import logoImage from '../assets/fabrics/logo.png'

const fabricFiles = import.meta.glob('../assets/fabrics/*.{png,jpg,jpeg,webp}', {
  eager: true,
  import: 'default',
})

const fabricSlides = Object.entries(fabricFiles)
  .filter(([path]) => !path.endsWith('/logo.png'))
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([, image], index) => ({
    image,
    sku: `AF-${String(index + 1).padStart(3, '0')}`,
    price: 45000,
    name: [
      'Royal Green',
      'Sunset Gold',
      'Ocean Blue',
      'Royal Purple',
      'Emerald Leaf',
      'Scarlet Dream',
      'Classic Blue',
      'African Gold',
    ][index] || `Feem ${index + 1}`,
    subtitle: 'Ankara',
  }))

function getLocalFabricSlides() {
  return fabricSlides
}

const fabricColorCache = new Map()

async function getFabricDominantColor(imageSource) {
  if (fabricColorCache.has(imageSource)) {
    return fabricColorCache.get(imageSource)
  }

  try {
    const image = new Image()
    image.crossOrigin = 'anonymous'

    await new Promise((resolve, reject) => {
      image.onload = resolve
      image.onerror = reject
      image.src = imageSource
    })

    const canvas = document.createElement('canvas')
    canvas.width = 80
    canvas.height = 80
    const context = canvas.getContext('2d', { willReadFrequently: true })
    context.drawImage(image, 0, 0, canvas.width, canvas.height)

    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data
    const buckets = new Map()

    for (let index = 0; index < pixels.length; index += 16) {
      const red = pixels[index]
      const green = pixels[index + 1]
      const blue = pixels[index + 2]
      const alpha = pixels[index + 3]
      if (alpha < 180) continue

      const bucket = `${Math.round(red / 32) * 32},${Math.round(green / 32) * 32},${Math.round(blue / 32) * 32}`
      buckets.set(bucket, (buckets.get(bucket) || 0) + 1)
    }

    const dominant = [...buckets.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]
    if (!dominant) throw new Error('No dominant fabric color found')

    const [red, green, blue] = dominant.split(',')
    const color = `rgb(${red}, ${green}, ${blue})`
    fabricColorCache.set(imageSource, color)
    return color
  } catch {
    const fallback = '#145846'
    fabricColorCache.set(imageSource, fallback)
    return fallback
  }
}

export default function Home({ cartCount, onAddToCart }) {
  const [slides, setSlides] = useState(getLocalFabricSlides)
  const [liked, setLiked] = useState(false)
  const [slide, setSlide] = useState(0)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [fabricModalOpen, setFabricModalOpen] = useState(false)
  const [categoriesOpen, setCategoriesOpen] = useState(false)
  const [selectedCategory, setSelectedCategory] = useState('all')
  const [pendingFabric, setPendingFabric] = useState(0)
  const [fabricColor, setFabricColor] = useState('#145846')
  const fabricTriggerRef = useRef(null)
  const currentFabric = slides[slide]

  useEffect(() => {
    let active = true

    fetch('/api/fabrics')
      .then(async (response) => {
        if (!response.ok) throw new Error(`Fabric storage returned ${response.status}`)
        return response.json()
      })
      .then(({ fabrics }) => {
        const availableFabrics = Array.isArray(fabrics)
          ? fabrics
            .filter((fabric) => fabric.available !== false)
            .sort((left, right) => Number(Boolean(right.featured)) - Number(Boolean(left.featured)))
          : []
        if (active && availableFabrics.length) {
          setSlides(availableFabrics)
          setSlide(0)
        }
      })
      .catch((error) => {
        console.error('Unable to load fabrics from R2; using bundled images instead', error)
      })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    let active = true

    if (!currentFabric) return undefined

    getFabricDominantColor(currentFabric.image).then((color) => {
      if (active) setFabricColor(color)
    })

    return () => {
      active = false
    }
  }, [currentFabric])

  useEffect(() => {
    const trigger = fabricTriggerRef.current
    if (!trigger) return undefined

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setPendingFabric(slide)
          setFabricModalOpen(true)
          observer.disconnect()
        }
      },
      { threshold: 0.25 },
    )

    observer.observe(trigger)
    return () => observer.disconnect()
  }, [slide])

  function confirmFabric() {
    setSlide(pendingFabric)
    setFabricModalOpen(false)
    setCategoriesOpen(false)
  }

  function openFabricModal() {
    setPendingFabric(slide)
    setCategoriesOpen(false)
    setFabricModalOpen(true)
  }

  const categories = [...new Set(slides.map((fabric) => fabric.category || fabric.subtitle).filter(Boolean))]
  const visibleFabrics = slides
    .map((fabric, index) => ({ fabric, index }))
    .filter(({ fabric }) => selectedCategory === 'all' || (fabric.category || fabric.subtitle) === selectedCategory)

  function selectCategory(category) {
    setSelectedCategory(category)
    const categoryFabrics = slides
      .map((fabric, index) => ({ fabric, index }))
      .filter(({ fabric }) => category === 'all' || (fabric.category || fabric.subtitle) === category)
    if (!categoryFabrics.some(({ index }) => index === pendingFabric)) {
      setPendingFabric(categoryFabrics[0]?.index ?? 0)
    }
    setCategoriesOpen(false)
  }

  function changeSlide(direction) {
    setSlide((current) => (current + direction + slides.length) % slides.length)
  }

  return (
    <main className="fashion-page" style={{ '--fabric-color': fabricColor }}>
      <SiteHeader cartCount={cartCount} activePage="home" />

      <section className="hero">
        <div className="hero-left" />
        <div className="hero-right" />
        <div className="brand-copy">
          <h1><span>Klaus</span><strong>Apparel</strong></h1>
          <i />
          <p>Wear Culture.<br />Live Elegance.</p>
        </div>

        <button className="slider-arrow slider-arrow-left" type="button" onClick={() => changeSlide(-1)} aria-label="Previous product">‹</button>
        <div className="product-stage" key={slide}>
          <div className="fabric-frame">
            <img src={currentFabric.image} className="fabric-image" alt={`${currentFabric.name} African fabric`} />
          </div>
        </div>
        <button className="slider-arrow slider-arrow-right" type="button" onClick={() => changeSlide(1)} aria-label="Next product">›</button>

        <button
          className={`mobile-details-tab${drawerOpen ? ' open' : ''}`}
          type="button"
          onClick={() => setDrawerOpen((open) => !open)}
          aria-expanded={drawerOpen}
        >
          Details <span>{drawerOpen ? '›' : '‹'}</span>
        </button>

        <aside className={`product-card${drawerOpen ? ' open' : ''}`}>
          <div className="fabric-pill">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l9 7-9 13L3 9z" fill="#ef9a17"/><path d="M12 2l0 20M3 9h18M7 6l5 4 5-4" fill="none" stroke="#fff2cd" strokeWidth="1.2"/></svg>
            <span>Premium African Fabric</span>
          </div>
          <h2>{currentFabric.name}<br />Ghana Wax</h2>
          <p className="product-description">Premium woven fabric for elegant<br />traditional and modern styles.</p>
          <p className="price">₦45,000</p>
          <div className="product-actions">
            <button className="add-button" type="button" onClick={() => onAddToCart(currentFabric)}>
              <BagIcon />
              <span>Add to Cart</span>
            </button>
            <button className={`heart-button${liked ? ' liked' : ''}`} type="button" onClick={() => setLiked((value) => !value)} aria-label="Add to wishlist">
              <BagIcon heart />
            </button>
          </div>
        </aside>

      </section>

      <section className="fabric-trigger" ref={fabricTriggerRef} aria-label="Fabric selection section">
        <p>Choose a fabric to update the home style</p>
        <button type="button" onClick={openFabricModal}>
          Select Fabric
        </button>
      </section>

      {fabricModalOpen && (
        <div className="fabric-modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setFabricModalOpen(false)
        }}>
          <section className="fabric-modal" role="dialog" aria-modal="true" aria-labelledby="fabric-modal-title">
            <header className="fabric-modal-header">
              <button className="fabric-modal-close" type="button" onClick={() => setFabricModalOpen(false)} aria-label="Close fabric selection">×</button>
            </header>

            <div className="fabric-modal-body">
              <button
                type="button"
                className="fabric-category-toggle"
                aria-expanded={categoriesOpen}
                aria-controls="fabric-category-menu"
                onClick={() => setCategoriesOpen((open) => !open)}
              >
                <span aria-hidden="true">{categoriesOpen ? '×' : '☰'}</span>
                {categoriesOpen ? 'Close categories' : 'Categories'}
              </button>
              <aside id="fabric-category-menu" className={`fabric-categories${categoriesOpen ? ' is-open' : ''}`} aria-label="Fabric categories">
                <div className="fabric-sidebar-brand">
                  <img src={logoImage} alt="Klaus Apparel" />
                  <h2 id="fabric-modal-title">Select Fabric</h2>
                  <p>Choose a fabric to style your outfit</p>
                </div>
                <button className={`category${selectedCategory === 'all' ? ' active' : ''}`} type="button" onClick={() => selectCategory('all')}>
                  <span className="category-icon">◈</span>All Fabrics <b>{slides.length}</b>
                </button>
                {categories.map((category) => (
                  <button
                    className={`category${selectedCategory === category ? ' active' : ''}`}
                    type="button"
                    key={category}
                    onClick={() => selectCategory(category)}
                  >
                    <span className="category-icon">▦</span>{category}
                    <b>{slides.filter((fabric) => (fabric.category || fabric.subtitle) === category).length}</b>
                  </button>
                ))}
              </aside>

              <div className="fabric-grid">
                {visibleFabrics.map(({ fabric, index }) => (
                  <button
                    className={`fabric-option${pendingFabric === index ? ' selected' : ''}`}
                    type="button"
                    key={fabric.image}
                    onClick={() => setPendingFabric(index)}
                    aria-label={`Select ${fabric.name} ${fabric.subtitle}`}
                  >
                    <span className="fabric-option-image">
                      <img src={fabric.image} alt="" />
                      {pendingFabric === index && <b className="fabric-check">✓</b>}
                    </span>
                    <strong>{fabric.name} {fabric.category || fabric.subtitle}</strong>
                  </button>
                ))}
              </div>
            </div>

            <footer className="fabric-modal-footer">
              <p><span>i</span> Premium African Fabrics for your unique style</p>
              <div>
                <button className="fabric-cancel" type="button" onClick={() => setFabricModalOpen(false)}>Cancel</button>
                <button className="fabric-confirm" type="button" onClick={confirmFabric}>✓&nbsp; Select Fabric</button>
              </div>
            </footer>
          </section>
        </div>
      )}
    </main>
  )
}