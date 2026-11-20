import React, { useState, useRef } from 'react';
import {
  X,
  Lock,
  Globe,
  UserCheck,
  DoorOpen,
  AlertCircle,
  Brain,
  Dumbbell,
  Target,
  Heart,
  Zap,
  BookOpen,
  Compass,
  Info,
  Plus
} from 'lucide-react';
import {
  GuildEmblem,
  GuildColor,
  GuildVisibility,
  GuildJoinPolicy,
  GuildFocus,
  Guild
} from '../../types/guild';
import { GuildEmblemIcon } from './GuildEmblemIcon';
import { createGuild } from '../../services/guildService';
import { Character } from '../../types';
import { playSound } from '../../utils/sound';

interface CreateGuildModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: { uid: string; displayName?: string | null; email?: string | null };
  character: Character;
  currentGuildName?: string | null;
  isCurrentGuildOwner?: boolean;
  onGuildCreated: (guild: Guild) => void;
  soundEnabled: boolean;
}

const EMBLEMS: { id: GuildEmblem; label: string }[] = [
  { id: 'crown', label: 'Crown' },
  { id: 'shield', label: 'Shield' },
  { id: 'swords', label: 'Swords' },
  { id: 'flame', label: 'Flame' },
  { id: 'dragon', label: 'Apex' },
  { id: 'eye', label: 'Watcher' },
  { id: 'skull', label: 'Skull' },
  { id: 'phoenix', label: 'Phoenix' },
  { id: 'lightning', label: 'Surge' },
  { id: 'castle', label: 'Citadel' }
];

const COLORS: { id: GuildColor; label: string; hex: string }[] = [
  { id: 'crimson', label: 'Crimson', hex: '#DC2626' },
  { id: 'cyan', label: 'Bone White', hex: '#FAFAFA' },
  { id: 'blue', label: 'Steel', hex: '#A1A1AA' },
  { id: 'gold', label: 'Ash', hex: '#D4D4D8' },
  { id: 'purple', label: 'Graphite', hex: '#52525B' },
  { id: 'emerald', label: 'Obsidian', hex: '#71717A' }
];

const FOCUS_OPTIONS: GuildFocus[] = [
  'Study',
  'Fitness',
  'Faith',
  'Skills',
  'Productivity',
  'General Growth'
];

const FOCUS_META: Record<GuildFocus, { label: string; icon: React.ReactNode; desc: string }> = {
  Study: { label: 'Study & Academics', icon: <BookOpen className="w-3.5 h-3.5" />, desc: 'Deep study blocks' },
  Fitness: { label: 'Fitness & Physical', icon: <Dumbbell className="w-3.5 h-3.5" />, desc: 'Strength & conditioning' },
  Faith: { label: 'Faith & Devotion', icon: <Heart className="w-3.5 h-3.5" />, desc: 'Prayer & mindfulness' },
  Skills: { label: 'Skills & Craft', icon: <Zap className="w-3.5 h-3.5" />, desc: 'Deliberate practice' },
  Productivity: { label: 'Productivity & Work', icon: <Target className="w-3.5 h-3.5" />, desc: 'Execution & projects' },
  'General Growth': { label: 'General Growth', icon: <Compass className="w-3.5 h-3.5" />, desc: 'Balanced development' }
};

const WEEKLY_MISSION_PREVIEWS = [
  {
    id: 'focus' as const,
    title: 'Collective Focus Mastery',
    category: 'Focus',
    targetDesc: '60 Deep Work / Study Hours collective target',
    icon: <Brain className="w-4 h-4 text-[#DC2626]" />,
    rewards: '+1,500 Guild XP · +500 Coins'
  },
  {
    id: 'workout' as const,
    title: 'Physical Conditioning Surge',
    category: 'Fitness',
    targetDesc: '100 Workout Sessions collective target',
    icon: <Dumbbell className="w-4 h-4 text-[#DC2626]" />,
    rewards: '+1,800 Guild XP · +600 Coins'
  },
  {
    id: 'quests' as const,
    title: 'Daily Operations Sweep',
    category: 'Quests',
    targetDesc: '150 Completed Daily Missions collective target',
    icon: <Target className="w-4 h-4 text-[#DC2626]" />,
    rewards: '+2,000 Guild XP · +750 Coins'
  },
  {
    id: 'faith' as const,
    title: 'Sanctuary Devotion',
    category: 'Faith',
    targetDesc: '70 Prayer & Mindfulness Sessions collective target',
    icon: <Heart className="w-4 h-4 text-[#DC2626]" />,
    rewards: '+1,600 Guild XP · +550 Coins'
  },
  {
    id: 'skills' as const,
    title: 'Skill Capability Surge',
    category: 'Skills',
    targetDesc: '80 Deliberate Practice Blocks collective target',
    icon: <Zap className="w-4 h-4 text-[#DC2626]" />,
    rewards: '+1,900 Guild XP · +650 Coins'
  }
];

