// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { RenderErrorPage } from './RenderError.tsx';

function Broken(): never {
  throw new Error('secret detail at render');
}

afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

describe('RenderErrorPage', () => {
  it('a screen that throws while drawing shows the plain message and a link home, never the error', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const router = createMemoryRouter([{ path: '*', element: <Broken />, errorElement: <RenderErrorPage /> }]);
    const host = document.body.appendChild(document.createElement('div'));
    await act(async () => createRoot(host).render(<RouterProvider router={router} />));
    expect(host.querySelector('h1')?.textContent).toBe('Something went wrong');
    expect(host.querySelector('a')?.getAttribute('href')).toBe('/');
    expect(host.textContent).not.toContain('secret detail');
    expect(consoleError).toHaveBeenCalledWith('A screen failed while drawing', expect.objectContaining({ message: 'secret detail at render' }));
  });
});
