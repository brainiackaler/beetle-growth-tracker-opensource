import './loading.css';

export default function LoadingIndicator({ label, className = '' }) {
  return (
    <span className={`loading-indicator ${className}`} role="status" aria-label={label}>
      <span className="loading-ring" aria-hidden="true" />
      <span className="loading-sr-only">{label}</span>
    </span>
  );
}

export function LoadingSkeleton({ label }) {
  return (
    <div className="loading-skeleton" role="status" aria-label={label}>
      <span className="loading-sr-only">{label}</span>
      <span className="loading-skeleton-line" aria-hidden="true" />
      <span className="loading-skeleton-line" aria-hidden="true" />
      <span className="loading-skeleton-line" aria-hidden="true" />
    </div>
  );
}

export function PendingLabel({ pending, label, children }) {
  if (!pending) return children;
  return (
    <span className="pending-label">
      <span className="pending-label-size" aria-hidden="true">{children}</span>
      <span className="loading-ring" aria-hidden="true" />
      <span className="loading-sr-only">{label}</span>
    </span>
  );
}
