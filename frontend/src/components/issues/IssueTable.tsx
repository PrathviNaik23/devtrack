import { CalendarDays, Pencil, Trash2, XCircle } from 'lucide-react';
import type { Issue } from '../../types';
import { cn, formatDateOnly, isOverdue } from '../../utils/format';
import { Avatar } from '../ui/Avatar';
import { PriorityBadge, StatusBadge, TypeIcon } from '../ui/Badge';
import { Skeleton } from '../ui/States';

interface IssueTableProps {
  issues: Issue[];
  loading?: boolean;
  onEdit?: (issue: Issue) => void;
  onDelete?: (issue: Issue) => void;
  canDelete?: (issue: Issue) => boolean;
  onRemove?: (issue: Issue) => void;
  removingId?: number | null;
  skeletonRows?: number;
}

export function IssueTable({ issues, loading = false, onEdit, onDelete, canDelete, onRemove, removingId, skeletonRows = 6 }: IssueTableProps) {
  const hasActions = Boolean(onEdit || onDelete || onRemove);

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[860px] border-collapse text-left">
        <thead>
          <tr className="border-b border-white/[0.07] text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-500">
            <th scope="col" className="px-4 py-3 font-semibold sm:px-5">Issue</th>
            <th scope="col" className="px-4 py-3 font-semibold">Project</th>
            <th scope="col" className="px-4 py-3 font-semibold">Status</th>
            <th scope="col" className="px-4 py-3 font-semibold">Priority</th>
            <th scope="col" className="px-4 py-3 font-semibold">Assignee</th>
            <th scope="col" className="px-4 py-3 font-semibold">Due</th>
            {hasActions && (
              <th scope="col" className="px-4 py-3 text-right font-semibold sm:px-5">
                <span className="sr-only">Actions</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody className="divide-y divide-white/[0.05]">
          {loading
            ? Array.from({ length: skeletonRows }).map((_, index) => (
                <tr key={`skeleton-${index}`}>
                  <td className="px-4 py-4 sm:px-5">
                    <div className="flex items-center gap-3">
                      <Skeleton className="h-8 w-8 shrink-0 rounded-lg" />
                      <div className="flex-1 space-y-1.5">
                        <Skeleton className="h-3.5 w-48" />
                        <Skeleton className="h-2.5 w-16" />
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-4"><Skeleton className="h-3.5 w-20" /></td>
                  <td className="px-4 py-4"><Skeleton className="h-5 w-20 rounded-full" /></td>
                  <td className="px-4 py-4"><Skeleton className="h-5 w-16 rounded-full" /></td>
                  <td className="px-4 py-4"><Skeleton className="h-6 w-24" /></td>
                  <td className="px-4 py-4"><Skeleton className="h-3.5 w-16" /></td>
                  {hasActions && <td className="px-4 py-4 sm:px-5"><Skeleton className="ml-auto h-7 w-14" /></td>}
                </tr>
              ))
            : issues.map((issue) => {
                const clickable = Boolean(onEdit);
                const overdue = isOverdue(issue.due_date, issue.status);
                return (
                  <tr
                    key={issue.id}
                    className={cn('group transition hover:bg-white/[0.03]', clickable && 'cursor-pointer')}
                    onClick={clickable ? () => onEdit?.(issue) : undefined}
                    onKeyDown={
                      clickable
                        ? (event) => {
                            if (event.key === 'Enter' || event.key === ' ') {
                              event.preventDefault();
                              onEdit?.(issue);
                            }
                          }
                        : undefined
                    }
                    tabIndex={clickable ? 0 : undefined}
                    aria-label={clickable ? `Edit issue ${issue.key}` : undefined}
                  >
                    <td className="max-w-[360px] px-4 py-3.5 sm:px-5">
                      <div className="flex items-start gap-3">
                        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.07] bg-white/[0.04] text-slate-300">
                          <TypeIcon type={issue.type} />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-100 group-hover:text-white" title={issue.title}>
                            {issue.title}
                          </p>
                          <p className="mt-0.5 font-mono text-[11px] text-slate-500">{issue.key}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="inline-flex items-center gap-2 text-xs text-slate-300">
                        <span className="rounded-md border border-white/[0.08] bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-300">
                          {issue.project.key}
                        </span>
                        <span className="hidden max-w-[140px] truncate xl:inline">{issue.project.name}</span>
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={issue.status} />
                    </td>
                    <td className="px-4 py-3.5">
                      <PriorityBadge priority={issue.priority} />
                    </td>
                    <td className="px-4 py-3.5">
                      {issue.assignee ? (
                        <span className="flex items-center gap-2">
                          <Avatar user={issue.assignee} size="xs" />
                          <span className="max-w-[120px] truncate text-xs text-slate-300">{issue.assignee.full_name}</span>
                        </span>
                      ) : (
                        <span className="text-xs italic text-slate-500">Unassigned</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <span className={cn('inline-flex items-center gap-1.5 text-xs', overdue ? 'font-medium text-rose-300' : issue.due_date ? 'text-slate-300' : 'text-slate-600')}>
                        <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                        {formatDateOnly(issue.due_date)}
                        {overdue && <span className="text-[10px]">Overdue</span>}
                      </span>
                    </td>
                    {hasActions && (
                      <td className="px-4 py-3.5 sm:px-5">
                        <div className="flex items-center justify-end gap-1">
                          {onEdit && (
                            <button
                              type="button"
                              className="icon-button h-8 w-8"
                              title="Edit issue"
                              aria-label={`Edit ${issue.key}`}
                              onClick={(event) => {
                                event.stopPropagation();
                                onEdit(issue);
                              }}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {onRemove && (
                            <button
                              type="button"
                              className="icon-button h-8 w-8 hover:border-amber-400/30 hover:bg-amber-400/10 hover:text-amber-300"
                              title="Remove from sprint"
                              aria-label={`Remove ${issue.key} from sprint`}
                              disabled={removingId === issue.id}
                              onClick={(event) => {
                                event.stopPropagation();
                                onRemove(issue);
                              }}
                            >
                              <XCircle className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {onDelete && (!canDelete || canDelete(issue)) && (
                            <button
                              type="button"
                              className="icon-button h-8 w-8 hover:border-rose-400/30 hover:bg-rose-400/10 hover:text-rose-300"
                              title="Delete issue"
                              aria-label={`Delete ${issue.key}`}
                              onClick={(event) => {
                                event.stopPropagation();
                                onDelete(issue);
                              }}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
        </tbody>
      </table>
    </div>
  );
}
