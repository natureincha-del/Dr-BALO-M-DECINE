interface IllustrationProps {
  specialtyId: string;
  className?: string;
}

export function SpecialtyIllustration({ specialtyId, className = 'w-16 h-16' }: IllustrationProps) {
  switch (specialtyId) {
    case 'anesthesie-reanimation':
      return (
        <svg viewBox="0 0 80 80" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="14" width="68" height="52" rx="10" fill="#EBF3FC" />
          <rect x="14" y="22" width="38" height="26" rx="4" fill="#0A2351" />
          <path d="M18 35h7l3-7 4 14 4-10 3 3h9" stroke="#38BDF8" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="57" y="24" width="11" height="22" rx="2" fill="#FFFFFF" stroke="#1557B0" strokeWidth="1.5" />
          <rect x="59.5" y="28" width="6" height="4" rx="1" fill="#F96A1B" />
          <circle cx="62.5" cy="39" r="2.2" fill="#1557B0" />
          <rect x="24" y="51" width="18" height="4" rx="2" fill="#1557B0" />
          <rect x="14" y="56" width="52" height="5" rx="2.5" fill="#94A3B8" />
        </svg>
      );
    case 'pneumologie':
      return (
        <svg viewBox="0 0 80 80" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="10" width="68" height="60" rx="10" fill="#EFF6FF" />
          <path d="M40 16v20" stroke="#1557B0" strokeWidth="4" strokeLinecap="round" />
          <path d="M40 31c-6 0-10 4-13 9M40 31c6 0 10 4 13 9" stroke="#0A2351" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M35 28c-9 0-19 10-19 25 0 8 4 12 10 11 5-1 9-5 10-12 1-8 2-20-1-24Z" fill="#FB7185" stroke="#BE123C" strokeWidth="1.5" />
          <path d="M45 28c9 0 19 10 19 25 0 8-4 12-10 11-5-1-9-5-10-12-1-8-2-20 1-24Z" fill="#F43F5E" stroke="#BE123C" strokeWidth="1.5" />
          <path d="M27 40l-4 7M29 45l-3 8M53 40l4 7M51 45l3 8" stroke="#FFE4E6" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'gastro-enterologie':
      return (
        <svg viewBox="0 0 80 80" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="10" width="68" height="60" rx="10" fill="#FFF7ED" />
          <path d="M37 14v9c0 4 7 4 10 9 3 5 1 13-7 15-7 2-11-3-14 0" stroke="#C2410C" strokeWidth="5" strokeLinecap="round" fill="none" />
          <path d="M22 44c0-5 5-8 10-8h16c5 0 10 3 10 8v12c0 6-5 9-10 9h-2c-4 0-6-3-6-6v-6H34c-4 0-6 3-6 6v3c0 2-6 3-6-4V44Z" fill="#FB923C" stroke="#C2410C" strokeWidth="1.6" />
          <path d="M29 48c0-3 3-4 6-4h10c3 0 6 1 6 4v5c0 3-3 4-6 4H35c-3 0-6-1-6-4v-5Z" fill="#FDBA74" />
        </svg>
      );
    case 'hematologie':
      return (
        <svg viewBox="0 0 80 80" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="10" width="68" height="60" rx="10" fill="#FEF2F2" />
          <ellipse cx="29" cy="34" rx="13" ry="10" transform="rotate(-18 29 34)" fill="#DC2626" />
          <ellipse cx="29" cy="34" rx="6" ry="4" transform="rotate(-18 29 34)" fill="#991B1B" />
          <ellipse cx="52" cy="48" rx="13" ry="10" transform="rotate(14 52 48)" fill="#EF4444" />
          <ellipse cx="52" cy="48" rx="6" ry="4" transform="rotate(14 52 48)" fill="#B91C1C" />
          <ellipse cx="50" cy="24" rx="9" ry="6" transform="rotate(-24 50 24)" fill="#B91C1C" />
          <ellipse cx="27" cy="55" rx="8" ry="5.5" transform="rotate(20 27 55)" fill="#F87171" />
        </svg>
      );
    case 'cardiologie':
      return (
        <svg viewBox="0 0 80 80" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="10" width="68" height="60" rx="10" fill="#EFF6FF" />
          <path d="M35 16v12M43 14v14" stroke="#1D4ED8" strokeWidth="5" strokeLinecap="round" />
          <path d="M40 27c-6-6-16-2-16 8 0 12 16 22 18 29 3-8 16-18 16-29 0-9-11-14-18-8Z" fill="#DC2626" stroke="#7F1D1D" strokeWidth="1.6" />
          <path d="M29 41h7l3-6 4 11 3-5h7" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'maladies-infectieuses':
      return (
        <svg viewBox="0 0 80 80" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="10" width="68" height="60" rx="10" fill="#ECFDF5" />
          <circle cx="40" cy="40" r="14" fill="#0F766E" stroke="#134E4A" strokeWidth="1.6" />
          <path d="M40 16v10M40 54v10M16 40h10M54 40h10M23 23l7 7M50 50l7 7M57 23l-7 7M30 50l-7 7" stroke="#0D9488" strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="40" cy="15" r="3" fill="#F96A1B" />
          <circle cx="40" cy="65" r="3" fill="#F96A1B" />
          <circle cx="15" cy="40" r="3" fill="#1557B0" />
          <circle cx="65" cy="40" r="3" fill="#1557B0" />
          <circle cx="35" cy="36" r="2.5" fill="#99F6E4" />
          <circle cx="45" cy="43" r="3" fill="#5EEAD4" />
        </svg>
      );
    case 'anatomopathologie':
      return (
        <svg viewBox="0 0 80 80" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="10" width="68" height="60" rx="10" fill="#EBF3FC" />
          <path d="M44 18l8 5-12 20-8-5 12-20Z" fill="#0A2351" />
          <path d="M48 20l4-6" stroke="#1557B0" strokeWidth="4" strokeLinecap="round" />
          <path d="M35 42l12 2" stroke="#F96A1B" strokeWidth="3" strokeLinecap="round" />
          <path d="M46 27c11 4 14 21 3 31" stroke="#1557B0" strokeWidth="5" strokeLinecap="round" fill="none" />
          <rect x="20" y="56" width="40" height="6" rx="3" fill="#0A2351" />
        </svg>
      );
    case 'uro-nephrologie':
      return (
        <svg viewBox="0 0 80 80" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="10" width="68" height="60" rx="10" fill="#FFF7ED" />
          <path d="M34 38v24M46 38v24" stroke="#EAB308" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M32 23c-9-3-16 6-15 16 1 11 10 17 16 11 4-4 1-9-1-12-2-3 4-14 0-15Z" fill="#EA580C" stroke="#9A3412" strokeWidth="1.6" />
          <path d="M48 23c9-3 16 6 15 16-1 11-10 17-16 11-4-4-1-9 1-12 2-3-4-14 0-15Z" fill="#DC2626" stroke="#7F1D1D" strokeWidth="1.6" />
          <path d="M40 16v48" stroke="#1557B0" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 80 80" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="10" width="68" height="60" rx="10" fill="#EBF3FC" />
          <path d="M40 24v32M24 40h32" stroke="#1557B0" strokeWidth="6" strokeLinecap="round" />
        </svg>
      );
  }
}
