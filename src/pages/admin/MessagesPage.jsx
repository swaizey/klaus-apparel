import { useOutletContext } from 'react-router-dom'
import MessageInbox from './MessageInbox.jsx'

export default function MessagesPage() {
  const { onUnreadCountChange } = useOutletContext()
  return <MessageInbox onUnreadCountChange={onUnreadCountChange} />
}
