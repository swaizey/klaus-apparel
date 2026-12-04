import { useCallback, useEffect, useRef, useState } from 'react'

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

function initials(name = '') {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0] || '').join('').toUpperCase() || 'U'
}

function inboxTime(value) {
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

export default function MessageInbox({ onUnreadCountChange }) {
  const [conversations, setConversations] = useState([])
  const [stats, setStats] = useState({ totalMessages: 0, conversations: 0, unread: 0, resolved: 0 })
  const [selectedId, setSelectedId] = useState('')
  const [thread, setThread] = useState(null)
  const [loadedThreadId, setLoadedThreadId] = useState('')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [draft, setDraft] = useState('')
  const [loadingInbox, setLoadingInbox] = useState(true)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [mobileInboxOpen, setMobileInboxOpen] = useState(() => window.matchMedia('(max-width: 820px)').matches)
  const messagesRef = useRef(null)
  const effectiveSelectedId = conversations.some((conversation) => conversation.id === selectedId)
    ? selectedId
    : conversations[0]?.id || ''
  const selectedThread = thread?.conversation.id === effectiveSelectedId ? thread : null
  const loadingThread = Boolean(effectiveSelectedId && loadedThreadId !== effectiveSelectedId)

  const refreshInbox = useCallback(async () => {
    const payload = await messageRequest('/admin/messages')
    setConversations(Array.isArray(payload.conversations) ? payload.conversations : [])
    const nextStats = payload.stats || { totalMessages: 0, conversations: 0, unread: 0, resolved: 0 }
    setStats(nextStats)
    onUnreadCountChange(nextStats.unread)
  }, [onUnreadCountChange])

  useEffect(() => {
    let active = true
    async function loadInbox() {
      try {
        const payload = await messageRequest('/admin/messages')
        if (!active) return
        setConversations(Array.isArray(payload.conversations) ? payload.conversations : [])
        const nextStats = payload.stats || { totalMessages: 0, conversations: 0, unread: 0, resolved: 0 }
        setStats(nextStats)
        onUnreadCountChange(nextStats.unread)
        setError('')
      } catch (requestError) {
        console.error('Unable to load the admin message inbox', requestError)
        if (active) setError(requestError.message)
      } finally {
        if (active) setLoadingInbox(false)
      }
    }

    loadInbox()
    const intervalId = window.setInterval(loadInbox, 15000)
    return () => {
      active = false
      window.clearInterval(intervalId)
    }
  }, [onUnreadCountChange])

  useEffect(() => {
    if (!effectiveSelectedId) return undefined

    let active = true
    async function loadThread() {
      try {
        const payload = await messageRequest(`/admin/messages/${encodeURIComponent(effectiveSelectedId)}`)
        if (!active) return
        setThread(payload)
        if (payload.conversation?.adminUnread) {
          await messageRequestWithCsrf(`/admin/messages/${encodeURIComponent(effectiveSelectedId)}/read`, 'PATCH')
          if (active) {
            await refreshInbox()
          }
        }
        setError('')
      } catch (requestError) {
        console.error('Unable to load the selected conversation', requestError)
        if (active) setError(requestError.message)
      } finally {
        if (active) setLoadedThreadId(effectiveSelectedId)
      }
    }

    loadThread()
    const intervalId = window.setInterval(loadThread, 15000)
    return () => {
      active = false
      window.clearInterval(intervalId)
    }
  }, [effectiveSelectedId, refreshInbox])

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

  useEffect(() => {
    if (messagesRef.current && thread?.conversation.id === effectiveSelectedId) {
      messagesRef.current.scrollTop = messagesRef.current.scrollHeight
    }
  }, [thread?.conversation.id, thread?.messages, effectiveSelectedId])

  const searchTerm = search.trim().toLowerCase()
  const filteredConversations = conversations.filter((conversation) => {
    if (filter === 'open' && conversation.status !== 'open') return false
    if (filter === 'resolved' && conversation.status !== 'resolved') return false
    if (filter === 'unread' && !conversation.adminUnread) return false
    if (!searchTerm) return true
    return [
      conversation.customer.name,
      conversation.customer.email,
      conversation.subject,
      conversation.lastMessage,
    ].join(' ').toLowerCase().includes(searchTerm)
  })

  async function sendReply(event) {
    event.preventDefault()
    const message = draft.trim()
    if (!message || !effectiveSelectedId || sending) return

    setSending(true)
    setError('')
    try {
      await messageRequestWithCsrf(
        `/admin/messages/${encodeURIComponent(effectiveSelectedId)}/reply`,
        'POST',
        { message },
      )
      setDraft('')
      await Promise.all([refreshInbox(), loadSelectedThread()])
    } catch (requestError) {
      console.error('Unable to send the admin message', requestError)
      setError(requestError.message)
    } finally {
      setSending(false)
    }
  }

  async function loadSelectedThread() {
    if (!effectiveSelectedId) return
    const payload = await messageRequest(`/admin/messages/${encodeURIComponent(effectiveSelectedId)}`)
    setThread(payload)
  }

  async function updateStatus(status) {
    if (!effectiveSelectedId) return
    setError('')
    try {
      await messageRequestWithCsrf(
        `/admin/messages/${encodeURIComponent(effectiveSelectedId)}/status`,
        'PATCH',
        { status },
      )
      await Promise.all([refreshInbox(), loadSelectedThread()])
    } catch (requestError) {
      console.error('Unable to update conversation status', requestError)
      setError(requestError.message)
    }
  }

  async function deleteConversation() {
    if (!effectiveSelectedId || !window.confirm(`Permanently delete the conversation with ${selectedThread?.conversation.customer.name || 'this customer'}?`)) return
    setError('')
    try {
      await messageRequestWithCsrf(`/admin/messages/${encodeURIComponent(effectiveSelectedId)}`, 'DELETE')
      setThread(null)
      setLoadedThreadId('')
      setConversations((current) => current.filter((conversation) => conversation.id !== effectiveSelectedId))
      setSelectedId(conversations.find((conversation) => conversation.id !== effectiveSelectedId)?.id || '')
      await refreshInbox()
    } catch (requestError) {
      console.error('Unable to delete the conversation', requestError)
      setError(requestError.message)
    }
  }

  return (
    <div className="admin-messages-page">
      <section className="admin-stat-grid admin-message-stats" aria-label="Message summary">
        <article className="admin-stat-card stat-message-total">
          <span className="admin-stat-icon" aria-hidden="true">✉</span>
          <div><strong>{stats.totalMessages}</strong><span>Total Messages</span><small>Customer enquiries and replies</small></div>
          <span className="admin-stat-spark spark-green" aria-hidden="true" />
        </article>
        <article className="admin-stat-card stat-message-unread">
          <span className="admin-stat-icon" aria-hidden="true">●</span>
          <div><strong>{stats.unread}</strong><span>Unread</span><small>Need a reply</small></div>
          <span className="admin-stat-spark spark-gold" aria-hidden="true" />
        </article>
        <article className="admin-stat-card stat-message-resolved">
          <span className="admin-stat-icon" aria-hidden="true">✓</span>
          <div><strong>{stats.resolved}</strong><span>Resolved</span><small>Closed conversations</small></div>
          <span className="admin-stat-spark spark-green" aria-hidden="true" />
        </article>
        <article className="admin-stat-card stat-message-support">
          <span className="admin-stat-icon" aria-hidden="true">◉</span>
          <div><strong>Inbox</strong><span>Customer Support</span><small>Reply to customer chats</small></div>
          <span className="admin-stat-spark spark-gold" aria-hidden="true" />
        </article>
      </section>

      <div className="admin-messages-layout">
        {mobileInboxOpen && <button className="admin-messages-backdrop" type="button" aria-label="Close message inbox" onClick={() => setMobileInboxOpen(false)} />}
        <aside className={`admin-panel admin-messages-inbox${mobileInboxOpen ? ' is-open' : ''}`} aria-label="Message inbox">
          <header className="admin-message-inbox-heading">
            <h2><span aria-hidden="true">●</span> Messages ({stats.conversations})</h2>
            <button type="button" className="admin-message-drawer-close" aria-label="Close message inbox" onClick={() => setMobileInboxOpen(false)}>×</button>
          </header>
          <div className="admin-message-inbox-controls">
            <label className="admin-order-search">
              <span aria-hidden="true">⌕</span>
              <input
                type="search"
                aria-label="Search messages"
                placeholder="Search messages..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
            <label className="admin-message-filter">
              <select aria-label="Filter conversations" value={filter} onChange={(event) => setFilter(event.target.value)}>
                <option value="all">All messages</option>
                <option value="unread">Unread</option>
                <option value="open">Open</option>
                <option value="resolved">Resolved</option>
              </select>
            </label>
          </div>
          <div className="admin-message-list">
            {loadingInbox && !conversations.length ? (
              <p className="admin-message-list-empty" role="status">Loading messages…</p>
            ) : filteredConversations.length ? (
              filteredConversations.map((conversation) => (
                <button
                  type="button"
                  key={conversation.id}
                  className={`admin-message-list-item${effectiveSelectedId === conversation.id ? ' is-selected' : ''}`}
                  aria-current={effectiveSelectedId === conversation.id ? 'true' : undefined}
                  onClick={() => {
                    setSelectedId(conversation.id)
                    setMobileInboxOpen(false)
                  }}
                >
                  {conversation.customer.picture
                    ? <img className="admin-message-avatar" src={conversation.customer.picture} alt="" />
                    : <span className="admin-message-avatar">{initials(conversation.customer.name)}</span>}
                  <span className="admin-message-list-copy">
                    <strong>{conversation.customer.name}</strong>
                    <small>{conversation.subject} · {conversation.lastMessage}</small>
                  </span>
                  <span className="admin-message-list-meta">
                    <time dateTime={conversation.lastMessageAt}>{inboxTime(conversation.lastMessageAt)}</time>
                    {conversation.adminUnread && <span className="admin-message-unread-dot" aria-label="Unread message" />}
                    <span className={`admin-message-status-dot${conversation.status === 'resolved' ? ' is-resolved' : ''}`} aria-hidden="true" />
                  </span>
                </button>
              ))
            ) : (
              <p className="admin-message-list-empty">{search || filter !== 'all' ? 'No conversations match this filter.' : 'No customer messages yet.'}</p>
            )}
          </div>
        </aside>

        <section className="admin-panel admin-messages-thread" aria-label="Selected conversation">
          {selectedThread?.conversation ? (
            <>
              <header className="admin-message-thread-heading">
                <button
                  type="button"
                  className="admin-message-inbox-toggle"
                  aria-label="Open message inbox"
                  onClick={() => setMobileInboxOpen(true)}
                >
                  ☰
                </button>
                {selectedThread.conversation.customer.picture
                  ? <img className="admin-message-avatar" src={selectedThread.conversation.customer.picture} alt="" />
                  : <span className="admin-message-avatar">{initials(selectedThread.conversation.customer.name)}</span>}
                <div className="admin-message-thread-customer">
                  <strong>{selectedThread.conversation.customer.name}</strong>
                  <span>{selectedThread.conversation.customer.email}</span>
                </div>
                <div className="admin-message-thread-actions">
                  <span className={`admin-message-status-label${selectedThread.conversation.status === 'resolved' ? ' is-resolved' : ''}`}>
                    {selectedThread.conversation.status === 'resolved' ? 'Resolved' : 'Open'}
                  </span>
                  <button
                    type="button"
                    className="admin-message-resolve-button"
                    onClick={() => updateStatus(selectedThread.conversation.status === 'resolved' ? 'open' : 'resolved')}
                  >
                    {selectedThread.conversation.status === 'resolved' ? 'Reopen' : 'Resolve'}
                  </button>
                  <button type="button" className="admin-message-delete-button" aria-label="Delete conversation" onClick={deleteConversation}>⌫</button>
                </div>
              </header>
              {error && <p className="admin-message-error" role="alert">{error}</p>}
              <div className="admin-message-thread-body" ref={messagesRef} role="log" aria-live="polite">
                {loadingThread && !selectedThread.messages?.length ? (
                  <p className="admin-message-thread-empty" role="status">Loading conversation…</p>
                ) : selectedThread.messages?.length ? (
                  selectedThread.messages.map((message) => (
                    <article
                      className={`admin-message-bubble${message.senderRole === 'admin' ? ' from-admin' : ' from-customer'}`}
                      key={message.id}
                    >
                      <p>{message.body}</p>
                      <time dateTime={message.createdAt}>{messageDateTime(message.createdAt)}</time>
                    </article>
                  ))
                ) : (
                  <p className="admin-message-thread-empty">This conversation has no messages yet.</p>
                )}
              </div>
              <form className="admin-message-compose" onSubmit={sendReply}>
                <textarea
                  aria-label="Reply to customer"
                  placeholder="Type your reply..."
                  value={draft}
                  maxLength={2000}
                  rows="1"
                  onChange={(event) => setDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && !event.shiftKey) {
                      event.preventDefault()
                      event.currentTarget.form.requestSubmit()
                    }
                  }}
                />
                <button type="submit" aria-label="Send reply" disabled={sending || !draft.trim()}>
                  {sending ? '…' : '➤'}
                </button>
              </form>
            </>
          ) : (
            <div className="admin-message-thread-empty-state">
              <span aria-hidden="true">✉</span>
              <strong>{loadingThread ? 'Loading conversation…' : 'Select a conversation'}</strong>
              <p>Customer messages and your replies will appear here.</p>
              {error && <p className="admin-message-error" role="alert">{error}</p>}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
