import React from 'react';

/**
 * Plain white/neutral default avatar (inline SVG) used when a user
 * has not uploaded a profile picture. Never shows a random person's photo.
 */
export const DEFAULT_AVATAR_SVG = `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ccircle cx='50' cy='50' r='50' fill='%23f1f5f9'/%3E%3Ccircle cx='50' cy='38' r='18' fill='%23cbd5e1'/%3E%3Cellipse cx='50' cy='85' rx='28' ry='20' fill='%23cbd5e1'/%3E%3C/svg%3E`;

// Unsplash "random person" photos that were previously used as defaults.
// Any user whose stored avatar is one of these gets reset to the neutral default.
const BAD_DEFAULT_AVATARS = [
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb',
  'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde',
];

/**
 * Returns a safe avatar URL: the user's picture if valid,
 * otherwise the plain white default. Strips query params when
 * comparing against known-bad placeholder photos.
 */
export function getSafeAvatarUrl(avatar: string | null | undefined): string {
  if (!avatar || typeof avatar !== 'string' || avatar.trim() === '') {
    return DEFAULT_AVATAR_SVG;
  }
  const base = avatar.split('?')[0];
  if (BAD_DEFAULT_AVATARS.some((bad) => base.startsWith(bad))) {
    return DEFAULT_AVATAR_SVG;
  }
  return avatar;
}

interface UserAvatarProps {
  src?: string | null;
  name: string;
  className?: string; // e.g. "w-7 h-7 rounded-full object-cover"
  onClick?: (e: React.MouseEvent) => void;
  title?: string;
}

/**
 * Avatar image that always falls back to the plain white default
 * when the URL is missing, broken, or is a known bad placeholder.
 */
export const UserAvatar: React.FC<UserAvatarProps> = ({
  src,
  name,
  className = 'w-full h-full object-cover',
  onClick,
  title,
}) => (
  <img
    src={getSafeAvatarUrl(src)}
    alt={name}
    title={title || name}
    className={className}
    onClick={onClick}
    onError={(e) => {
      const img = e.target as HTMLImageElement;
      if (img.src !== DEFAULT_AVATAR_SVG) {
        img.src = DEFAULT_AVATAR_SVG;
      }
    }}
  />
);
