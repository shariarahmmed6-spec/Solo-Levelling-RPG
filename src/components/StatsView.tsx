import React, { useMemo, useState } from 'react';
import { AppState, Character } from '../types';
import {
  ATTRIBUTE_KEYS,
  AttributeDossierEntry,
  AttributeRadarVertex,
  AttributeSparklinePoint,
  StatKey,
  buildAttributesDossier
} from '../data/attributesDossierData';
import { playSound } from '../utils/sound';
import { parseQuestDisplay } from '../utils/questDisplay';
import {
  Activity,
  ArrowRight,
  BookOpen,
  Brain,
  Briefcase,
  CheckCircle2,
  Clock,
  Compass,
  Dumbbell,
  Flame,
  HeartPulse,
  MessageSquare,
  Scale,
  Shield,
  Target,
  TrendingUp,
  Wind,
  X
} from 'lucide-react';

interface StatsViewProps {
  character: Character;
  soundEnabled: boolean;
  state?: AppState;
  onNavigate?: (tab: string) => void;
}

const STAT_ICON_MAP: Record<StatKey, React.ComponentType<{ className?: string }>> = {
  Strength: Dumbbell,
  Agility: Wind,
  Endurance: Flame,
  Intelligence: Brain,
  Discipline: Shield,
  Charisma: MessageSquare,
  Knowledge: BookOpen,
  Faith: Compass,
  Vitality: HeartPulse,
  Business: Briefcase
};

function buildFallbackState(character: Character, soundEnabled: boolean): AppState {
  return {
    character,
    quests: [],
    bossBattle: null,
    achievements: [],
    inventory: [],
    fitnessLogs: [],
    learningLogs: [],
    businessLogs: [],
    faithLogs: [],
    streak: {
      currentStreak: 0,
      longestStreak: 0,
      weeklyStreak: 0,
      monthlyStreak: 0
    },
    xpHistory: {},
    settings: {
      pinLock: '',
      soundEnabled,
      vibrationEnabled: true,
      notificationsEnabled: true,
      themeMode: 'dark-cyber'
    }
  };
}

function getRankLetterColor(rankLetter: AttributeDossierEntry['rankLetter']): string {
  switch (rankLetter) {
    case 'S':
    case 'A':
      return 'text-[#DC2626] border-[#DC2626]';
    case 'B':
    case 'C':
      return 'text-[#FAFAFA] border-[#52525B]';
    case 'D':
    case 'E':
      return 'text-[#A1A1AA] border-[#383844]';
    default:
      return 'text-[#52525B] border-[#24242C]';
  }
}

function formatShortDate(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const m = parseInt(parts[1], 10) - 1;
  const d = parseInt(parts[2], 10);
  if (Number.isNaN(m) || Number.isNaN(d) || m < 0 || m > 11) return isoDate;
  return `${months[m]} ${d}`;
}

