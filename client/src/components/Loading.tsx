// Loading state: grey skeleton lines in place of a list, announced by its label. See .skeleton.
export function Loading({ label, rows = 4 }: { label: string; rows?: number }) {
  return (
    <div role="status" aria-label={label}>
      {Array.from({ length: rows }, (_, i) => <span key={i} className="skeleton" />)}
    </div>
  );
}
