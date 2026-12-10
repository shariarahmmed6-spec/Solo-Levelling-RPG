import React from 'react';
import { GuildEmblem, GuildColor, GuildEmblemConfig } from '../../types/guild';
import { resolveGuildEmblemConfig } from '../../data/guildSystemData';
import { GuildEmblemSvg } from './GuildEmblemSvg';

interface GuildEmblemIconProps {
  emblem: GuildEmblem;
  color?: GuildColor;
  emblemConfig?: GuildEmblemConfig;
  tier?: number;
  size?: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  className?: string;
}

export const GuildEmblemIcon = ({
  emblem,
  color = 'crimson',
  emblemConfig,
  tier = 1,
  size = 'md',
  className = ''
}: GuildEmblemIconProps) => {
  const resolved = resolveGuildEmblemConfig({
    emblem,
    color,
    emblemConfig
  });

  return (
    <GuildEmblemSvg
      config={resolved}
      tier={tier}
      size={size}
      className={className}
    />
  );
};
