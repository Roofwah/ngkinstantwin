import '../campaigns/coopers.css';

export default function CoopersEntryShell({ children }) {
  return (
    <div className="coopers-page">
      <div className="coopers-page__scrim" aria-hidden />
      <div className="coopers-container">
        <div className="coopers-card">
          {children}
        </div>
      </div>
    </div>
  );
}
