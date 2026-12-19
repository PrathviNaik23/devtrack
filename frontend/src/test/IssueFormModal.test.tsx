import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ToastProvider } from '../context/ToastContext';
import { IssueFormModal } from '../components/issues/IssueFormModal';
import { issuesApi } from '../services/issues';
import { projectsApi } from '../services/projects';
import { teamApi } from '../services/team';
import type { Issue, Page, Project, TeamMember } from '../types';
import { emptyPage } from './utils';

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
  total_issues: 0,
  completed_issues: 0,
  open_issues: 0,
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

const createdIssue: Issue = {
  id: 101,
  key: 'ATL-101',
  title: 'Checkout button is unresponsive',
  description: 'Reproduction steps',
  type: 'bug',
  priority: 'high',
  status: 'todo',
  project: { id: 7, name: 'Atlas Commerce', key: 'ATL' },
  assignee: null,
  reporter: { id: 1, email: 'maya@acme.io', full_name: 'Maya Chen', avatar_color: '#4F8CFF' },
  sprint: null,
  created_at: '2026-01-02T10:00:00',
  updated_at: '2026-01-02T10:00:00',
  due_date: null,
  completed_at: null,
};

describe('IssueFormModal', () => {
  it('validates the title before calling the API', async () => {
    vi.mocked(projectsApi.list).mockResolvedValue(emptyPage<Project>({ items: [project], total: 1 }) as Page<Project>);
    vi.mocked(teamApi.list).mockResolvedValue([member]);
    const user = userEvent.setup();

    render(
      <ToastProvider>
        <IssueFormModal open onClose={vi.fn()} defaultProjectId={project.id} onSaved={vi.fn()} />
      </ToastProvider>,
    );

    await waitFor(() => expect(projectsApi.list).toHaveBeenCalled());
    await user.click(screen.getByRole('button', { name: 'Create issue' }));

    expect(await screen.findByText('Use at least 3 characters for the title.')).toBeInTheDocument();
    expect(issuesApi.create).not.toHaveBeenCalled();
  });

  it('creates an issue with the selected project, type, priority and assignee', async () => {
    vi.mocked(projectsApi.list).mockResolvedValue(
      emptyPage<Project>({ items: [project], total: 1 }) as Page<Project>,
    );
    vi.mocked(teamApi.list).mockResolvedValue([member]);
    vi.mocked(issuesApi.create).mockResolvedValue(createdIssue);
    const onSaved = vi.fn();
    const onClose = vi.fn();
    const user = userEvent.setup();

    render(
      <ToastProvider>
        <IssueFormModal open onClose={onClose} defaultProjectId={project.id} onSaved={onSaved} />
      </ToastProvider>,
    );

    // Wait for the reference data effect to fill the project and assignee selects.
    await waitFor(() => expect(screen.getByLabelText('Assignee')).toHaveValue(''));
    expect(screen.getByLabelText('Project')).toHaveValue('7');

    await user.type(screen.getByLabelText('Title'), 'Checkout button is unresponsive');
    await user.type(screen.getByLabelText('Description'), 'Reproduction steps');
    await user.selectOptions(screen.getByLabelText('Type'), 'bug');
    await user.selectOptions(screen.getByLabelText('Priority'), 'high');
    await user.selectOptions(screen.getByLabelText('Assignee'), '3');
    await user.click(screen.getByRole('button', { name: 'Create issue' }));

    await waitFor(() => expect(issuesApi.create).toHaveBeenCalledTimes(1));
    expect(issuesApi.create).toHaveBeenCalledWith({
      title: 'Checkout button is unresponsive',
      description: 'Reproduction steps',
      type: 'bug',
      priority: 'high',
      status: 'todo',
      project_id: 7,
      assignee_id: 3,
      due_date: null,
    });
    expect(onSaved).toHaveBeenCalledWith(createdIssue);
    expect(onClose).toHaveBeenCalled();
  });

  it('shows the backend error and keeps the modal open when creation fails', async () => {
    vi.mocked(projectsApi.list).mockResolvedValue(
      emptyPage<Project>({ items: [project], total: 1 }) as Page<Project>,
    );
    vi.mocked(teamApi.list).mockResolvedValue([member]);
    vi.mocked(issuesApi.create).mockRejectedValue({
      isAxiosError: true,
      response: { status: 400, data: { detail: 'The assignee must be a member of this organization.' } },
    });
    const onClose = vi.fn();
    const user = userEvent.setup();

    render(
      <ToastProvider>
        <IssueFormModal open onClose={onClose} defaultProjectId={project.id} onSaved={vi.fn()} />
      </ToastProvider>,
    );

    await waitFor(() => expect(screen.getByLabelText('Project')).toHaveValue('7'));
    await user.type(screen.getByLabelText('Title'), 'A perfectly valid title');
    await user.click(screen.getByRole('button', { name: 'Create issue' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('The assignee must be a member of this organization.');
    expect(onClose).not.toHaveBeenCalled();
  });
});
