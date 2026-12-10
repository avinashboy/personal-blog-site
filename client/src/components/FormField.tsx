// Form field: label, input, its own error under the field, and an optional hint, wired up for screen readers.
import type { InputHTMLAttributes, ReactNode } from 'react';
import { AlertIcon } from './Alert.tsx';

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id' | 'className'> {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  /** Shown at the end of the label row, e.g. a "Forgot password?" link. */
  labelAside?: ReactNode;
}

export function FormField({ id, label, hint, error, labelAside, ...input }: Props) {
  const describedBy = [error && `${id}-err`, hint && `${id}-hint`].filter(Boolean).join(' ') || undefined;
  const labelEl = <label className="label" htmlFor={id}>{label}</label>;
  return (
    <div className="field">
      {labelAside ? <div className="label-row">{labelEl}{labelAside}</div> : labelEl}
      <input className="input" id={id} name={id} aria-invalid={error ? true : undefined} aria-describedby={describedBy} {...input} />
      {error && <FieldError id={`${id}-err`}>{error}</FieldError>}
      {hint && <div className="hint" id={`${id}-hint`}>{hint}</div>}
    </div>
  );
}

/** A field's own error, under the field, with an icon. */
export function FieldError({ id, children }: { id: string; children: ReactNode }) {
  return <div className="field-error" id={id}><AlertIcon />{children}</div>;
}
