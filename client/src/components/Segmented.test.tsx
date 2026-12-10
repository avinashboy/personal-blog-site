import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Segmented } from './Segmented.tsx';

const options = [{ value: 'write', label: 'Write' }, { value: 'preview', label: 'Preview' }] as const;

describe('Segmented', () => {
  it('marks only the chosen option as pressed, inside a labelled group', () => {
    const html = renderToStaticMarkup(<Segmented label="View" options={options} value="preview" onChange={() => {}} className="view-toggle" />);
    expect(html).toContain('class="seg view-toggle" role="group" aria-label="View"');
    expect(html).toContain('aria-pressed="false">Write</button>');
    expect(html).toContain('aria-pressed="true">Preview</button>');
  });
});
