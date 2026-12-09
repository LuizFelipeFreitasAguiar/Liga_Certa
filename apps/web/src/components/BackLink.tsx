import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { cn } from '@/utils/cn';

export function BackLink({
  to,
  label = 'Voltar',
  className,
}: {
  to: string;
  label?: string;
  className?: string;
}) {
  return (
    <Link
      to={to}
      className={cn(
        'mb-4 inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2 font-display text-sm text-white/85 transition hover:bg-white/10 hover:text-white',
        className,
      )}
    >
      <ArrowLeft className="h-4 w-4 text-liga-blue" />
      {label}
    </Link>
  );
}
