import { BadgeCheck } from 'lucide-react';

interface AvatarWithBadgeProps {
  name: string;
  photoURL?: string;
  blueBadge?: boolean;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES = {
  sm: { box: 'w-8 h-8 text-xs', badge: 'w-3.5 h-3.5 -bottom-0.5 -right-0.5' },
  md: { box: 'w-11 h-11 text-sm', badge: 'w-4 h-4 -bottom-0.5 -right-0.5' },
  lg: { box: 'w-16 h-16 text-xl', badge: 'w-5 h-5 bottom-0 right-0' },
  xl: { box: 'w-24 h-24 text-2xl', badge: 'w-7 h-7 bottom-0.5 right-0.5' },
};

export function AvatarWithBadge({
  name,
  photoURL,
  blueBadge = false,
  size = 'md',
  className = '',
}: AvatarWithBadgeProps) {
  const initials = (name || 'DR')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0] || '')
    .join('')
    .toUpperCase() || 'DR';

  const cfg = SIZE_CLASSES[size];

  return (
    <div className={`relative inline-flex shrink-0 ${className}`}>
      {photoURL ? (
        <img
          src={photoURL}
          alt={name}
          className={`${cfg.box} rounded-full object-cover border-2 border-white/80 shadow-sm bg-[#EBF3FC]`}
        />
      ) : (
        <div
          className={`${cfg.box} rounded-full bg-gradient-to-br from-[#0A2351] to-[#1557B0] text-white font-extrabold flex items-center justify-center border-2 border-white/80 shadow-sm select-none`}
          aria-label={name}
        >
          {initials}
        </div>
      )}

      {blueBadge && (
        <span
          title="Compte vérifié DR BALO MÉDECINE"
          aria-label="Badge bleu vérifié"
          className={`absolute ${cfg.badge} rounded-full bg-white flex items-center justify-center shadow-sm`}
        >
          <BadgeCheck className="w-full h-full text-[#1D9BF0] fill-[#1D9BF0] stroke-white stroke-[2]" />
        </span>
      )}
    </div>
  );
}