function AttributeRadarChart({
  vertices,
  selectedKey,
  onSelectKey
}: {
  vertices: AttributeRadarVertex[];
  selectedKey: StatKey | null;
  onSelectKey: (key: StatKey) => void;
}) {
  const cx = 140;
  const cy = 128;
  const maxRadius = 86;
  const labelRadius = 108;
  const count = vertices.length || 10;

  const getPoint = (index: number, ratio: number, radius = maxRadius) => {
    const angle = (Math.PI * 2 * index) / count - Math.PI / 2;
    return {
      x: cx + Math.cos(angle) * radius * ratio,
      y: cy + Math.sin(angle) * radius * ratio
    };
  };

  const gridRings = [0.33, 0.66, 1];
  const dataPoints = vertices.map((v, idx) => {
    const ratio = v.isUntrained ? 0.06 : Math.max(0.14, v.normalizedValue / 100);
    return getPoint(idx, ratio);
  });
  const polygonPoints = dataPoints.map((pt) => `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`).join(' ');

  return (
    <svg
      viewBox="0 0 280 256"
      role="img"
      aria-label="Ten-attribute radar profile chart"
      className="w-full max-w-[270px] h-auto mx-auto select-none"
    >
      {/* Concentric decagon guide rings */}
      {gridRings.map((ring) => {
        const ringPoints = vertices
          .map((_, idx) => {
            const p = getPoint(idx, ring);
            return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
          })
          .join(' ');
        return (
          <polygon
            key={ring}
            points={ringPoints}
            fill="none"
            stroke="#24242C"
            strokeWidth={ring === 1 ? '1.15' : '0.85'}
          />
        );
      })}

      {/* Radial axis spokes */}
      {vertices.map((v, idx) => {
        const outer = getPoint(idx, 1);
        const isSelected = selectedKey === v.key;
        return (
          <line
            key={`spoke_${v.key}`}
            x1={cx}
            y1={cy}
            x2={outer.x.toFixed(1)}
            y2={outer.y.toFixed(1)}
            stroke={isSelected ? '#DC2626' : '#24242C'}
            strokeWidth={isSelected ? '1.25' : '0.85'}
          />
        );
      })}

      {/* Active attribute polygon */}
      <polygon
        points={polygonPoints}
        fill="rgba(220, 38, 38, 0.18)"
        stroke="#DC2626"
        strokeWidth="1.75"
        strokeLinejoin="miter"
      />

      {/* Interactive vertices & axis labels */}
      {vertices.map((v, idx) => {
        const pt = dataPoints[idx];
        const labelPt = getPoint(idx, 1, labelRadius);
        const isSelected = selectedKey === v.key;

        return (
          <g
            key={`vertex_${v.key}`}
            onClick={() => onSelectKey(v.key)}
            className="cursor-pointer"
          >
            <circle
              cx={pt.x.toFixed(1)}
              cy={pt.y.toFixed(1)}
              r={isSelected ? '4.5' : v.isUntrained ? '2.2' : '3.2'}
              fill={isSelected ? '#FAFAFA' : v.isUntrained ? '#383844' : '#DC2626'}
              stroke={isSelected ? '#DC2626' : '#0B0B0E'}
              strokeWidth="1.25"
            />
            <text
              x={labelPt.x.toFixed(1)}
              y={(labelPt.y + 3).toFixed(1)}
              textAnchor="middle"
              fontSize="9.5"
              fontFamily="monospace"
              fontWeight={isSelected ? '700' : '500'}
              fill={isSelected ? '#FAFAFA' : v.isUntrained ? '#71717A' : '#D4D4D8'}
            >
              {v.shortLabel}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function MiniSparkline14d({
  points,
  isUntrained
}: {
  points: AttributeSparklinePoint[];
  isUntrained: boolean;
}) {
  const width = 92;
  const height = 24;
  const maxVal = Math.max(1, ...points.map((p) => p.xp));
  const hasAny = points.some((p) => p.xp > 0);

  if (isUntrained || !hasAny) {
    return (
      <svg
        viewBox={`0 0 ${width} ${height}`}
        aria-hidden="true"
        className="w-[92px] h-[24px] shrink-0"
      >
        <line
          x1="2"
          y1={height - 4}
          x2={width - 2}
          y2={height - 4}
          stroke="#24242C"
          strokeWidth="1"
          strokeDasharray="2 2"
        />
      </svg>
    );
  }

  const barWidth = 4;
  const gap = (width - points.length * barWidth) / Math.max(1, points.length - 1);

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label="14-day XP sparkline"
      className="w-[92px] h-[24px] shrink-0"
    >
      <line
        x1="0"
        y1={height - 1}
        x2={width}
        y2={height - 1}
        stroke="#24242C"
        strokeWidth="0.75"
      />
      {points.map((pt, idx) => {
        const x = idx * (barWidth + gap);
        const h = pt.xp > 0 ? Math.max(3, Math.round((pt.xp / maxVal) * (height - 4))) : 1.5;
        const y = height - h - 1;
        return (
          <rect
            key={pt.date}
            x={x.toFixed(1)}
            y={y.toFixed(1)}
            width={barWidth}
            height={h}
            fill={pt.xp > 0 ? '#DC2626' : '#24242C'}
            opacity={pt.xp > 0 ? 0.92 : 0.6}
          />
        );
      })}
    </svg>
  );
}

function AttributeInspectorContent({
  entry,
  onClose,
  onNavigate,
  soundEnabled
}: {
  entry: AttributeDossierEntry;
  onClose: () => void;
  onNavigate?: (tab: string) => void;
  soundEnabled: boolean;
}) {
  const Icon = STAT_ICON_MAP[entry.key];

  return (
    <div className="space-y-5">
      {/* Inspector Header */}
      <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#24242C]">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 rounded-[2px] bg-[#0B0B0E] border border-[#383844] flex items-center justify-center shrink-0">
            <Icon className="w-5 h-5 text-[#DC2626]" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-mono text-[#71717A] tabular-nums">
              <span>Standing #{entry.standingRank}</span>
              <span className="text-[#383844]" aria-hidden="true">·</span>
              <span>Rank {entry.rankLetter}</span>
              <span className="text-[#383844]" aria-hidden="true">·</span>
              <span className="text-[#FAFAFA]">Lv.{entry.level}</span>
            </div>
            <h3 className="font-display text-lg text-[#FAFAFA] tracking-tight mt-0.5">
              {entry.label}
            </h3>
            <p className="text-xs text-[#A1A1AA] leading-relaxed mt-1">
              {entry.description}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            playSound('click', soundEnabled);
            onClose();
          }}
          aria-label={`Close ${entry.label} inspection panel`}
          className="p-2 rounded-[2px] text-[#71717A] hover:text-[#FAFAFA] hover:bg-[#19191F] transition-colors cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Next Threshold & Milestone */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 tabular-nums">
        <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-3.5 space-y-1.5">
          <span className="text-[11px] font-mono text-[#71717A] uppercase tracking-[0.12em] block">
            XP To Next Level
          </span>
          <div className="font-display text-base text-[#FAFAFA]">
            {entry.xpToNextLevel.toLocaleString()} XP
          </div>
          <p className="text-[11px] font-mono text-[#A1A1AA]">
            {entry.xp.toLocaleString()} / {entry.xpNeeded.toLocaleString()} XP toward Lv.{entry.level + 1}
          </p>
        </div>

        <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-3.5 space-y-1.5">
          <span className="text-[11px] font-mono text-[#71717A] uppercase tracking-[0.12em] block">
            Next Milestone
          </span>
          <div className="font-display text-sm text-[#FAFAFA] leading-snug">
            {entry.nextMilestone.label}
          </div>
          <p className="text-[11px] font-mono text-[#A1A1AA]">
            {entry.nextMilestone.targetLevel - entry.level}{' '}
            {entry.nextMilestone.targetLevel - entry.level === 1 ? 'level' : 'levels'} remaining
          </p>
        </div>
      </div>

      {/* Feeding Sources: Goals, Quests, Focus Sessions */}
      <div className="space-y-3">
        <h4 className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#71717A]">
          What Feeds {entry.label}
        </h4>

        <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] divide-y divide-[#24242C] text-xs">
          {/* Active Goals */}
          <div className="p-3.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-[#A1A1AA]">
              <span className="inline-flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5 text-[#DC2626]" />
                Linked Goals
              </span>
              <span className="tabular-nums text-[#71717A]">{entry.feedingGoals.length}</span>
            </div>
            {entry.feedingGoals.length > 0 ? (
              <ul className="space-y-1 pt-0.5">
                {entry.feedingGoals.slice(0, 3).map((g) => (
                  <li key={g.id} className="text-[#FAFAFA] truncate">
                    {g.text}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[#71717A] text-[11px]">
                No active goals currently feed {entry.label}.
              </p>
            )}
          </div>

          {/* Quests */}
          <div className="p-3.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-[#A1A1AA]">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#DC2626]" />
                Daily Quests
              </span>
              <span className="tabular-nums text-[#71717A]">{entry.feedingQuests.length}</span>
            </div>
            {entry.feedingQuests.length > 0 ? (
              <ul className="space-y-1 pt-0.5">
                {entry.feedingQuests.slice(0, 3).map((q) => {
                  const parsed = parseQuestDisplay(q, 0);
                  return (
                    <li key={q.id} className="flex items-center justify-between gap-2 text-[11px]">
                      <span className={q.completed ? 'text-[#71717A] line-through truncate' : 'text-[#FAFAFA] truncate'}>
                        {parsed.title || q.text}
                      </span>
                      <span className="font-mono text-[#71717A] shrink-0 tabular-nums">
                        +{q.xpReward} XP
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-[#71717A] text-[11px]">
                {entry.untrainedHint}
              </p>
            )}
          </div>

          {/* Focus Command Sessions */}
          <div className="p-3.5 flex items-center justify-between gap-2">
            <div className="space-y-0.5">
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#A1A1AA]">
                <Clock className="w-3.5 h-3.5 text-[#DC2626]" />
                Verified Focus Sessions
              </span>
              <p className="text-[11px] text-[#71717A] tabular-nums">
                {entry.feedingFocusSessionsCount > 0
                  ? `${entry.feedingFocusSessionsCount} completed ${entry.feedingFocusSessionsCount === 1 ? 'session' : 'sessions'} · ${entry.feedingFocusMinutes.toLocaleString()} min`
                  : `No completed Focus Command blocks logged for ${entry.label} yet.`}
              </p>
            </div>
            {onNavigate && (
              <button
                type="button"
                onClick={() => {
                  playSound('click', soundEnabled);
                  onNavigate('focus');
                }}
                className="min-h-[36px] px-2.5 py-1.5 bg-[#121216] hover:bg-[#19191F] border border-[#24242C] hover:border-[#383844] text-[11px] font-mono text-[#FAFAFA] rounded-[2px] transition-colors cursor-pointer shrink-0"
              >
                Focus
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Last 5 XP-Earning Actions */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#71717A]">
            Recent XP Record (Last 5)
          </h4>
          <span className="text-[11px] font-mono text-[#A1A1AA] tabular-nums">
            +{entry.xpThisWeek.toLocaleString()} XP / 7d
          </span>
        </div>

        {entry.recentActions.length > 0 ? (
          <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] divide-y divide-[#24242C]">
            {entry.recentActions.map((act) => (
              <div
                key={act.id}
                className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <p className="text-[#FAFAFA] truncate">{act.label}</p>
                  <span className="text-[11px] font-mono text-[#71717A] tabular-nums">
                    {formatShortDate(act.date)} · {act.sourceType}
                  </span>
                </div>
                <span className="font-mono text-xs text-[#DC2626] font-semibold shrink-0 tabular-nums">
                  +{act.xp} XP
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-4 space-y-2">
            <p className="text-xs text-[#A1A1AA] leading-relaxed">
              No verified XP-earning actions recorded for {entry.label} yet.
            </p>
            <p className="text-[11px] font-mono text-[#71717A]">
              {entry.untrainedHint}
            </p>
            {onNavigate && (
              <button
                type="button"
                onClick={() => {
                  playSound('click', soundEnabled);
                  onNavigate(
                    entry.key === 'Strength' || entry.key === 'Agility' || entry.key === 'Faith' || entry.key === 'Business'
                      ? 'trackers'
                      : 'quests'
                  );
                }}
                className="min-h-[40px] mt-1 px-3 py-2 bg-[#121216] hover:bg-[#19191F] border border-[#383844] text-xs font-mono text-[#FAFAFA] rounded-[2px] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <span>Train {entry.label}</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#DC2626]" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default function StatsView({
  character,
  soundEnabled,
  state,
  onNavigate
}: StatsViewProps) {
  const effectiveState = useMemo(
    () => (state ? { ...state, character: state.character || character } : buildFallbackState(character, soundEnabled)),
    [state, character, soundEnabled]
  );

  const dossier = useMemo(() => buildAttributesDossier(effectiveState), [effectiveState]);
  const [selectedStat, setSelectedStat] = useState<StatKey | null>(null);

  const selectedEntry = selectedStat ? dossier.byKey[selectedStat] : null;
  const featuredEntry = dossier.strongestAttribute;
  const secondaryEntries = featuredEntry
    ? dossier.rankedAttributes.filter((entry) => entry.key !== featuredEntry.key)
    : dossier.rankedAttributes;

  const handleSelectStat = (key: StatKey) => {
    playSound('click', soundEnabled);
    setSelectedStat((prev) => (prev === key ? null : key));
  };

  return (
    <div id="attributes-dossier-view" className="space-y-6 animate-fadeIn">
      {/* =====================================================================
          1. CHARACTER DOSSIER HERO — 10-ATTRIBUTE RADAR + REAL SUMMARY
         ===================================================================== */}
      <section
        aria-label="Character Dossier Summary"
        className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 sm:p-6"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Left: Narrative & Dossier Standing */}
          <div className="lg:col-span-7 space-y-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono text-[#71717A] tabular-nums">
                <span className="uppercase tracking-[0.14em] text-[#DC2626] font-semibold">
                  Character Dossier
                </span>
                <span className="text-[#383844]" aria-hidden="true">·</span>
                <span className="text-[#A1A1AA]">{character.name}</span>
                <span className="text-[#383844]" aria-hidden="true">·</span>
                <span>Lv.{character.level} {character.rank}</span>
              </div>

              <h2 className="font-display text-2xl sm:text-[28px] text-[#FAFAFA] tracking-tight leading-tight">
                Attributes Matrix
              </h2>

              <p className="text-sm text-[#FAFAFA] leading-relaxed max-w-2xl">
                {dossier.summaryLine}
              </p>
            </div>

            {/* Reflective Identity Copy */}
            <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed border-t border-[#24242C] pt-3.5 max-w-2xl">
              {dossier.identityReflection}
            </p>

            {/* Unboxed Real Telemetry Strip */}
            <div className="pt-2 flex flex-wrap items-center gap-x-6 gap-y-3 tabular-nums">
              <div className="space-y-0.5">
                <span className="text-[11px] font-mono text-[#71717A] block">Active Attributes</span>
                <span className="font-display text-lg text-[#FAFAFA]">
                  {dossier.trainedCount} / {ATTRIBUTE_KEYS.length}
                </span>
              </div>

              <div className="space-y-0.5">
                <span className="text-[11px] font-mono text-[#71717A] block">XP This Week</span>
                <span className="font-display text-lg text-[#FAFAFA]">
                  +{dossier.totalWeeklyXp.toLocaleString()} XP
                </span>
              </div>

              <div className="space-y-0.5">
                <span className="text-[11px] font-mono text-[#71717A] block">Strongest Pillar</span>
                <span className="font-display text-lg text-[#FAFAFA]">
                  {featuredEntry ? `${featuredEntry.label} Lv.${featuredEntry.level}` : 'Baseline'}
                </span>
              </div>
            </div>
          </div>

          {/* Right: 10-Attribute Interactive Radar Chart */}
          <div className="lg:col-span-5 flex flex-col items-center justify-center bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-4">
            <AttributeRadarChart
              vertices={dossier.radarVertices}
              selectedKey={selectedStat}
              onSelectKey={handleSelectStat}
            />
            <span className="text-[11px] font-mono text-[#71717A] mt-1">
              Click any vertex or card to inspect its dossier
            </span>
          </div>
        </div>
      </section>

      {/* =====================================================================
          2. BALANCE STRIP — EVENNESS + SUGGESTED FOCUS
         ===================================================================== */}
      <section
        aria-label="Attribute Development Balance"
        className="bg-[#121216] border border-[#24242C] rounded-[2px] p-4 sm:p-5 space-y-3.5"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono tabular-nums">
              <Scale className="w-3.5 h-3.5 text-[#DC2626]" />
              <span className="uppercase tracking-[0.14em] text-[#71717A]">Balance</span>
              <span className="text-[#383844]" aria-hidden="true">·</span>
              <span className="text-[#FAFAFA] font-semibold">{dossier.balance.statusLabel}</span>
              {dossier.balance.evennessPercent !== null && (
                <>
                  <span className="text-[#383844]" aria-hidden="true">·</span>
                  <span className="text-[#A1A1AA]">{dossier.balance.evennessPercent}% evenness</span>
                </>
              )}
            </div>
            <p className="text-xs text-[#A1A1AA] leading-relaxed">
              {dossier.balance.description}
            </p>
          </div>

          {/* Suggested Focus Action */}
          <div className="flex items-center justify-between md:justify-end gap-3 bg-[#0B0B0E] border border-[#24242C] rounded-[2px] px-3.5 py-2.5 shrink-0">
            <div className="min-w-0">
              <span className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#71717A] block">
                Suggested Focus
              </span>
              <span className="text-xs font-mono text-[#FAFAFA] font-semibold block">
                {dossier.balance.suggestedFocusKey}
              </span>
              <span className="text-[11px] text-[#A1A1AA] block max-w-[260px] truncate">
                {dossier.balance.suggestedFocusReason}
              </span>
            </div>
            <button
              type="button"
              onClick={() => handleSelectStat(dossier.balance.suggestedFocusKey)}
              className="min-h-[38px] px-3 py-1.5 bg-[#121216] hover:bg-[#19191F] border border-[#383844] hover:border-[#DC2626] text-[11px] font-mono text-[#FAFAFA] rounded-[2px] transition-colors cursor-pointer shrink-0"
            >
              Inspect
            </button>
          </div>
        </div>

        {/* 10-Segment Visual Balance Bar */}
        <div className="grid grid-cols-10 gap-1.5" aria-hidden="true">
          {dossier.radarVertices.map((v) => {
            const fillRatio = v.isUntrained ? 0 : Math.max(20, v.normalizedValue);
            return (
              <div key={`bal_${v.key}`} className="space-y-1">
                <div className="h-2 bg-[#0B0B0E] border border-[#24242C] rounded-[1px] overflow-hidden">
                  {fillRatio > 0 && (
                    <div
                      className="h-full bg-[#DC2626]"
                      style={{ width: `${fillRatio}%` }}
                    />
                  )}
                </div>
                <span className="block text-center text-[9px] font-mono text-[#71717A]">
                  {v.shortLabel}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* =====================================================================
          3. RANKED ATTRIBUTES MATRIX + WORKING INSPECTOR PANEL
         ===================================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Ranked Cards (Featured #1 + Remaining Grid) */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#71717A]">
              Ranked Attributes ({dossier.trainedCount} Trained · {ATTRIBUTE_KEYS.length - dossier.trainedCount} Untrained)
            </span>
            <span className="text-[11px] font-mono text-[#71717A]">
              Sorted by Level &amp; XP
            </span>
          </div>

          {/* Featured Card for Strongest Attribute */}
          {featuredEntry && (
            <div className="space-y-2">
              {(() => {
                const Icon = STAT_ICON_MAP[featuredEntry.key];
                const isSelected = selectedStat === featuredEntry.key;
                return (
                  <button
                    type="button"
                    id={`attribute-card-${featuredEntry.key}`}
                    onClick={() => handleSelectStat(featuredEntry.key)}
                    aria-expanded={isSelected}
                    className={`w-full text-left bg-[#121216] border rounded-[2px] p-5 transition-colors cursor-pointer space-y-4 ${
                      isSelected
                        ? 'border-[#DC2626] bg-[#16161C]'
                        : 'border-[#383844] hover:border-[#DC2626]/70'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-3.5 min-w-0">
                        <div className="w-11 h-11 rounded-[2px] bg-[#0B0B0E] border border-[#DC2626]/60 flex items-center justify-center shrink-0">
                          <Icon className="w-5 h-5 text-[#DC2626]" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono tabular-nums">
                            <span className="text-[#DC2626] font-semibold uppercase tracking-[0.12em]">
                              #1 Strongest Attribute
                            </span>
                            <span className="text-[#383844]" aria-hidden="true">·</span>
                            <span className="text-[#A1A1AA]">
                              +{featuredEntry.xpThisWeek.toLocaleString()} XP this week
                            </span>
                          </div>
                          <h3 className="font-display text-xl text-[#FAFAFA] tracking-tight mt-0.5">
                            {featuredEntry.label}
                          </h3>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0 tabular-nums">
                        <div className="text-right">
                          <span className="font-display text-lg text-[#FAFAFA] block leading-none">
                            Lv.{featuredEntry.level}
                          </span>
                          <span className="text-[11px] font-mono text-[#71717A]">
                            {featuredEntry.totalXpEarned.toLocaleString()} total XP
                          </span>
                        </div>
                        <div
                          className={`w-9 h-9 rounded-[2px] bg-[#0B0B0E] border flex items-center justify-center font-display text-base ${getRankLetterColor(
                            featuredEntry.rankLetter
                          )}`}
                          title={`Attribute Rank ${featuredEntry.rankLetter}`}
                        >
                          {featuredEntry.rankLetter}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1.5 tabular-nums">
                      <div className="flex items-center justify-between text-[11px] font-mono text-[#A1A1AA]">
                        <span>
                          {featuredEntry.xp.toLocaleString()} / {featuredEntry.xpNeeded.toLocaleString()} XP to Lv.{featuredEntry.level + 1}
                        </span>
                        <span className="text-[#FAFAFA] font-semibold">
                          {featuredEntry.progressPercent}%
                        </span>
                      </div>
                      <div className="h-2 bg-[#0B0B0E] border border-[#24242C] rounded-[1px] overflow-hidden">
                        <div
                          className="h-full bg-[#DC2626] transition-all duration-300"
                          style={{ width: `${Math.max(2, featuredEntry.progressPercent)}%` }}
                        />
                      </div>
                    </div>

                    <div className="pt-2 border-t border-[#24242C] flex items-center justify-between gap-3">
                      <div className="text-[11px] font-mono text-[#71717A] truncate">
                        14-day momentum · {isSelected ? 'Inspecting dossier' : 'Select to inspect'}
                      </div>
                      <MiniSparkline14d points={featuredEntry.sparkline14d} isUntrained={false} />
                    </div>
                  </button>
                );
              })()}

              {/* Mobile inline expansion for featured card */}
              {selectedStat === featuredEntry.key && (
                <div className="lg:hidden bg-[#121216] border border-[#DC2626]/60 rounded-[2px] p-4">
                  <AttributeInspectorContent
                    entry={featuredEntry}
                    onClose={() => setSelectedStat(null)}
                    onNavigate={onNavigate}
                    soundEnabled={soundEnabled}
                  />
                </div>
              )}
            </div>
          )}

          {/* Secondary Ranked Grid (2-col on desktop/tablet, 1-col on mobile) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {secondaryEntries.map((entry) => {
              const Icon = STAT_ICON_MAP[entry.key];
              const isSelected = selectedStat === entry.key;

              return (
                <div key={entry.key} className="space-y-2">
                  <button
                    type="button"
                    id={`attribute-card-${entry.key}`}
                    onClick={() => handleSelectStat(entry.key)}
                    aria-expanded={isSelected}
                    className={`w-full min-h-[156px] text-left rounded-[2px] p-4 border transition-colors cursor-pointer flex flex-col justify-between gap-3 ${
                      isSelected
                        ? 'bg-[#16161C] border-[#DC2626]'
                        : entry.isUntrained
                          ? 'bg-[#0F0F13] border-[#24242C] hover:border-[#383844]'
                          : 'bg-[#121216] border-[#24242C] hover:border-[#383844]'
                    }`}
                  >
                    {/* Top Row: Icon, Name, Rank Letter */}
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-[2px] bg-[#0B0B0E] border flex items-center justify-center shrink-0 ${
                            entry.isUntrained ? 'border-[#24242C]' : 'border-[#383844]'
                          }`}
                        >
                          <Icon
                            className={`w-4 h-4 ${
                              entry.isUntrained ? 'text-[#52525B]' : 'text-[#DC2626]'
                            }`}
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-[10px] font-mono text-[#71717A] tabular-nums">
                            <span>#{entry.standingRank}</span>
                            <span aria-hidden="true">·</span>
                            <span>{entry.isUntrained ? 'Untrained' : `Lv.${entry.level}`}</span>
                          </div>
                          <h3
                            className={`font-display text-sm tracking-wide truncate ${
                              entry.isUntrained ? 'text-[#A1A1AA]' : 'text-[#FAFAFA]'
                            }`}
                          >
                            {entry.label}
                          </h3>
                        </div>
                      </div>

                      <div
                        className={`w-7 h-7 rounded-[2px] bg-[#0B0B0E] border flex items-center justify-center font-display text-xs shrink-0 ${getRankLetterColor(
                          entry.rankLetter
                        )}`}
                        title={entry.isUntrained ? 'Untrained attribute' : `Rank ${entry.rankLetter}`}
                      >
                        {entry.rankLetter}
                      </div>
                    </div>

                    {/* Middle: XP Bar (Trained) OR Quiet Untrained Hint */}
                    {entry.isUntrained ? (
                      <div className="space-y-1">
                        <span className="text-[11px] font-mono text-[#71717A] uppercase tracking-[0.1em] block">
                          Untrained
                        </span>
                        <p className="text-xs text-[#71717A] leading-snug">
                          {entry.untrainedHint}
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-1.5 tabular-nums">
                        <div className="flex items-center justify-between text-[11px] font-mono text-[#A1A1AA]">
                          <span>
                            {entry.xp.toLocaleString()} / {entry.xpNeeded.toLocaleString()} XP
                          </span>
                          <span className="text-[#FAFAFA]">{entry.progressPercent}%</span>
                        </div>
                        <div className="h-1.5 bg-[#0B0B0E] border border-[#24242C] rounded-[1px] overflow-hidden">
                          <div
                            className="h-full bg-[#DC2626] transition-all duration-300"
                            style={{ width: `${Math.max(2, entry.progressPercent)}%` }}
                          />
                        </div>
                      </div>
                    )}

                    {/* Bottom Row: Weekly XP + 14-day Sparkline */}
                    <div className="pt-2 border-t border-[#24242C] flex items-center justify-between gap-2 tabular-nums">
                      <span className="text-[11px] font-mono text-[#71717A]">
                        {entry.xpThisWeek > 0
                          ? `+${entry.xpThisWeek.toLocaleString()} XP / 7d`
                          : entry.isUntrained
                            ? '0 XP / 7d'
                            : 'Steady this week'}
                      </span>
                      <MiniSparkline14d
                        points={entry.sparkline14d}
                        isUntrained={entry.isUntrained}
                      />
                    </div>
                  </button>

                  {/* Mobile inline inspector expansion */}
                  {isSelected && (
                    <div className="lg:hidden bg-[#121216] border border-[#DC2626]/60 rounded-[2px] p-4">
                      <AttributeInspectorContent
                        entry={entry}
                        onClose={() => setSelectedStat(null)}
                        onNavigate={onNavigate}
                        soundEnabled={soundEnabled}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Desktop Inspector Panel */}
        <aside
          aria-label="Attribute Inspection Panel"
          className="hidden lg:block lg:col-span-5 lg:sticky lg:top-6 bg-[#121216] border border-[#24242C] rounded-[2px] p-5"
        >
          {selectedEntry ? (
            <AttributeInspectorContent
              entry={selectedEntry}
              onClose={() => setSelectedStat(null)}
              onNavigate={onNavigate}
              soundEnabled={soundEnabled}
            />
          ) : (
            <div className="py-10 px-4 text-center space-y-3">
              <div className="w-11 h-11 mx-auto rounded-[2px] bg-[#0B0B0E] border border-[#24242C] flex items-center justify-center">
                <Activity className="w-5 h-5 text-[#DC2626]" />
              </div>
              <h3 className="font-display text-base text-[#FAFAFA]">
                Select Attribute to Inspect
              </h3>
              <p className="text-xs text-[#A1A1AA] leading-relaxed max-w-xs mx-auto">
                Click any attribute card or radar vertex to view the goals, quests, and focus sessions feeding it, your last 5 XP-earning actions, and your next milestone.
              </p>
              {featuredEntry && (
                <button
                  type="button"
                  onClick={() => handleSelectStat(featuredEntry.key)}
                  className="min-h-[40px] mt-2 px-4 py-2 bg-[#0B0B0E] hover:bg-[#19191F] border border-[#383844] hover:border-[#DC2626] text-xs font-mono text-[#FAFAFA] rounded-[2px] inline-flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <TrendingUp className="w-3.5 h-3.5 text-[#DC2626]" />
                  <span>Inspect {featuredEntry.label}</span>
                </button>
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