export const CreateGuildModal: React.FC<CreateGuildModalProps> = ({
  isOpen,
  onClose,
  user,
  character,
  currentGuildName,
  isCurrentGuildOwner,
  onGuildCreated,
  soundEnabled
}) => {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [emblem, setEmblem] = useState<GuildEmblem>('crown');
  const [color, setColor] = useState<GuildColor>('crimson');
  const [visibility, setVisibility] = useState<GuildVisibility>('public');
  const [joinPolicy, setJoinPolicy] = useState<GuildJoinPolicy>('open');
  const [focus, setFocus] = useState<GuildFocus>('General Growth');
  const [weeklyMissionPreference, setWeeklyMissionPreference] = useState<
    'focus' | 'workout' | 'quests' | 'faith' | 'skills'
  >('focus');
  const [maxMembers, setMaxMembers] = useState<number>(25);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const submittingRef = useRef(false);

  if (!isOpen) return null;

  const handleCodeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 8);
    setCode(raw);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || isSubmitting) return;
    setErrorMessage(null);

    if (!user || !user.uid) {
      setErrorMessage('Google Authentication required. Please connect your account first.');
      playSound('failure', soundEnabled);
      return;
    }

    const cleanName = name.trim();
    if (cleanName.length < 3 || cleanName.length > 30) {
      setErrorMessage('Guild name must be between 3 and 30 characters.');
      playSound('failure', soundEnabled);
      return;
    }

    const cleanCode = code.trim().toUpperCase();
    if (cleanCode.length < 3 || cleanCode.length > 8) {
      setErrorMessage('Guild shortcode must be between 3 and 8 alphanumeric characters (e.g. VANGD-1).');
      playSound('failure', soundEnabled);
      return;
    }

    if (description.trim().length < 5) {
      setErrorMessage('Please provide a brief guild description (at least 5 characters).');
      playSound('failure', soundEnabled);
      return;
    }

    try {
      submittingRef.current = true;
      setIsSubmitting(true);
      playSound('click', soundEnabled);

      const created = await createGuild(user, character, {
        name: cleanName,
        code: cleanCode,
        description: description.trim(),
        emblem,
        color,
        visibility,
        joinPolicy,
        focus,
        weeklyMissionPreference,
        maxMembers
      });

      playSound('achievement', soundEnabled);
      onGuildCreated(created);
      onClose();
    } catch (err: any) {
      console.error('[CreateGuild] Failed:', err);
      let displayMsg = err?.message || 'Failed to establish guild. Check your connection.';
      if (displayMsg.startsWith('{') && displayMsg.includes('"error"')) {
        try {
          const parsed = JSON.parse(displayMsg);
          displayMsg = `Backend authorization error: ${parsed.error || 'Permission denied'}. Please try again.`;
        } catch {
          // Keep raw message
        }
      }
      setErrorMessage(displayMsg);
      playSound('failure', soundEnabled);
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 animate-fadeIn select-none">
      <div className="relative w-full max-w-2xl bg-[#121216] border border-[#24242C] rounded-[2px] p-6 space-y-5 max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#24242C] pb-4 shrink-0">
          <div className="flex items-center gap-3">
            <GuildEmblemIcon emblem={emblem} color={color} size="md" />
            <div>
              <h2 className="text-sm font-mono font-bold uppercase tracking-wider text-[#FAFAFA]">
                Create Guild
              </h2>
              <p className="text-xs text-[#A1A1AA] mt-0.5">
                Establish a guild, configure weekly operations, and invite members.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close modal"
            className="p-2 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-[2px] bg-[#0B0B0E] border border-[#24242C] text-[#A1A1AA] hover:text-[#FAFAFA] hover:border-[#383844] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Existing Affiliation Notice */}
        {currentGuildName && (
          <div className="p-3.5 rounded-[2px] bg-[#0B0B0E] border border-[#383844] text-xs flex items-start gap-2.5">
            <Info className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <span className="font-bold font-mono text-[11px] text-[#FAFAFA] uppercase tracking-wide block">
                Current Affiliation: {currentGuildName}
              </span>
              <p className="text-xs text-[#A1A1AA] leading-relaxed">
                {isCurrentGuildOwner
                  ? 'You currently lead an active guild. If it has other members, transfer ownership or disband it first. If you are the sole member, founding this new guild will replace it.'
                  : `Creating this guild will establish you as Guild Master and transfer your active membership from "${currentGuildName}".`}
              </p>
            </div>
          </div>
        )}

        {/* Error Alert */}
        {errorMessage && (
          <div className="p-3 rounded-[2px] bg-[#0B0B0E] border border-[#DC2626] text-[#EF4444] text-xs font-mono flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Guild Name & Code */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2 space-y-1.5">
              <div className="flex justify-between items-center text-[11px] font-mono text-[#A1A1AA]">
                <label className="uppercase tracking-wider font-semibold">
                  Guild Name <span className="text-[#DC2626]">*</span>
                </label>
                <span className="text-[10px] text-[#71717A] tabular-nums">{name.trim().length}/30</span>
              </div>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Iron Vanguard"
                maxLength={30}
                required
                className="w-full bg-[#08080A] border border-[#24242C] rounded-[2px] px-3.5 py-2.5 text-xs text-[#FAFAFA] placeholder-[#71717A] focus:outline-none focus:border-[#DC2626]"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between items-center text-[11px] font-mono text-[#A1A1AA]">
                <label className="uppercase tracking-wider font-semibold">
                  Short Code <span className="text-[#DC2626]">*</span>
                </label>
                <span className="text-[10px] text-[#71717A] tabular-nums">{code.length}/8</span>
              </div>
              <input
                type="text"
                value={code}
                onChange={handleCodeChange}
                placeholder="VANGD-1"
                maxLength={8}
                required
                className="w-full bg-[#08080A] border border-[#24242C] rounded-[2px] px-3.5 py-2.5 text-xs text-[#FAFAFA] font-mono uppercase tracking-wider placeholder-[#71717A] focus:outline-none focus:border-[#DC2626]"
              />
            </div>
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <div className="flex justify-between items-center text-[11px] font-mono text-[#A1A1AA]">
              <label className="uppercase tracking-wider font-semibold">
                Guild Description <span className="text-[#DC2626]">*</span>
              </label>
              <span className="text-[10px] text-[#71717A] tabular-nums">{description.length}/250</span>
            </div>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="State your guild's mission, standards, and operating rhythm..."
              rows={2}
              maxLength={250}
              required
              className="w-full bg-[#08080A] border border-[#24242C] rounded-[2px] px-3.5 py-2.5 text-xs text-[#FAFAFA] placeholder-[#71717A] focus:outline-none focus:border-[#DC2626] resize-none"
            />
          </div>

          {/* Guild Focus Discipline */}
          <div className="space-y-2">
            <label className="block text-[11px] font-mono uppercase tracking-wider text-[#A1A1AA] font-semibold">
              Guild Focus
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {FOCUS_OPTIONS.map((fId) => {
                const f = FOCUS_META[fId];
                const isSelected = focus === fId;
                return (
                  <button
                    key={fId}
                    type="button"
                    onClick={() => {
                      setFocus(fId);
                      playSound('click', soundEnabled);
                    }}
                    className={`p-2.5 rounded-[2px] border text-left flex items-start gap-2.5 transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-[#DC2626] bg-[#19191F] text-[#FAFAFA]'
                        : 'border-[#24242C] bg-[#0B0B0E] text-[#A1A1AA] hover:border-[#383844]'
                    }`}
                  >
                    <span className={`mt-0.5 shrink-0 ${isSelected ? 'text-[#DC2626]' : 'text-[#71717A]'}`}>
                      {f.icon}
                    </span>
                    <div className="min-w-0">
                      <div className="text-[11px] font-mono font-bold leading-tight">{f.label}</div>
                      <div className="text-[10px] text-[#71717A] mt-0.5 truncate">{f.desc}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Weekly Mission Preference */}
          <div className="space-y-2">
            <label className="block text-[11px] font-mono uppercase tracking-wider text-[#A1A1AA] font-semibold">
              Weekly Cooperative Mission
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {WEEKLY_MISSION_PREVIEWS.map((m) => {
                const isSelected = weeklyMissionPreference === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setWeeklyMissionPreference(m.id);
                      playSound('click', soundEnabled);
                    }}
                    className={`p-3 rounded-[2px] border text-left flex items-start gap-3 transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-[#DC2626] bg-[#19191F] text-[#FAFAFA]'
                        : 'border-[#24242C] bg-[#0B0B0E] text-[#A1A1AA] hover:border-[#383844]'
                    }`}
                  >
                    <div className="p-2 rounded-[2px] bg-[#08080A] border border-[#24242C] shrink-0">
                      {m.icon}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-mono font-bold text-[#FAFAFA]">{m.title}</span>
                        <span className="text-[10px] font-mono uppercase text-[#DC2626] shrink-0">
                          {m.category}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#71717A] mt-0.5">{m.targetDesc}</p>
                      <span className="text-[10px] font-mono text-[#A1A1AA] block mt-1 tabular-nums">
                        {m.rewards}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Emblem Selection */}
          <div className="space-y-2">
            <label className="block text-[11px] font-mono uppercase tracking-wider text-[#A1A1AA] font-semibold">
              Guild Emblem
            </label>
            <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
              {EMBLEMS.map((e) => {
                const isSelected = emblem === e.id;
                return (
                  <button
                    key={e.id}
                    type="button"
                    onClick={() => {
                      setEmblem(e.id);
                      playSound('click', soundEnabled);
                    }}
                    title={e.label}
                    className={`p-1.5 rounded-[2px] border flex items-center justify-center transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-[#DC2626] bg-[#19191F]'
                        : 'border-[#24242C] bg-[#0B0B0E] hover:border-[#383844]'
                    }`}
                  >
                    <GuildEmblemIcon emblem={e.id} color={color} size="sm" />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Accent Selection */}
          <div className="space-y-2">
            <label className="block text-[11px] font-mono uppercase tracking-wider text-[#A1A1AA] font-semibold">
              Insignia Tone
            </label>
            <div className="flex flex-wrap gap-2">
              {COLORS.map((c) => {
                const isSelected = color === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setColor(c.id);
                      playSound('click', soundEnabled);
                    }}
                    className={`px-3 py-1.5 rounded-[2px] border text-xs font-mono flex items-center gap-2 transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-[#DC2626] bg-[#19191F] text-[#FAFAFA] font-bold'
                        : 'border-[#24242C] bg-[#0B0B0E] text-[#A1A1AA] hover:border-[#383844]'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-[1px]"
                      style={{ backgroundColor: c.hex }}
                    />
                    <span>{c.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Visibility & Join Policy */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div className="space-y-1.5">
              <label className="block text-[11px] font-mono uppercase tracking-wider text-[#A1A1AA] font-semibold">
                Visibility
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setVisibility('public')}
                  className={`p-2.5 rounded-[2px] border text-left flex flex-col gap-1 transition-colors cursor-pointer ${
                    visibility === 'public'
                      ? 'border-[#DC2626] bg-[#19191F] text-[#FAFAFA]'
                      : 'border-[#24242C] bg-[#0B0B0E] text-[#A1A1AA] hover:border-[#383844]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-mono font-bold">
                    <Globe className={`w-3.5 h-3.5 ${visibility === 'public' ? 'text-[#DC2626]' : ''}`} />
                    <span>PUBLIC</span>
                  </div>
                  <span className="text-[10px] text-[#71717A]">Listed in directory</span>
                </button>

                <button
                  type="button"
                  onClick={() => setVisibility('private')}
                  className={`p-2.5 rounded-[2px] border text-left flex flex-col gap-1 transition-colors cursor-pointer ${
                    visibility === 'private'
                      ? 'border-[#DC2626] bg-[#19191F] text-[#FAFAFA]'
                      : 'border-[#24242C] bg-[#0B0B0E] text-[#A1A1AA] hover:border-[#383844]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-mono font-bold">
                    <Lock className={`w-3.5 h-3.5 ${visibility === 'private' ? 'text-[#DC2626]' : ''}`} />
                    <span>PRIVATE</span>
                  </div>
                  <span className="text-[10px] text-[#71717A]">Invite code only</span>
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-mono uppercase tracking-wider text-[#A1A1AA] font-semibold">
                Membership Policy
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setJoinPolicy('open')}
                  className={`p-2.5 rounded-[2px] border text-left flex flex-col gap-1 transition-colors cursor-pointer ${
                    joinPolicy === 'open'
                      ? 'border-[#DC2626] bg-[#19191F] text-[#FAFAFA]'
                      : 'border-[#24242C] bg-[#0B0B0E] text-[#A1A1AA] hover:border-[#383844]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-mono font-bold">
                    <DoorOpen className={`w-3.5 h-3.5 ${joinPolicy === 'open' ? 'text-[#DC2626]' : ''}`} />
                    <span>OPEN</span>
                  </div>
                  <span className="text-[10px] text-[#71717A]">Instant join</span>
                </button>

                <button
                  type="button"
                  onClick={() => setJoinPolicy('request')}
                  className={`p-2.5 rounded-[2px] border text-left flex flex-col gap-1 transition-colors cursor-pointer ${
                    joinPolicy === 'request'
                      ? 'border-[#DC2626] bg-[#19191F] text-[#FAFAFA]'
                      : 'border-[#24242C] bg-[#0B0B0E] text-[#A1A1AA] hover:border-[#383844]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-mono font-bold">
                    <UserCheck className={`w-3.5 h-3.5 ${joinPolicy === 'request' ? 'text-[#DC2626]' : ''}`} />
                    <span>REQUEST</span>
                  </div>
                  <span className="text-[10px] text-[#71717A]">Officer approval</span>
                </button>
              </div>
            </div>
          </div>

          {/* Member Capacity */}
          <div className="space-y-1.5 pt-1">
            <div className="flex justify-between items-center text-[11px] font-mono text-[#A1A1AA] tabular-nums">
              <span className="uppercase tracking-wider font-semibold">Member Capacity</span>
              <span className="text-[#FAFAFA] font-bold">{maxMembers} Slots</span>
            </div>
            <div className="flex gap-2">
              {[15, 25, 40].map((cap) => (
                <button
                  key={cap}
                  type="button"
                  onClick={() => setMaxMembers(cap)}
                  className={`flex-1 py-2 rounded-[2px] border text-xs font-mono tabular-nums transition-colors cursor-pointer ${
                    maxMembers === cap
                      ? 'border-[#DC2626] bg-[#DC2626] text-white font-bold'
                      : 'border-[#24242C] bg-[#0B0B0E] text-[#A1A1AA] hover:border-[#383844]'
                  }`}
                >
                  {cap} Slots
                </button>
              ))}
            </div>
          </div>

          {/* Creation Summary */}
          <div className="p-3.5 rounded-[2px] bg-[#08080A] border border-[#24242C] flex flex-wrap items-center justify-between gap-3 text-[11px] font-mono">
            <div className="flex items-center gap-2">
              <span className="text-[#71717A] uppercase tracking-wider">Creation Cost:</span>
              <span className="text-[#FAFAFA] font-bold">0 Coins</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[#71717A] uppercase tracking-wider">Ownership Limit:</span>
              <span className="text-[#DC2626] font-bold">1 Active Guild</span>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="pt-3 border-t border-[#24242C] flex items-center gap-3 justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2.5 min-h-[44px] rounded-[2px] text-[#A1A1AA] hover:text-[#FAFAFA] font-mono text-xs uppercase tracking-wider transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2.5 min-h-[44px] rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-white font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              <span>{isSubmitting ? 'Creating Guild...' : 'Create Guild'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
