import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../../utils/format';

interface PaginationProps {
  page: number;
  pages: number;
  total: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  itemLabel?: string;
  className?: string;
}

function pageWindow(page: number, pages: number): Array<number | '…'> {
  if (pages <= 7) return Array.from({ length: pages }, (_, index) => index + 1);
  const result: Array<number | '…'> = [1];
  const start = Math.max(2, page - 1);
  const end = Math.min(pages - 1, page + 1);
  if (start > 2) result.push('…');
  for (let value = start; value <= end; value += 1) result.push(value);
  if (end < pages - 1) result.push('…');
  result.push(pages);
  return result;
}

export function Pagination({ page, pages, total, pageSize, onPageChange, itemLabel = 'results', className }: PaginationProps) {
  if (total === 0 || pages <= 0) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);

  return (
    <div className={cn('flex flex-col items-center justify-between gap-3 pt-2 sm:flex-row', className)}>
      <p className="text-xs text-slate-400">
        Showing <span className="font-medium text-slate-200">{from}</span>–
        <span className="font-medium text-slate-200">{to}</span> of{' '}
        <span className="font-medium text-slate-200">{total}</span> {itemLabel}
      </p>
      {pages > 1 && (
        <nav className="flex items-center gap-1" aria-label="Pagination">
          <button
            type="button"
            className="icon-button h-8 w-8"
            onClick={() => onPageChange(page - 1)}
            disabled={page <= 1}
            aria-label="Previous page"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          {pageWindow(page, pages).map((item, index) =>
            item === '…' ? (
              <span key={`gap-${index}`} className="px-1.5 text-xs text-slate-500" aria-hidden="true">
                …
              </span>
            ) : (
              <button
                key={item}
                type="button"
                onClick={() => onPageChange(item)}
                aria-current={item === page ? 'page' : undefined}
                aria-label={`Page ${item}`}
                className={cn(
                  'h-8 min-w-8 rounded-lg px-2 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric/60',
                  item === page
                    ? 'bg-gradient-to-r from-electric-500 to-violet-500 text-white shadow-glow'
                    : 'text-slate-400 hover:bg-white/[0.06] hover:text-slate-100',
                )}
              >
                {item}
              </button>
            ),
          )}
          <button
            type="button"
            className="icon-button h-8 w-8"
            onClick={() => onPageChange(page + 1)}
            disabled={page >= pages}
            aria-label="Next page"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </nav>
      )}
    </div>
  );
}
