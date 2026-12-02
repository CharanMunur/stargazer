import { STAR_COLOR, STAR_PATH } from '@/lib/starIcon';

interface StarIconProps {
  size?: number;
  className?: string;
}

export function StarIcon({ size = 24, className }: StarIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d={STAR_PATH} fill={STAR_COLOR} />
    </svg>
  );
}
