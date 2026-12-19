import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IssuesPage } from '../pages/IssuesPage';
import { issuesApi } from '../services/issues';
import { projectsApi } from '../services/projects';
import { teamApi } from '../services/team';
import { authApi } from '../services/auth';
import { TOKEN_KEY } from '../services/api';
import type { CurrentUser, Issue, Page, Project, TeamMember } from '../types';
import { emptyPage, renderWithProviders } from './utils';

vi.mock('../services/issues', () => ({
  issuesApi: {
    list: vi.fn(),
    get: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
  },
}));
vi.mock('../services/projects', () => ({
  projectsApi: {
    list: vi.fn(),
    get: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
  },
}));
vi.mock('../services/team', () => ({
  teamApi: {
    list: vi.fn(),
    add: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    tasks: vi.fn(),
  },
}));
vi.mock('../services/auth', () => ({
  authApi: {
    login: vi.fn(),
    register: vi.fn(),
    me: vi.fn(),
  },
}));

const adminUser: CurrentUser = {
  id: 1,
  email: 'maya@acme.io',
  full_name: 'Maya Chen',
  avatar_color: '#4F8CFF',
  role: 'admin',
  job_title: 'Engineering Lead',
  organization: { id: 1, name: 'Acme Labs', slug: 'acme-labs' },
};

const project: Project = {
  id: 7,
  name: 'Atlas Commerce',
  key: 'ATL',
  description: '',
  status: 'active',
  start_date: null,
  end_date: null,
  created_at: '2026-01-01T10:00:00',
  updated_at: '2026-01-01T10:00:00',
  creator: { id: 1, email: 'maya@acme.io', full_name: 'Maya Chen', avatar_color: '#4F8CFF' },
  members: [],
  total_issues: 2,
  completed_issues: 0,
  open_issues: 2,
  progress: 0,
};

const member: TeamMember = {
  id: 3,
  user_id: 3,
  full_name: 'Aisha Rahman',
  email: 'aisha@acme.io',
  avatar_color: '#F59E0B',
  role: 'developer',
  job_title: 'Backend Engineer',
  joined_at: '2026-01-01T10:00:00',
  workload: { assigned_total: 0, todo: 0, in_progress: 0, in_review: 0, done: 0, open: 0, completion_rate: 0 },
};

const issueOne: Issue = {
  id: 101,
  key: 'ATL-101',
  title: 'Checkout crash on Safari',
  description: '',
  type: 'bug',
  priority: 'urgent',
  status: 'todo',
  project: { id: 7, name: 'Atlas Commerce', key: 'ATL' },
  assignee: null,
  reporter: adminUser,
  sprint: null,
  created_at: '2026-01-02T10:00:00',
  updated_at: '2026-01-02T10:00:00',
  due_date: null,
  completed_at: null,
};

const issueTwo: Issue = {
  ...issueOne,
  id: 102,
  key: 'ATL-102',
  title: 'Add saved search filters',
  type: 'feature',
  priority: 'high',
};

function issuesPage(items: Issue[] = [issueOne, issueTwo]): Page<Issue> {
  return emptyPage<Issue>({ items, total: items.length, page: 1, page_size: 10, pages: items.length > 0 ? 1 : 0 });
}

describe('IssuesPage', () => {
  beforeEach(() => {
    localStorage.setItem(TOKEN_KEY, 'test-token');
    vi.mocked(authApi.me).mockResolvedValue(adminUser);
    vi.mocked(projectsApi.list).mockResolvedValue(emptyPage<Project>({ items: [project], total: 1 }));
    vi.mocked(teamApi.list).mockResolvedValue([member]);
    vi.mocked(issuesApi.list).mockResolvedValue(issuesPage());
    vi.mocked(issuesApi.remove).mockResolvedValue(undefined);
  });

  it('loads issues with URL filters and refetches when a filter changes', async () => {
    const user = userEvent.setup();
    renderWithProviders(<IssuesPage />, { route: '/issues?status=todo', path: '/issues' });

    expect(await screen.findByText('Checkout crash on Safari')).toBeInTheDocument();
    expect(screen.getByText('Add saved search filters')).toBeInTheDocument();
    expect(issuesApi.list).toHaveBeenCalledWith(
      expect.objectContaining({ page: 1, page_size: 10, status: 'todo' }),
    );

    await waitFor(() => expect(screen.getByLabelText('Filter by priority')).toBeInTheDocument());
    await user.selectOptions(screen.getByLabelText('Filter by priority'), 'high');

    await waitFor(() =>
      expect(issuesApi.list).toHaveBeenLastCalledWith(
        expect.objectContaining({ status: 'todo', priority: 'high', page: 1 }),
      ),
    );
  });

  it('finds issues through the search box and shows a filtered empty state', async () => {
    vi.mocked(issuesApi.list).mockImplementation(async (filters = {}) => {
      if (filters.search === 'nothing-matches') {
        return emptyPage<Issue>({ total: 0, pages: 0 });
      }
      return issuesPage();
    });
    const user = userEvent.setup();
    renderWithProviders(<IssuesPage />, { route: '/issues', path: '/issues' });

    await screen.findByText('Checkout crash on Safari');
    await user.type(screen.getByLabelText('Search issues'), 'nothing-matches');

    await waitFor(
      () => expect(issuesApi.list).toHaveBeenLastCalledWith(expect.objectContaining({ search: 'nothing-matches', page: 1 })),
      { timeout: 2000 },
    );
    expect(await screen.findByText('No issues match these filters')).toBeInTheDocument();

    const clearButtons = screen.getAllByRole('button', { name: 'Clear filters' });
    await user.click(clearButtons[clearButtons.length - 1]);
    expect(await screen.findByText('Checkout crash on Safari')).toBeInTheDocument();
    await waitFor(() => expect(issuesApi.list).toHaveBeenLastCalledWith(expect.not.objectContaining({ search: 'nothing-matches' })));
  });

  it('deletes an issue after confirmation and reloads the list', async () => {
    const user = userEvent.setup();
    renderWithProviders(<IssuesPage />, { route: '/issues', path: '/issues' });

    await screen.findByText('Checkout crash on Safari');
    const deleteButton = await screen.findByRole('button', { name: 'Delete ATL-101' });
    await waitFor(() => expect(deleteButton).toBeEnabled());
    await user.click(deleteButton);

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Delete ATL-101?')).toBeInTheDocument();
    const callsBefore = vi.mocked(issuesApi.list).mock.calls.length;

    await user.click(within(dialog).getByRole('button', { name: 'Delete issue' }));

    await waitFor(() => expect(issuesApi.remove).toHaveBeenCalledWith(101));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(vi.mocked(issuesApi.list).mock.calls.length).toBeGreaterThan(callsBefore));
  });
});
