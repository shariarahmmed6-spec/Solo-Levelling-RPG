import React from 'react';
import {
  Crown,
  Shield,
  Swords,
  Flame,
  Eye,
  Skull,
  Zap,
  Castle,
  Sparkles,
  Bird
} from 'lucide-react';
import { GuildEmblem, GuildColor } from '../../types/guild';

interface GuildEmblemIconProps {
  emblem: GuildEmblem;
  color?: GuildColor;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const COLOR_CLASSES: Record<GuildColor, { border: string; bg: string; text: string }> = {
  cyan: {
    border: 'border-[#383844]',
    bg: 'bg-[#0B0B0E]',
    text: 'text-[#FAFAFA]'
  },
  purple: {
    border: 'border-[#52525B]',
    bg: 'bg-[#121216]',
    text: 'text-[#D4D4D8]'
  },
  gold: {
    border: 'border-[#71717A]',
    bg: 'bg-[#0B0B0E]',
    text: 'text-[#FAFAFA]'
  },
  emerald: {
    border: 'border-[#383844]',
    bg: 'bg-[#08080A]',
    text: 'text-[#A1A1AA]'
  },
  crimson: {
    border: 'border-[#DC2626]',
    bg: 'bg-[#121216]',
    text: 'text-[#DC2626]'
  },
  blue: {
    border: 'border-[#52525B]',
    bg: 'bg-[#0B0B0E]',
    text: 'text-[#E4E4E7]'
  }
};

const SIZE_CLASSES = {
  sm: 'w-7 h-7 p-1.5 rounded-[2px] text-xs',
  md: 'w-10 h-10 p-2 rounded-[2px] text-sm',
  lg: 'w-14 h-14 p-3 rounded-[2px] text-base',
  xl: 'w-20 h-20 p-4 rounded-[2px] text-xl'
};

const ICON_MAP: Record<GuildEmblem, React.ComponentType<{ className?: string }>> = {
  crown: Crown,
  shield: Shield,
  swords: Swords,
  flame: Flame,
  dragon: Sparkles,
  eye: Eye,
  skull: Skull,
  phoenix: Bird,
  lightning: Zap,
  castle: Castle
};

export const GuildEmblemIcon: React.FC<GuildEmblemIconProps> = ({
  emblem,
  color = 'crimson',
  size = 'md',
  className = ''
}) => {
  const IconComponent = ICON_MAP[emblem] || Shield;
  const colors = COLOR_CLASSES[color] || COLOR_CLASSES.crimson;
  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.md;

  return (
    <div
      className={`inline-flex items-center justify-center border ${colors.border} ${colors.bg} ${colors.text} ${sizeClass} ${className}`}
    >
      <IconComponent className="w-full h-full shrink-0" />
    </div>
  );
};
