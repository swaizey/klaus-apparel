import './App.css'
import { useState } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import Home from './pages/Home.jsx'
import About from './pages/About.jsx'
import Cart from './pages/Cart.jsx'
import Fabrics from './pages/Fabrics.jsx'
import SignIn from './pages/SignIn.jsx'
import Messages from './pages/Messages.jsx'
import CustomerSupportChat from './CustomerSupportChat.jsx'
import Admin from './pages/admin/Admin.jsx'
import AdminLogin from './pages/admin/AdminLogin.jsx'
import DashboardPage from './pages/admin/DashboardPage.jsx'
import OrdersPage from './pages/admin/OrdersPage.jsx'
import FabricsPage from './pages/admin/FabricsPage.jsx'
import MessagesPage from './pages/admin/MessagesPage.jsx'
import UsersPage from './pages/admin/UsersPage.jsx'
import SalesPage from './pages/admin/SalesPage.jsx'
import SettingsPage from './pages/admin/SettingsPage.jsx'

function App() {
  const [cartItems, setCartItems] = useState([])
  const cartCount = cartItems.reduce((count, item) => count + item.quantity, 0)

  function addToCart(fabric) {
    setCartItems((items) => {
      const existing = items.find((item) => item.id === fabric.image)
      if (existing) {
        return items.map((item) => (
          item.id === fabric.image ? { ...item, quantity: item.quantity + 1 } : item
        ))
      }

      return [...items, {
        id: fabric.image,
        image: fabric.image,
        name: fabric.name,
        subtitle: fabric.subtitle,
        sku: fabric.sku,
        price: fabric.price,
        quantity: 1,
      }]
    })
  }

  function updateQuantity(id, quantity) {
    setCartItems((items) => items.map((item) => (
      item.id === id ? { ...item, quantity: Math.max(1, quantity) } : item
    )))
  }

  function removeFromCart(id) {
    setCartItems((items) => items.filter((item) => item.id !== id))
  }

  return (
    <>
      <Routes>
        <Route path="/" element={<Home cartCount={cartCount} onAddToCart={addToCart} />} />
        <Route path="/about" element={<About />} />
        <Route path="/fabrics" element={<Fabrics cartCount={cartCount} onAddToCart={addToCart} />} />
        <Route path="/signin" element={<SignIn cartCount={cartCount} />} />
        <Route path="/messages" element={<Messages cartCount={cartCount} />} />
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/admin" element={<Admin />}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="orders" element={<OrdersPage />} />
          <Route path="fabrics" element={<FabricsPage />} />
          <Route path="messages" element={<MessagesPage />} />
          <Route path="users" element={<UsersPage />} />
          <Route path="sales" element={<SalesPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/admin/dashboard" replace />} />
        </Route>
        <Route
          path="/cart"
          element={(
            <Cart
              cartItems={cartItems}
              cartCount={cartCount}
              onQuantityChange={updateQuantity}
              onRemoveItem={removeFromCart}
            />
          )}
        />
      </Routes>
      <CustomerSupportChat />
    </>
  )
}

export default App
