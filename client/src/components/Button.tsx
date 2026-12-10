// Shared buttons: one look for <button> and for links styled as buttons (see .btn in styles/app.css).
import type { ButtonHTMLAttributes } from 'react';
import { Link, type LinkProps } from 'react-router';

type Variant = 'default' | 'primary' | 'plain' | 'danger';

interface Look {
  variant?: Variant;
  block?: boolean;
}

export function buttonClass({ variant = 'default', block = false }: Look, extra?: string): string {
  return ['btn', variant !== 'default' && `btn-${variant}`, block && 'btn-block', extra].filter(Boolean).join(' ');
}

export function Button({ variant, block, className, type = 'button', ...rest }: Look & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type={type} className={buttonClass({ variant, block }, className)} {...rest} />;
}

export function ButtonLink({ variant, block, className, ...rest }: Look & LinkProps) {
  return <Link className={buttonClass({ variant, block }, className)} {...rest} />;
}
