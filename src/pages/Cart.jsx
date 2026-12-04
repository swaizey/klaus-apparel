import { useState } from 'react'
import { Link } from 'react-router-dom'
import SiteHeader from '../SiteHeader'
import { useOrders } from '../contexts/useOrders.js'

function formatPrice(amount) {
  return `₦${amount.toLocaleString('en-NG')}`
}

function CartIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3 4h2l2.2 11.2a2 2 0 002 1.6h8.9a2 2 0 001.9-1.4L22 8H6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="10" cy="20" r="1.3" fill="currentColor"/>
      <circle cx="18" cy="20" r="1.3" fill="currentColor"/>
    </svg>
  )
}

function TrashIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  )
}

export default function Cart({ cartItems, cartCount, onQuantityChange, onRemoveItem }) {
  const { orders, createOrder, storageError } = useOrders()
  const [orderId, setOrderId] = useState('')
  const [copyStatus, setCopyStatus] = useState('')
  const [orderError, setOrderError] = useState('')
  const [isPlacingOrder, setIsPlacingOrder] = useState(false)
  const subtotal = cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0)
  const deliveryFee = cartItems.length ? 1000 : 0
  const total = subtotal + deliveryFee

  function updateQuantity(item, quantity) {
    setOrderId('')
    setCopyStatus('')
    onQuantityChange(item.id, quantity)
  }

  function removeItem(item) {
    setOrderId('')
    setCopyStatus('')
    onRemoveItem(item.id)
  }

  async function placeOrder() {
    if (!cartItems.length || isPlacingOrder) return
    setIsPlacingOrder(true)
    try {
      const order = await createOrder({
        items: cartItems.map(({ id, image, name, subtitle, sku, price, quantity }) => ({
          id,
          image,
          name,
          subtitle,
          sku,
          price,
          quantity,
        })),
        subtotal,
        deliveryFee,
        total,
      })
      setOrderId(order.reference)
      setOrderError('')
    } catch (error) {
      console.error('Unable to save the order', error)
      setOrderError(error.message)
      setOrderId('')
    } finally {
      setIsPlacingOrder(false)
    }
    setCopyStatus('')
  }

  async function copyOrderId() {
    try {
      await navigator.clipboard.writeText(orderId)
      setCopyStatus('Copied to clipboard')
    } catch (error) {
      console.error('Unable to copy the order reference', error)
      setCopyStatus('Copy failed. Select and copy the reference manually.')
    }
  }

  return (
    <main className="cart-page">
      <SiteHeader cartCount={cartCount} activePage="cart" />

      <section className="cart-hero-banner" aria-labelledby="cart-title">
        <div className="cart-banner-pattern" aria-hidden="true" />
        <div>
          <h1 id="cart-title">Your <span>Cart</span></h1>
          <p>Review your selected fabrics before placing your order.</p>
        </div>
        <CartIcon />
      </section>

      {storageError && <p className="order-storage-error" role="alert">{storageError}</p>}

      <div className="cart-content">
        <section className="cart-items-panel" aria-labelledby="cart-items-heading">
          <header className="cart-panel-heading">
            <h2 id="cart-items-heading"><CartIcon />Cart Items</h2>
            <span>{cartCount} {cartCount === 1 ? 'Item' : 'Items'}</span>
          </header>

          {cartItems.length ? (
            <div className="cart-item-list">
              {cartItems.map((item) => (
                <article className="cart-item" key={item.id}>
                  <div className="cart-item-image">
                    <img src={item.image} alt={`${item.name} fabric`} />
                  </div>
                  <div className="cart-item-details">
                    <h3>{item.name} {item.subtitle}</h3>
                    <p>Premium African Fabric</p>
                    <small>SKU: {item.sku}</small>
                    <strong>{formatPrice(item.price)} <span>per yard</span></strong>
                  </div>
                  <div className="cart-quantity-control" aria-label={`${item.name} quantity`}>
                    <button
                      type="button"
                      onClick={() => updateQuantity(item, item.quantity - 1)}
                      disabled={item.quantity <= 1}
                      aria-label={`Decrease ${item.name} quantity`}
                    >
                      −
                    </button>
                    <span aria-live="polite">{item.quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateQuantity(item, item.quantity + 1)}
                      aria-label={`Increase ${item.name} quantity`}
                    >
                      +
                    </button>
                  </div>
                  <strong className="cart-item-total">{formatPrice(item.price * item.quantity)}</strong>
                  <button
                    className="cart-remove-button"
                    type="button"
                    onClick={() => removeItem(item)}
                    aria-label={`Remove ${item.name} from cart`}
                  >
                    <TrashIcon />
                  </button>
                </article>
              ))}
            </div>
          ) : (
            <div className="cart-empty-state">
              <CartIcon />
              <h3>Your cart is empty</h3>
              <p>Choose a fabric from the collection to get started.</p>
              <Link to="/" className="cart-empty-link">Browse Fabrics</Link>
            </div>
          )}

          <Link to="/" className="continue-shopping">
            <span aria-hidden="true">←</span> Continue Shopping
          </Link>
        </section>

        <aside className="order-summary-card" aria-labelledby="order-summary-heading">
          <header className="cart-panel-heading">
            <h2 id="order-summary-heading">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <rect x="3" y="4" width="18" height="16" rx="2" fill="none" stroke="currentColor" strokeWidth="1.8"/>
                <path d="M3 9h18M7 15h4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
              </svg>
              Order Summary
            </h2>
          </header>
          <div className="order-summary-body">
            <div className="summary-row">
              <span>Subtotal ({cartCount} {cartCount === 1 ? 'item' : 'items'})</span>
              <strong>{formatPrice(subtotal)}</strong>
            </div>
            <div className="summary-row">
              <span>Delivery Fee <span className="delivery-info" title="Estimated delivery fee">i</span></span>
              <strong>{formatPrice(deliveryFee)}</strong>
            </div>
            <div className="summary-total">
              <strong>Total Amount</strong>
              <strong>{formatPrice(total)}</strong>
            </div>

            <button className="place-order-button" type="button" onClick={placeOrder} disabled={!cartItems.length || isPlacingOrder}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <rect x="2.5" y="5" width="19" height="14" rx="2" fill="none" stroke="currentColor" strokeWidth="1.8"/>
                <path d="M3 10h18m-14 5h4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
              </svg>
              {isPlacingOrder ? 'Submitting…' : 'Place Order'}
            </button>

            <div className={`order-reference-note${orderId ? ' ready' : ''}`} role="status">
              <span aria-hidden="true">{orderId ? '✓' : 'i'}</span>
              <p>{orderId
                ? (storageError
                  ? 'Your order was sent to Klaus Apparel. This browser could not save a local copy.'
                  : 'Your order was sent to Klaus Apparel and saved in this browser.')
                : 'Your order will be sent to Klaus Apparel and saved in this browser when submitted.'}
                {' '}No payment has been processed.
              </p>
            </div>
            {orderError && <p className="order-storage-error summary-error" role="alert">{orderError}</p>}

            <div className="order-id-card">
              <div className="order-id-icon" aria-hidden="true">PA</div>
              <div>
                <span>Your Order ID:</span>
                <strong>{orderId || 'Not generated yet'}</strong>
                <small>Saved to this browser after placing your order</small>
              </div>
              <button type="button" onClick={copyOrderId} disabled={!orderId}>
                <span aria-hidden="true">▢</span> Copy
              </button>
            </div>
            {copyStatus && <p className="copy-status" role="status">{copyStatus}</p>}
          </div>
        </aside>
      </div>

      {orders.length > 0 && (
        <section className="order-history" aria-labelledby="order-history-heading">
          <h2 id="order-history-heading">Orders saved on this device</h2>
          <ul>
            {orders.slice(0, 5).map((order) => (
              <li key={order.id}>
                <div>
                  <strong>{order.reference}</strong>
                  <span>{new Date(order.createdAt).toLocaleString()}</span>
                </div>
                <span>{order.items.reduce((count, item) => count + item.quantity, 0)} items</span>
                <strong>{formatPrice(order.total)}</strong>
              </li>
            ))}
          </ul>
        </section>
      )}

      <footer className="cart-benefits">
        <div>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13v-2a8 8 0 0116 0v2m-16-1H2v6h4v-6H4zm16 0h2v6h-4v-6h2zm-2 7a6 6 0 01-6 3h-2" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>
          <p><strong>Need Help?</strong><span>Contact our support team</span></p>
        </div>
        <div>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 4 5v6c0 5 3.4 9 8 11 4.6-2 8-6 8-11V5l-8-3z" fill="none" stroke="currentColor" strokeWidth="1.8"/><path d="m8.5 12 2.2 2.2 4.8-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>
          <p><strong>Secure &amp; Trusted</strong><span>Your information is safe with us</span></p>
        </div>
        <div>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 5h13v12H2zM15 9h4l3 4v4h-7z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/><circle cx="6" cy="19" r="2" fill="none" stroke="currentColor" strokeWidth="1.8"/><circle cx="18" cy="19" r="2" fill="none" stroke="currentColor" strokeWidth="1.8"/></svg>
          <p><strong>Fast Delivery</strong><span>Across Nigeria</span></p>
        </div>
        <div>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.8c0 5.2-8.8 11-8.8 11s-8.8-5.8-8.8-11a4.8 4.8 0 018.8-2.6 4.8 4.8 0 018.8 2.6z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/></svg>
          <p><strong>Fashion with Elegance</strong><span>Only at Klaus Apparel</span></p>
        </div>
      </footer>
    </main>
  )
}
