import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/utils/cn';

export type Crumb = {
  label: string;
  to?: string;
};

export function Breadcrumbs({ items, className }: { items: Crumb[]; className?: string }) {
  if (!items.length) return null;
  return (
    <nav aria-label="Breadcrumb" className={cn('mb-3 flex flex-wrap items-center gap-1 font-display text-sm', className)}>
      {items.map((item, i) => {
        const last = i === items.length - 1;
        return (
          <span key={`${item.label}-${i}`} className="inline-flex items-center gap-1">
            {i > 0 && <ChevronRight className="h-3.5 w-3.5 text-white/30" aria-hidden />}
            {item.to && !last ? (
              <Link to={item.to} className="text-liga-blue hover:underline">
                {item.label}
              </Link>
            ) : (
              <span className={last ? 'text-white/80' : 'text-white/50'}>{item.label}</span>
            )}
          </span>
        );
      })}
    </nav>
  );
}
