import { Check } from 'lucide-react';
import { cn } from '@/utils/cn';

export type WizardStep = {
  id: string;
  label: string;
};

export function WizardSteps({
  steps,
  current,
  onStepClick,
}: {
  steps: WizardStep[];
  current: number;
  onStepClick?: (index: number) => void;
}) {
  return (
    <ol className="mb-6 flex flex-wrap gap-2">
      {steps.map((step, i) => {
        const done = i < current;
        const active = i === current;
        const clickable = !!onStepClick && i < current;
        return (
          <li key={step.id}>
            <button
              type="button"
              disabled={!clickable}
              onClick={() => clickable && onStepClick?.(i)}
              className={cn(
                'inline-flex items-center gap-2 rounded-full px-3 py-1.5 font-display text-xs font-semibold transition',
                active && 'bg-liga-blue text-white',
                done && 'bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/30',
                !active && !done && 'bg-white/5 text-white/45',
                clickable && 'cursor-pointer hover:bg-emerald-500/30',
              )}
            >
              <span
                className={cn(
                  'flex h-5 w-5 items-center justify-center rounded-full text-[10px]',
                  active ? 'bg-white/20' : done ? 'bg-emerald-500 text-white' : 'bg-white/10',
                )}
              >
                {done ? <Check className="h-3 w-3" /> : i + 1}
              </span>
              {step.label}
            </button>
          </li>
        );
      })}
    </ol>
  );
}
