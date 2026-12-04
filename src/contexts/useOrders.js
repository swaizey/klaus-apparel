import { useContext } from 'react'
import { OrdersContext } from './OrdersContext.js'

export function useOrders() {
  const context = useContext(OrdersContext)
  if (!context) throw new Error('useOrders must be used within OrdersProvider')
  return context
}
