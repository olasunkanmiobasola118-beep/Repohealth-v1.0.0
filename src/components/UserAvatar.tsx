import { useEffect, useState } from 'react';

export function getUserInitials(name?: string | null, email?: string | null): string {
  const source = (name || '').trim() || (email || '').split('@')[0] || 'RH';
  const parts = source.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

interface UserAvatarProps {
  src?: string | null;
  name?: string | null;
  email?: string | null;
  sizeClass?: string;
  textSizeClass?: string;
}

export function UserAvatar({
  src,
  name,
  email,
  sizeClass = 'w-7 h-7',
  textSizeClass = 'text-[11px]',
}: UserAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [src]);

  const cleanSrc = typeof src === 'string' && src.trim() ? src.trim() : null;
  const displayName = (name || '').trim() || (email || '').split('@')[0] || 'User';
  const initials = getUserInitials(name, email);

  if (cleanSrc && !imgFailed) {
    return (
      <img
        src={cleanSrc}
        alt={displayName}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${sizeClass} rounded-full object-cover border border-[#E4E4E7] dark:border-[#2B2B34] shrink-0 bg-[#F4F4F5] dark:bg-[#1E293B]`}
      />
    );
  }

  return (
    <div
      aria-label={displayName}
      title={displayName}
      className={`${sizeClass} rounded-full bg-[#1B4332] dark:bg-[#165B43] text-white font-display ${textSizeClass} font-semibold flex items-center justify-center shrink-0 select-none`}
    >
      {initials}
    </div>
  );
}
