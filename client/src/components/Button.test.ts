import { describe, expect, it } from 'vitest';
import { buttonClass } from './Button.tsx';

describe('buttonClass', () => {
  it('builds the shared button classes', () => {
    expect(buttonClass({})).toBe('btn');
    expect(buttonClass({ variant: 'primary', block: true })).toBe('btn btn-primary btn-block');
    expect(buttonClass({ variant: 'danger' }, 'btn-new')).toBe('btn btn-danger btn-new');
  });
});
