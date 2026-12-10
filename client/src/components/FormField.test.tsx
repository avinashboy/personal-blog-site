import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { FormField } from './FormField.tsx';

describe('FormField', () => {
  it('labels the input and links its hint', () => {
    const html = renderToStaticMarkup(<FormField id="username" label="Username" hint="3–30 characters" />);
    expect(html).toContain('<label class="label" for="username">Username</label>');
    expect(html).toContain('aria-describedby="username-hint"');
    expect(html).not.toContain('aria-invalid');
    expect(html).not.toContain('field-error');
  });

  it('marks the input invalid and shows its own error, read before the hint', () => {
    const html = renderToStaticMarkup(<FormField id="username" label="Username" hint="hint" error="This username is taken" />);
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('aria-describedby="username-err username-hint"');
    expect(html).toMatch(/<div class="field-error" id="username-err">.*This username is taken<\/div>/);
  });
});
