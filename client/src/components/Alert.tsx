// Notice (information) and Alert (something failed): icon plus words, never colour alone. See .notice/.alert.
import type { ReactNode } from 'react';

export function AlertIcon() {
  return (
    <svg className="icon" viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M8 4.5v4.5M8 10.5v1.5" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

/** `action` is the fix, as a button, shown after the message. */
export function Alert({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="alert" role="alert">
      <AlertIcon />
      <p>{children}</p>
      {action && <div className="msg-actions">{action}</div>}
    </div>
  );
}

export function Notice({ icon, children }: { icon?: ReactNode; children: ReactNode }) {
  return (
    <div className="notice" role="status">
      {icon}
      <p>{children}</p>
    </div>
  );
}
