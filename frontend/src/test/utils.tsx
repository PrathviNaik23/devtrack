import type { ReactElement } from 'react';
import { render, type RenderOptions } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import type { Page } from '../types';

export function emptyPage<T>(overrides: Partial<Page<T>> = {}): Page<T> {
  return { items: [], total: 0, page: 1, page_size: 10, pages: 0, ...overrides };
}

interface ProviderOptions extends Omit<RenderOptions, 'wrapper'> {
  route?: string;
  path?: string;
  extraRoutes?: ReactElement;
}

/**
 * Render a page inside a MemoryRouter, ToastProvider and AuthProvider.
 * By default the component is mounted at `/` so tests can focus on the page itself.
 */
export function renderWithProviders(ui: ReactElement, options: ProviderOptions = {}) {
  const { route = '/', path = '*', extraRoutes, ...renderOptions } = options;
  return render(
    <MemoryRouter initialEntries={[route]}>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route path={path} element={ui} />
            {extraRoutes}
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </MemoryRouter>,
    renderOptions,
  );
}
