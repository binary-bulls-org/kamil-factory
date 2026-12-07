export default function PageHeader({ glyph, title, lead, actions, children }) {
  return (
    <header className="page-header">
      <div className="page-header__text">
        {glyph && (
          <span className="page-header__glyph" aria-hidden="true">
            {glyph}
          </span>
        )}
        <h1>{title}</h1>
        {lead && <p className="page-header__lead">{lead}</p>}
        {children}
      </div>
      {actions && <div className="page-header__actions">{actions}</div>}
    </header>
  );
}
