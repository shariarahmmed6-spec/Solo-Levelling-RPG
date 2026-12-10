import React, { useState, useEffect } from 'react';
import { Character } from '../types';
import { getFrameById } from '../data/profileFramesData';
import { IdentityFrame, IdentityFrameSize } from './IdentityFrame';

/**
 * Default ARISE Operative Portrait (Brutalist architectural silhouette)
 */
export const DEFAULT_ARISE_AVATAR = `data:image/svg+xml;utf8,${encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400" fill="none">
  <rect width="300" height="400" fill="#0E0E12" />
  <path d="M0 100 H300 M0 200 H300 M0 300 H300 M100 0 V400 M200 0 V400" stroke="#18181F" stroke-width="1" />
  <path d="M55 395 L80 280 L118 258 L150 278 L182 258 L220 280 L245 395 Z" fill="#18181F" stroke="#2D2D37" stroke-width="1.5" />
  <path d="M126 258 L150 304 L174 258" fill="none" stroke="#DC2626" stroke-width="1.5" />
  <path d="M134 228 L166 228 L163 262 L137 262 Z" fill="#15151B" />
  <path d="M116 140 C116 105 184 105 184 140 C184 176 172 222 150 226 C128 222 116 176 116 140 Z" fill="#1D1D24" stroke="#32323D" stroke-width="1.5" />
  <rect x="132" y="160" width="12" height="2" fill="#DC2626" />
  <rect x="156" y="160" width="12" height="2" fill="#DC2626" />
  <path d="M20 20 H44 M20 20 V44 M280 20 H256 M280 20 V44 M20 380 H44 M20 380 V356 M280 380 H256 M280 380 V356" stroke="#32323D" stroke-width="1.5" />
</svg>
`)}`;

export interface ProfileAvatarProps {
  character?: Character | null;
  frameId?: string;
  equippedFrame?: string;
  avatar?: string;
  name?: string;
  size?: IdentityFrameSize;
  isInteractive?: boolean;
  isScanning?: boolean;
  forceStatic?: boolean;
  showcase?: boolean;
  onClick?: () => void;
  className?: string;
  showFrameBadge?: boolean;
}

export const ProfileAvatar: React.FC<ProfileAvatarProps> = ({
  character,
  frameId,
  equippedFrame,
  avatar,
  name,
  size = 'md',
  isInteractive = false,
  isScanning = false,
  forceStatic = false,
  showcase = false,
  onClick,
  className = '',
  showFrameBadge = false
}) => {
  const [imgError, setImgError] = useState(false);

  const rawAvatar = avatar || character?.avatar;
  const isStaleUploadPath = Boolean(rawAvatar && rawAvatar.startsWith('/upload/'));
  const isImageAvatar = Boolean(
    rawAvatar &&
      !isStaleUploadPath &&
      (rawAvatar.startsWith('data:image/') ||
        rawAvatar.startsWith('http://') ||
        rawAvatar.startsWith('https://') ||
        rawAvatar.startsWith('blob:') ||
        rawAvatar.startsWith('/'))
  );

  useEffect(() => {
    setImgError(false);
  }, [rawAvatar]);

  const activeFrameId = frameId || equippedFrame || character?.equippedFrame || 'frame_default';
  const frame = getFrameById(activeFrameId);

  const avatarSrc = !imgError && isImageAvatar && rawAvatar ? rawAvatar : DEFAULT_ARISE_AVATAR;
  const displayName = name || character?.name || 'Operative';

  return (
    <div className="relative inline-flex flex-col items-center shrink-0">
      <IdentityFrame
        frameId={frame.id}
        size={size}
        isInteractive={isInteractive}
        isScanning={isScanning}
        forceStatic={forceStatic}
        showcase={showcase}
        onClick={onClick}
        className={className}
      >
        <img
          src={avatarSrc}
          alt={displayName}
          onError={() => setImgError(true)}
          className="w-full h-full object-cover object-center block"
        />
      </IdentityFrame>

      {showFrameBadge && frame.id !== 'frame_default' && (
        <span className="mt-1.5 px-1.5 py-0.5 bg-[#121216] border border-[#24242C] text-[9px] font-mono uppercase tracking-[0.12em] text-[#A1A1AA] max-w-full truncate">
          {frame.name}
        </span>
      )}
    </div>
  );
};
