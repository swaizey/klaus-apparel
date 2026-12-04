import { useCallback, useMemo, useState } from 'react'
import { OrdersContext } from './OrdersContext.js'
const STORAGE_KEY = 'klaus-app.orders.v1'

async function apiRequest(path, options = {}) {
  const response = await fetch(`/api${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      ...(options.body && !(options.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  })

  let payload
  try {
    payload = await response.json()
  } catch {
    throw new Error('The order service returned an invalid response.')
  }
  if (!response.ok) throw new Error(payload.error || 'The order could not be submitted.')
  return payload
}

function isStoredOrder(order) {
  return Boolean(
    order
    && typeof order.id === 'string'
    && typeof order.reference === 'string'
    && typeof order.createdAt === 'string'
    && Array.isArray(order.items)
    && order.items.every((item) => (
      item
      && typeof item.id === 'string'
      && typeof item.name === 'string'
      && (typeof item.sku === 'string' || typeof item.id === 'string')
      && Number.isFinite(item.price)
      && Number.isInteger(item.quantity)
      && item.quantity > 0
    ))
    && Number.isFinite(order.subtotal)
    && Number.isFinite(order.deliveryFee)
    && Number.isFinite(order.total),
  )
}

export function OrdersProvider({ children }) {
  const [initialState] = useState(() => {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY)
      if (!stored) return { orders: [], storageError: '' }

      const parsed = JSON.parse(stored)
      if (!Array.isArray(parsed) || !parsed.every(isStoredOrder)) {
        throw new Error('The saved order data has an unexpected format.')
      }
      return { orders: parsed, storageError: '' }
    } catch (error) {
      console.error('Unable to read saved orders', error)
      return {
        orders: [],
        storageError: 'Saved orders could not be read from this browser. New orders will not be saved.',
      }
    }
  })
  const [orders, setOrders] = useState(initialState.orders)
  const [storageError, setStorageError] = useState(initialState.storageError)

  const createOrder = useCallback(async (details) => {
    const challenge = await apiRequest('/auth/csrf')
    const { order } = await apiRequest('/orders', {
      method: 'POST',
      body: JSON.stringify({
        csrfToken: challenge.csrfToken,
        expectedTotal: details.total,
        items: details.items.map(({ sku, image, quantity }) => ({ sku, image, quantity })),
      }),
    })
    const updatedOrders = [order, ...orders.filter((savedOrder) => savedOrder.id !== order.id)]

    if (!storageError) {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedOrders))
      } catch (error) {
        console.error('The server accepted the order, but the browser could not save its local copy', error)
        setStorageError('The order reached Klaus Apparel, but this browser could not save its local copy.')
      }
    }

    setOrders(updatedOrders)
    return order
  }, [orders, storageError])

  const value = useMemo(() => ({
    orders,
    createOrder,
    storageError,
  }), [orders, createOrder, storageError])

  return <OrdersContext.Provider value={value}>{children}</OrdersContext.Provider>
}
