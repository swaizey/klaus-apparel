import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import SiteHeader from '../SiteHeader.jsx'
import messagesFabric from '../assets/fabrics/feem_d90675f3ab554_IMG-20261202-WA0123.png'
import { useAuth } from '../contexts/useAuth.js'

async function messageRequest(path, options = {}) {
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
  if (!response.ok) throw new Error(payload.error || 'The messaging request failed.')
  return payload
}

async function messageRequestWithCsrf(path, method, data = {}) {
  const challenge = await messageRequest('/auth/csrf')
  return messageRequest(path, {
    method,
    body: JSON.stringify({ ...data, csrfToken: challenge.csrfToken }),
  })
}

function messageTime(value) {
  const date = new Date(value)
  const now = new Date()
  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit' })
  }
  return date.toLocaleDateString('en-NG', { month: 'short', day: 'numeric' })
}

function messageDateTime(value) {
  return new Date(value).toLocaleString('en-NG', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export default function Messages({ cartCount = 0 }) {
  const { user, loading } = useAuth()
  const identityKey = loading ? 'auth-loading' : user?.id || 'anonymous'
  return <MessagesContent key={identityKey} cartCount={cartCount} user={user} loading={loading} />
}

function MessagesContent({ cartCount, user, loading }) {
  const userId = user?.id
  const isAdmin = Boolean(user?.isAdmin)
  const [conversations, setConversations] = useState([])
  const [stats, setStats] = useState({ conversations: 0, unread: 0 })
  const [selectedId, setSelectedId] = useState('')
  const [thread, setThread] = useState(null)
  const [loadedThreadId, setLoadedThreadId] = useState('')
  const [search, setSearch] = useState('')
  const [draft, setDraft] = useState('')
  const [subject, setSubject] = useState('')
  const [newConversation, setNewConversation] = useState(false)
  const [loadingInbox, setLoadingInbox] = useState(true)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [mobileInboxOpen, setMobileInboxOpen] = useState(() => window.matchMedia('(max-width: 760px)').matches)
  const messagesRef = useRef(null)
  const selectedThread = thread?.conversation.id === selectedId ? thread : null
  const loadingThread = Boolean(selectedId && loadedThreadId !== selectedId)

  const refreshInbox = useCallback(async () => {
    const payload = await messageRequest('/messages')
    const nextConversations = Array.isArray(payload.conversations) ? payload.conversations : []
    setConversations(nextConversations)
    setStats(payload.stats || { conversations: nextConversations.length, unread: 0 })
    if (!selectedId && !newConversation && nextConversations[0]) {
      setSelectedId(nextConversations[0].id)
    }
  }, [newConversation, selectedId])

  useEffect(() => {
    if (loading || !userId || isAdmin) return undefined

    let active = true
    async function loadInbox() {
      try {
        const payload = await messageRequest('/messages')
        if (!active) return
        const nextConversations = Array.isArray(payload.conversations) ? payload.conversations : []
        setConversations(nextConversations)
        setStats(payload.stats || { conversations: nextConversations.length, unread: 0 })
        if (!newConversation) {
          setSelectedId((current) => current || nextConversations[0]?.id || '')
        }
        setError('')
      } catch (requestError) {
        console.error('Unable to load customer messages', requestError)
        if (active) setError(requestError.message)
      } finally {
        if (active) setLoadingInbox(false)
      }
    }

    loadInbox()
    const intervalId = window.setInterval(loadInbox, 20000)
    return () => {
      active = false
      window.clearInterval(intervalId)
    }
  }, [isAdmin, loading, newConversation, userId])

  useEffect(() => {
    if (loading || !userId || isAdmin || !selectedId || newConversation) return undefined

    let active = true
    async function loadThread() {
      try {
        const payload = await messageRequest(`/messages/${encodeURIComponent(selectedId)}`)
        if (!active) return
        setThread(payload)
        setConversations(Array.isArray(payload.conversations) ? payload.conversations : [])
        setStats(payload.stats || { conversations: payload.conversations?.length || 0, unread: 0 })
        setError('')
        if (payload.conversation?.customerUnread) {
          await messageRequestWithCsrf(`/messages/${encodeURIComponent(selectedId)}/read`, 'PATCH')
          if (active) {
            setConversations((current) => current.map((conversation) => (
              conversation.id === selectedId ? { ...conversation, customerUnread: false } : conversation
            )))
            setStats((current) => ({ ...current, unread: Math.max(0, current.unread - 1) }))
          }
        }
      } catch (requestError) {
        console.error('Unable to load the selected customer conversation', requestError)
        if (active) setError(requestError.message)
      } finally {
        if (active) setLoadedThreadId(selectedId)
      }
    }

    loadThread()
    const intervalId = window.setInterval(loadThread, 15000)
    return () => {
      active = false
      window.clearInterval(intervalId)
    }
  }, [isAdmin, loading, newConversation, selectedId, userId])

  useEffect(() => {
    if (messagesRef.current && thread?.conversation.id === selectedId) {
      messagesRef.current.scrollTop = messagesRef.current.scrollHeight
    }
  }, [selectedId, thread?.conversation.id, thread?.messages])

  useEffect(() => {
    if (!mobileInboxOpen) return undefined
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setMobileInboxOpen(false)
    }
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [mobileInboxOpen])

  const searchTerm = search.trim().toLowerCase()
  const filteredConversations = conversations.filter((conversation) => (
    !searchTerm
    || `${conversation.subject} ${conversation.lastMessage}`.toLowerCase().includes(searchTerm)
  ))

  function startNewConversation() {
    setSelectedId('')
    setThread(null)
    setNewConversation(true)
    setSubject('')
    setDraft('')
    setError('')
    setMobileInboxOpen(false)
  }

  function selectConversation(conversationId) {
    setSelectedId(conversationId)
    setNewConversation(false)
    setDraft('')
    setError('')
    setMobileInboxOpen(false)
  }

  async function sendMessage(event) {
    event.preventDefault()
    const message = draft.trim()
    if (!message || sending || (!newConversation && !selectedId)) return

    setSending(true)
    setError('')
    try {
      const payload = newConversation
        ? await messageRequestWithCsrf('/messages', 'POST', {
          message,
          subject: subject.trim(),
          newConversation: true,
        })
        : await messageRequestWithCsrf(`/messages/${encodeURIComponent(selectedId)}`, 'POST', { message })
      setDraft('')
      if (newConversation) {
        setNewConversation(false)
        setSubject(payload.conversation.subject)
        setSelectedId(payload.conversation.id)
        setThread({ conversation: payload.conversation, messages: [payload.message] })
        setLoadedThreadId(payload.conversation.id)
      } else {
        setThread((current) => ({
          conversation: payload.conversation,
          messages: [...(current?.conversation.id === selectedId ? current.messages : []), payload.message].slice(-100),
        }))
      }
      await refreshInbox()
    } catch (requestError) {
      console.error('Unable to send the customer message', requestError)
      setError(requestError.message)
    } finally {
      setSending(false)
    }
  }

  const bannerStyle = {
    backgroundImage: `linear-gradient(90deg, rgba(5, 48, 31, .97), rgba(5, 48, 31, .78) 48%, rgba(5, 48, 31, .28)), url("${messagesFabric}")`,
  }

  return (
    <div className="customer-messages-page">
      <SiteHeader cartCount={cartCount} activePage="messages" />
      <section className="customer-messages-banner" style={bannerStyle}>
        <div>
          <span>WE ARE HERE TO HELP</span>
          <h1>Messages</h1>
          <p>Get in touch with the Klaus Apparel team and keep every conversation in one place.</p>
        </div>
      </section>

      <main className="customer-messages-main">
        {loading || (user && !user.isAdmin && loadingInbox) ? (
          <div className="customer-messages-access" role="status">Loading your messages…</div>
        ) : !user || user.isAdmin ? (
          <section className="customer-messages-access">
            <span className="customer-messages-access-icon" aria-hidden="true">✉</span>
            <h2>{user?.isAdmin ? 'Customer inbox' : 'Sign in to view your messages'}</h2>
            <p>{user?.isAdmin
              ? 'Customer conversations are available from the admin message dashboard.'
              : 'Your support conversations are private to your Klaus Apparel account.'}</p>
            {user?.isAdmin
              ? <Link to="/admin">Open admin dashboard</Link>
              : <Link to="/signin">Sign in with Google</Link>}
          </section>
        ) : (
          <>
            <div className="customer-messages-heading">
              <div>
                <span>YOUR ACCOUNT</span>
                <h2>Your Messages <small>({stats.conversations})</small></h2>
              </div>
              <button type="button" className="customer-messages-new-button" onClick={startNewConversation}>
                <span aria-hidden="true">+</span> New Message
              </button>
            </div>
            {error && <p className="customer-messages-error" role="alert">{error}</p>}
            <div className="customer-messages-layout">
              {mobileInboxOpen && (
                <button
                  type="button"
                  className="customer-messages-backdrop"
                  aria-label="Close conversation list"
                  onClick={() => setMobileInboxOpen(false)}
                />
              )}
              <aside className={`customer-messages-inbox${mobileInboxOpen ? ' is-open' : ''}`} aria-label="Your conversations">
                <div className="customer-messages-inbox-heading">
                  <div>
                    <strong>Your Messages</strong>
                    <span>{stats.conversations} {stats.conversations === 1 ? 'conversation' : 'conversations'}</span>
                  </div>
                  <button type="button" className="customer-messages-drawer-close" aria-label="Close messages list" onClick={() => setMobileInboxOpen(false)}>×</button>
                </div>
                <label className="customer-messages-search">
                  <span aria-hidden="true">⌕</span>
                  <input
                    type="search"
                    placeholder="Search conversations"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                  />
                </label>
                <div className="customer-messages-list">
                  {filteredConversations.map((conversation) => (
                    <button
                      type="button"
                      key={conversation.id}
                      className={`customer-messages-list-item${selectedId === conversation.id && !newConversation ? ' is-selected' : ''}`}
                      onClick={() => selectConversation(conversation.id)}
                    >
                      <span className="customer-messages-avatar" aria-hidden="true">K</span>
                      <span className="customer-messages-list-copy">
                        <strong>{conversation.subject || 'Klaus Support'}</strong>
                        <small>{conversation.lastMessage || 'Start a conversation with our team'}</small>
                      </span>
                      <span className="customer-messages-list-meta">
                        <time dateTime={conversation.lastMessageAt}>{messageTime(conversation.lastMessageAt)}</time>
                        {conversation.customerUnread && <span className="customer-messages-unread" aria-label="Unread reply" />}
                      </span>
                    </button>
                  ))}
                  {!filteredConversations.length && (
                    <p className="customer-messages-list-empty">
                      {loadingInbox ? 'Loading conversations…' : search ? 'No conversations match your search.' : 'No conversations yet. Start a new message to contact us.'}
                    </p>
                  )}
                </div>
                <div className="customer-messages-help-card">
                  <strong>Need help?</strong>
                  <p>Our team is here to answer questions about fabrics and orders.</p>
                  <button type="button" onClick={startNewConversation}>Contact support <span aria-hidden="true">→</span></button>
                </div>
              </aside>

              <section className="customer-messages-thread" aria-label="Selected conversation">
                {newConversation ? (
                  <>
                    <header className="customer-messages-thread-heading">
                      <button type="button" className="customer-messages-inbox-toggle" aria-label="Open conversation list" onClick={() => setMobileInboxOpen(true)}>☰</button>
                      <span className="customer-messages-avatar">K</span>
                      <div>
                        <strong>Klaus Support</strong>
                        <small>We usually reply within one business day</small>
                      </div>
                    </header>
                    <div className="customer-messages-new-intro">
                      <span className="customer-messages-avatar">K</span>
                      <h3>How can we help?</h3>
                      <p>Send our team a message and we’ll get back to you as soon as possible.</p>
                    </div>
                  </>
                ) : selectedThread ? (
                  <>
                    <header className="customer-messages-thread-heading">
                      <button type="button" className="customer-messages-inbox-toggle" aria-label="Open conversation list" onClick={() => setMobileInboxOpen(true)}>☰</button>
                      <span className="customer-messages-avatar">K</span>
                      <div>
                        <strong>Klaus Support</strong>
                        <small>{selectedThread.conversation.subject}</small>
                      </div>
                      <span className="customer-messages-online"><i /> Support team</span>
                    </header>
                    <div className="customer-messages-thread-body" ref={messagesRef} role="log" aria-live="polite">
                      <div className="customer-messages-date-divider"><span>{messageDateTime(selectedThread.messages[0]?.createdAt || selectedThread.conversation.createdAt)}</span></div>
                      {selectedThread.messages.map((message) => (
                        <article
                          className={`customer-messages-bubble${message.senderRole === 'customer' ? ' from-customer' : ' from-support'}`}
                          key={message.id}
                        >
                          {message.senderRole === 'admin' && <strong>{message.senderName || 'Klaus Support'}</strong>}
                          <p>{message.body}</p>
                          <time dateTime={message.createdAt}>{messageTime(message.createdAt)}</time>
                        </article>
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="customer-messages-thread-empty">
                    <button type="button" className="customer-messages-inbox-toggle" aria-label="Open conversation list" onClick={() => setMobileInboxOpen(true)}>☰</button>
                    <span aria-hidden="true">✉</span>
                    <h3>{loadingThread ? 'Loading conversation…' : 'Your conversations start here'}</h3>
                    <p>{loadingThread ? 'Please wait while we load your messages.' : 'Choose a conversation or start a new message with our support team.'}</p>
                    {!loadingThread && <button type="button" onClick={startNewConversation}>Start a conversation</button>}
                  </div>
                )}

                {(newConversation || selectedThread) && (
                  <form className="customer-messages-compose" onSubmit={sendMessage}>
                    {newConversation && (
                      <label className="customer-messages-subject">
                        <span>Subject <small>(optional)</small></span>
                        <input
                          type="text"
                          value={subject}
                          maxLength={80}
                          placeholder="e.g. Order update or fabric question"
                          onChange={(event) => setSubject(event.target.value)}
                        />
                      </label>
                    )}
                    <div className="customer-messages-compose-row">
                      <textarea
                        aria-label="Your message"
                        placeholder="Write your message..."
                        value={draft}
                        maxLength={2000}
                        rows="2"
                        onChange={(event) => setDraft(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
                            event.preventDefault()
                            event.currentTarget.form.requestSubmit()
                          }
                        }}
                      />
                      <button type="submit" disabled={sending || !draft.trim()} aria-label="Send message">
                        {sending ? '…' : <span aria-hidden="true">➤</span>}
                      </button>
                    </div>
                    <small className="customer-messages-compose-hint">Press Ctrl + Enter to send</small>
                  </form>
                )}
              </section>
            </div>
          </>
        )}
      </main>
    </div>
  )
}
