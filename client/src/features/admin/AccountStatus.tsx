// An account's status as a glyph plus a word, never colour: ✓ Active, ⃠ Suspended. See .status.
export function AccountStatus({ suspended }: { suspended: boolean }) {
  return (
    <span className="status">
      <svg className="status-glyph" viewBox="0 0 10 10" aria-hidden="true">
        {suspended ? (
          <>
            <circle cx="5" cy="5" r="4" fill="none" stroke="currentColor" strokeWidth="1.2" />
            <path d="M2.2 7.8l5.6-5.6" stroke="currentColor" strokeWidth="1.2" />
          </>
        ) : (
          <path d="M1.5 5.2l2.3 2.3L8.5 2.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
        )}
      </svg>
      {suspended ? 'Suspended' : 'Active'}
    </span>
  );
}
