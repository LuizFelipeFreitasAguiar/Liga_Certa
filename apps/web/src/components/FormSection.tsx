import { cn } from '@/utils/cn';

export function FormSection({
  title,
  description,
  children,
  className,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn('space-y-4 rounded-2xl border border-white/10 bg-liga-panel/50 p-5 sm:p-6', className)}>
      <header>
        <h2 className="font-display text-lg font-semibold text-white">{title}</h2>
        {description && <p className="mt-1 font-display text-sm text-white/55">{description}</p>}
      </header>
      {children}
    </section>
  );
}
