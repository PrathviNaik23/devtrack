import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route } from 'react-router-dom';
import { LoginPage } from '../pages/LoginPage';
import { authApi } from '../services/auth';
import { TOKEN_KEY } from '../services/api';
import { renderWithProviders } from './utils';
import type { CurrentUser, TokenResponse } from '../types';

vi.mock('../services/auth', () => ({
  authApi: {
    login: vi.fn(),
    register: vi.fn(),
    me: vi.fn(),
  },
}));

const demoUser: CurrentUser = {
  id: 1,
  email: 'demo@devtrack.dev',
  full_name: 'Maya Chen',
  avatar_color: '#4F8CFF',
  role: 'admin',
  job_title: 'Engineering Lead',
  organization: { id: 1, name: 'DevTrack Labs', slug: 'devtrack-labs' },
};

const demoResponse: TokenResponse = {
  access_token: 'demo-token',
  token_type: 'bearer',
  user: demoUser,
};

function renderLogin() {
  return renderWithProviders(<LoginPage />, {
    route: '/login',
    path: '/login',
    extraRoutes: <Route path="/dashboard" element={<div>Dashboard destination</div>} />,
  });
}

describe('LoginPage', () => {
  it('shows validation messages and does not call the API for an empty form', async () => {
    const user = userEvent.setup();
    renderLogin();

    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText('Enter your email address.')).toBeInTheDocument();
    expect(screen.getByText('Enter your password.')).toBeInTheDocument();
    expect(authApi.login).not.toHaveBeenCalled();
  });

  it('signs in with the demo account and navigates to the dashboard', async () => {
    vi.mocked(authApi.login).mockResolvedValue(demoResponse);
    const user = userEvent.setup();
    renderLogin();

    await user.click(screen.getByRole('button', { name: /open the demo workspace/i }));

    expect(await screen.findByText('Dashboard destination')).toBeInTheDocument();
    expect(authApi.login).toHaveBeenCalledWith({ email: 'demo@devtrack.dev', password: 'Demo123!' });
    expect(localStorage.getItem(TOKEN_KEY)).toBe('demo-token');
  });

  it('shows the API error when credentials are rejected', async () => {
    vi.mocked(authApi.login).mockRejectedValue({
      isAxiosError: true,
      response: { status: 401, data: { detail: 'Incorrect email or password.' } },
    });
    const user = userEvent.setup();
    renderLogin();

    await user.type(screen.getByLabelText('Email address'), 'person@acme.io');
    await user.type(screen.getByLabelText('Password'), 'WrongPass123!');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Incorrect email or password.');
    await waitFor(() => expect(authApi.login).toHaveBeenCalledTimes(1));
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
  });
});
