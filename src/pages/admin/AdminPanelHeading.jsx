export default function AdminPanelHeading({ icon, children, action }) {
  return (
    <header className="admin-panel-heading">
      <h2><span aria-hidden="true">{icon}</span>{children}</h2>
      {action}
    </header>
  )
}
