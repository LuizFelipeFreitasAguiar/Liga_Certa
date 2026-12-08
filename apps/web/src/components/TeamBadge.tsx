import { cn } from '@/utils/cn';

type Props = {
  name: string;
  shortName?: string;
  shieldUrl?: string | null;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
};

const sizes = {
  sm: 'h-6 w-6 text-[10px]',
  md: 'h-8 w-8 text-xs',
  lg: 'h-10 w-10 text-sm',
};

export function TeamBadge({ name, shortName, shieldUrl, className, size = 'md' }: Props) {
  const initials = (shortName || name || '?').slice(0, 3).toUpperCase();
  return (
    <span className={cn('inline-flex items-center gap-2 min-w-0', className)}>
      {shieldUrl ? (
        <img
          src={shieldUrl}
          alt=""
          className={cn('shrink-0 rounded-full object-cover ring-1 ring-white/20', sizes[size])}
        />
      ) : (
        <span
          className={cn(
            'inline-flex shrink-0 items-center justify-center rounded-full bg-liga-blue/20 font-display font-bold text-liga-blue ring-1 ring-liga-blue/30',
            sizes[size],
          )}
        >
          {initials}
        </span>
      )}
      <span className="truncate font-display text-white">{name}</span>
    </span>
  );
}

type PickProps = {
  teams: Array<{ id: string; name: string; shortName?: string; shieldUrl?: string | null }>;
  value?: string;
  onChange: (id: string) => void;
  excludeId?: string;
  label?: string;
  error?: string;
};

export function TeamPicker({ teams, value, onChange, excludeId, label, error }: PickProps) {
  const options = teams.filter((t) => t.id !== excludeId);
  return (
    <div>
      {label && <p className="mb-2 font-display text-sm font-semibold text-white/80">{label}</p>}
      <div className="grid gap-2 sm:grid-cols-2">
        {options.map((t) => {
          const active = value === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onChange(t.id)}
              className={cn(
                'flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition',
                active
                  ? 'border-liga-blue bg-liga-blue/20 ring-1 ring-liga-blue/40'
                  : 'border-white/10 bg-black/20 hover:bg-white/10',
              )}
            >
              <TeamBadge name={t.name} shortName={t.shortName} shieldUrl={t.shieldUrl} size="sm" />
            </button>
          );
        })}
      </div>
      {error && <p className="mt-2 text-sm text-red-400">{error}</p>}
      {!options.length && (
        <p className="font-display text-sm text-amber-300">Nenhum time disponível para esta seleção.</p>
      )}
    </div>
  );
}
