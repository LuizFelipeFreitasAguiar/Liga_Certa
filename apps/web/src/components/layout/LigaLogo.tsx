import { Link } from 'react-router-dom';
import { cn } from '@/utils/cn';

interface LigaLogoProps {
  className?: string;
  imageClassName?: string;
  showText?: boolean;
  textClassName?: string;
  to?: string;
}

export function LigaLogo({
  className,
  imageClassName,
  showText = false,
  textClassName,
  to = '/',
}: LigaLogoProps) {
  const content = (
    <>
      <img
        src="/logo.png"
        alt={showText ? '' : 'Liga Certa'}
        className={cn(
          'h-10 w-auto bg-transparent object-contain object-left drop-shadow-[0_2px_10px_rgba(7,147,255,0.28)] sm:h-12',
          imageClassName,
        )}
      />
      {showText && (
        <span className={cn('font-display text-xl font-semibold tracking-tight text-white', textClassName)}>
          Liga Certa
        </span>
      )}
    </>
  );
  return (
    <Link to={to} className={cn('inline-flex items-center gap-3', className)}>
      {content}
    </Link>
  );
}
