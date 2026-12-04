import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from './contexts/useAuth.js'

async function chatRequest(path, options = {}) {
  const response = await fetch(`/api${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  })

  let payload
  try {
    payload = await response.json()
  } catch {
    throw new Error('The messaging service returned an invalid response.')
  }
  if (!response.ok) throw new Error(payload.error || 'The message could not be sent.')
  return payload
}

async function chatRequestWithCsrf(path, method, data = {}) {
  const challenge = await chatRequest('/auth/csrf')
  return chatRequest(path, {
    method,
    body: JSON.stringify({ ...data, csrfToken: challenge.csrfToken }),
  })
}

function messageTime(value) {
  return new Date(value).toLocaleTimeString('en-NG', {
    hour: 'numeric',
    minute: '2-digit',
  })
}

export default function CustomerSupportChat() {
  const { user, loading } = useAuth()
  const identityKey = loading ? 'auth-loading' : user?.id || 'anonymous'
  return <CustomerSupportChatContent key={identityKey} user={user} loading={loading} />
}

function CustomerSupportChatContent({ user, loading }) {
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const [conversation, setConversation] = useState(null)
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const [loadedUserId, setLoadedUserId] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const messagesRef = useRef(null)
  const hidden = loading || pathname.startsWith('/admin') || pathname === '/signin' || pathname === '/messages' || user?.isAdmin
  const isOpen = open && !hidden
  const loadingChat = Boolean(isOpen && user && loadedUserId !== user.id)

  useEffect(() => {
    if (!isOpen || !user || user.isAdmin) return undefined

    let active = true
    async function refreshChat() {
      try {
        const payload = await chatRequest('/messages')
        if (!active) return
        setConversation(payload.conversation)
        setMessages(Array.isArray(payload.messages) ? payload.messages : [])
        setError('')
        if (payload.conversation?.customerUnread) {
          await chatRequestWithCsrf(`/messages/${encodeURIComponent(payload.conversation.id)}/read`, 'PATCH')
        }
      } catch (requestError) {
        console.error('Unable to load customer support messages', requestError)
        if (active) setError(requestError.message)
      } finally {
        if (active) setLoadedUserId(user.id)
      }
    }

    refreshChat()
    const intervalId = window.setInterval(refreshChat, 15000)
    return () => {
      active = false
      window.clearInterval(intervalId)
    }
  }, [isOpen, user])

  useEffect(() => {
    const container = messagesRef.current
    if (container && isOpen) container.scrollTop = container.scrollHeight
  }, [messages, isOpen])

  async function sendMessage(event) {
    event.preventDefault()
    const message = draft.trim()
    if (!message || sending) return

    setSending(true)
    setError('')
    try {
      const path = conversation?.id ? `/messages/${encodeURIComponent(conversation.id)}` : '/messages'
      const payload = await chatRequestWithCsrf(path, 'POST', {
        message,
        ...(!conversation?.id ? { newConversation: true } : {}),
      })
      setConversation(payload.conversation)
      setMessages((current) => [...current, payload.message].slice(-100))
      setDraft('')
    } catch (requestError) {
      console.error('Unable to send customer support message', requestError)
      setError(requestError.message)
    } finally {
      setSending(false)
    }
  }

  if (hidden) return null

  return (
    <div className={`customer-support-widget${isOpen ? ' is-open' : ''}`}>
      {isOpen && (
        <section className="customer-support-panel" role="dialog" aria-label="Customer support chat">
          <header className="customer-support-header">
            <span className="customer-support-icon" aria-hidden="true">✉</span>
            <div>
              <strong>Klaus Support</strong>
              <small>{user ? 'Send us a message' : 'Customer enquiries and support'}</small>
            </div>
            {user && <Link className="customer-support-inbox-link" to="/messages" onClick={() => setOpen(false)}>Inbox</Link>}
            <button type="button" aria-label="Close support chat" onClick={() => setOpen(false)}>×</button>
          </header>

          {!user ? (
            <div className="customer-support-signin">
              <span aria-hidden="true">▤</span>
              <strong>Sign in to chat with us</strong>
              <p>Your conversation will be saved to your Klaus Apparel account.</p>
              <Link to="/signin" onClick={() => setOpen(false)}>Sign in with Google</Link>
            </div>
          ) : (
            <>
              {conversation?.status === 'resolved' && (
                <p className="customer-support-resolved">This conversation was resolved. Send a message to reopen it.</p>
              )}
              <div className="customer-support-messages" ref={messagesRef} role="log" aria-live="polite">
                {loadingChat && !messages.length ? (
                  <p className="customer-support-empty" role="status">Loading your conversation…</p>
                ) : messages.length ? (
                  messages.map((message) => (
                    <article
                      className={`customer-support-message${message.senderRole === 'customer' ? ' from-customer' : ' from-support'}`}
                      key={message.id}
                    >
                      <p>{message.body}</p>
                      <time dateTime={message.createdAt}>{messageTime(message.createdAt)}</time>
                    </article>
                  ))
                ) : (
                  <p className="customer-support-empty">Send us a message and our team will get back to you here.</p>
                )}
              </div>
              {error && <p className="customer-support-error" role="alert">{error}</p>}
              <form className="customer-support-compose" onSubmit={sendMessage}>
                <textarea
                  aria-label="Your message"
                  placeholder="Type your message..."
                  value={draft}
                  maxLength={2000}
                  rows="2"
                  onChange={(event) => setDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && !event.shiftKey) {
                      event.preventDefault()
                      event.currentTarget.form.requestSubmit()
                    }
                  }}
                />
                <button type="submit" aria-label="Send message" disabled={sending || !draft.trim()}>
                  {sending ? '…' : '➤'}
                </button>
              </form>
            </>
          )}
        </section>
      )}
      <button
        type="button"
        className="customer-support-toggle"
        aria-label={isOpen ? 'Close customer support chat' : 'Open customer support chat'}
        aria-expanded={isOpen}
        onClick={() => {
          if (!isOpen) setLoadedUserId('')
          setOpen(!isOpen)
        }}
      >
        <span aria-hidden="true">{isOpen ? '×' : '✉'}</span>
        <span>Support</span>
      </button>
    </div>
  )
}
