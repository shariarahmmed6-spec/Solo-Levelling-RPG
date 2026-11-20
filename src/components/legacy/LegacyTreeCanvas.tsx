import React, { useState, useMemo } from 'react';
import {
  LegacyTreeData,
  LegacyMilestone,
  LegacyRelic
} from '../../types';
import {
  BRANCH_CATEGORIES,
  getCurrentSeason
} from '../../data/legacyTreeData';
import {
  Calendar,
  Play
} from 'lucide-react';

interface LegacyTreeCanvasProps {
  treeData: LegacyTreeData;
  activeCalendarDays: string[];
  selectedRelic: LegacyRelic | null;
  onSelectRelic: (relic: LegacyRelic) => void;
  onSelectMilestone?: (milestone: LegacyMilestone) => void;
  soundEnabled: boolean;
  onTriggerGrowthAnimation?: () => void;
  animatingBranchCategory?: string | null;
}

type ViewMode = 'full' | 'canopy' | 'roots';

export const LegacyTreeCanvas: React.FC<LegacyTreeCanvasProps> = ({
  treeData,
  activeCalendarDays,
  onSelectRelic,
  onTriggerGrowthAnimation,
  animatingBranchCategory
}) => {
  const [viewMode, setViewMode] = useState<ViewMode>('full');
  const [hoveredNode, setHoveredNode] = useState<{ date: string; index: number; x: number; y: number } | null>(null);
  const [hoveredBranch, setHoveredBranch] = useState<string | null>(null);

  const activeSeason = useMemo(() => {
    if (!treeData.seasonalEnabled) return 'summer';
    if (treeData.seasonMode === 'auto') return getCurrentSeason();
    return treeData.seasonMode;
  }, [treeData.seasonalEnabled, treeData.seasonMode]);

  const stage = treeData.stage;
  const isSeed = stage === 'seed';
  const isSprout = stage === 'sprout';
  const isEternal = stage === 'eternal_tree' || treeData.isEternalAwakened;

  const categoryProgress = useMemo(() => {
    const counts: Record<string, number> = {
      education: 0,
      fitness: 0,
      faith: 0,
      career: 0,
      creativity: 0,
      health: 0,
      discipline: 0
    };
    treeData.milestones.forEach(m => {
      if (m.unlocked) {
        counts[m.category] = (counts[m.category] || 0) + 1;
      }
    });
    return counts;
  }, [treeData.milestones]);

  // Subtle industrial-editorial seasonal variations anchored to Graphite / White / Crimson
  const seasonTheme = useMemo(() => {
    switch (activeSeason) {
      case 'spring':
        return {
          leafColor1: '#D4D4D8',
          leafColor2: '#A1A1AA',
          bloomColor: '#DC2626',
          label: 'Spring · Renewal Cycle'
        };
      case 'summer':
        return {
          leafColor1: '#FAFAFA',
          leafColor2: '#71717A',
          bloomColor: '#EF4444',
          label: 'Summer · Peak Canopy'
        };
      case 'autumn':
        return {
          leafColor1: '#DC2626',
          leafColor2: '#991B1B',
          bloomColor: '#A1A1AA',
          label: 'Autumn · Crimson Harvest'
        };
      case 'winter':
        return {
          leafColor1: '#E4E4E7',
          leafColor2: '#52525B',
          bloomColor: '#FAFAFA',
          label: 'Winter · Frost Structure'
        };
    }
  }, [activeSeason]);

  const rootNodes = useMemo(() => {
    const days = [...activeCalendarDays].sort();
    const count = Math.max(days.length, 1);
    const nodes: { date: string; x: number; y: number; depthMeters: number; tier: number }[] = [];

    days.forEach((day, i) => {
      const progress = (i + 1) / count;
      const angle = Math.sin(i * 1.35) * 0.85;
      const depthY = 670 + progress * 340 + Math.cos(i * 2.1) * 20;
      const spreadX = 500 + angle * (180 + progress * 240) + Math.sin(i * 3.7) * 45;

      const depthMeters = Math.round(1 + progress * 120);
      const tier = depthMeters < 15 ? 1 : depthMeters < 50 ? 2 : depthMeters < 90 ? 3 : 4;

      nodes.push({
        date: day,
        x: Math.max(120, Math.min(880, spreadX)),
        y: Math.max(665, Math.min(1060, depthY)),
        depthMeters,
        tier
      });
    });

    return nodes;
  }, [activeCalendarDays]);

  const viewBox = useMemo(() => {
    if (viewMode === 'canopy') return '100 80 800 600';
    if (viewMode === 'roots') return '100 580 800 520';
    return '0 0 1000 1100';
  }, [viewMode]);

  return (
    <div className="relative w-full rounded-[2px] overflow-hidden bg-[#08080A] border border-[#24242C]">
      {/* Top Controls Overlay */}
      <div className="absolute top-3 left-3 right-3 z-10 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="flex items-center gap-2 pointer-events-auto bg-[#0B0B0E]/95 px-3 py-1.5 rounded-[2px] border border-[#24242C] text-[11px] font-mono">
          <span className={`font-bold uppercase tracking-wider ${isEternal ? 'text-[#DC2626]' : 'text-[#FAFAFA]'}`}>
            {stage.replace('_', ' ')}
          </span>
          <span className="text-[#383844]" aria-hidden="true">/</span>
          <span className="text-[#A1A1AA]">{seasonTheme.label}</span>
        </div>

        <div className="flex items-center gap-1 pointer-events-auto bg-[#0B0B0E]/95 p-1 rounded-[2px] border border-[#24242C]">
          <button
            type="button"
            onClick={() => setViewMode('canopy')}
            className={`px-2.5 py-1.5 rounded-[2px] text-[10px] font-mono tracking-wider transition-colors cursor-pointer ${
              viewMode === 'canopy'
                ? 'bg-[#DC2626] text-white font-bold'
                : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
            }`}
          >
            CANOPY
          </button>
          <button
            type="button"
            onClick={() => setViewMode('roots')}
            className={`px-2.5 py-1.5 rounded-[2px] text-[10px] font-mono tracking-wider transition-colors cursor-pointer ${
              viewMode === 'roots'
                ? 'bg-[#DC2626] text-white font-bold'
                : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
            }`}
          >
            ROOTS
          </button>
          <button
            type="button"
            onClick={() => setViewMode('full')}
            className={`px-2.5 py-1.5 rounded-[2px] text-[10px] font-mono tracking-wider transition-colors cursor-pointer ${
              viewMode === 'full'
                ? 'bg-[#DC2626] text-white font-bold'
                : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
            }`}
          >
            PANORAMIC
          </button>

          {onTriggerGrowthAnimation && (
            <button
              type="button"
              onClick={onTriggerGrowthAnimation}
              title="Trigger growth pulse"
              className="ml-1 px-2.5 py-1.5 rounded-[2px] bg-[#121216] hover:bg-[#19191F] text-[#FAFAFA] border border-[#383844] hover:border-[#DC2626] text-[10px] font-mono flex items-center gap-1 cursor-pointer transition-colors"
            >
              <Play className="w-2.5 h-2.5 text-[#DC2626] fill-[#DC2626]" />
              <span>SURGE</span>
            </button>
          )}
        </div>
      </div>

      {/* SVG Canvas */}
      <svg
        viewBox={viewBox}
        className="w-full h-auto max-h-[750px] transition-all duration-500 select-none"
      >
        <defs>
          <linearGradient id="trunkGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#121216" />
            <stop offset="35%" stopColor="#26262E" />
            <stop offset="65%" stopColor="#1A1A20" />
            <stop offset="100%" stopColor="#0B0B0E" />
          </linearGradient>

          <linearGradient id="trunkEnergy" x1="0%" y1="100%" x2="0%" y2="0%">
            <stop offset="0%" stopColor="#DC2626" stopOpacity="0.9" />
            <stop offset="50%" stopColor="#EF4444" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#FAFAFA" stopOpacity="0.9" />
          </linearGradient>

          <linearGradient id="soilLayers" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#121216" />
            <stop offset="25%" stopColor="#0B0B0E" />
            <stop offset="60%" stopColor="#08080A" />
            <stop offset="100%" stopColor="#060608" />
          </linearGradient>
        </defs>

        {/* Ambient Structural Reference Points */}
        <g opacity="0.45">
          <circle cx="200" cy="180" r="1.5" fill="#71717A" />
          <circle cx="340" cy="120" r="1.5" fill="#DC2626" />
          <circle cx="750" cy="150" r="1.5" fill="#71717A" />
          <circle cx="820" cy="280" r="1.5" fill="#A1A1AA" />
          <circle cx="630" cy="90" r="2" fill="#DC2626" opacity="0.7" />
          <circle cx="150" cy="360" r="1.5" fill="#71717A" />
          <circle cx="870" cy="420" r="1.5" fill="#52525B" />
        </g>

        {/* SUBTERRANEAN SECTION (y >= 650) */}
        <g id="subterranean-world">
          <path
            d="M 0 650 Q 250 635, 500 645 T 1000 650 L 1000 1100 L 0 1100 Z"
            fill="url(#soilLayers)"
          />

          <path
            d="M 0 740 Q 500 730, 1000 745"
            stroke="#24242C"
            strokeWidth="1"
            strokeDasharray="6 8"
            fill="none"
          />
          <text x="30" y="735" fill="#71717A" fontSize="9" fontFamily="monospace" letterSpacing="1">
            STRATA I · TOPSOIL FOUNDATION (DAYS 1–14)
          </text>

          <path
            d="M 0 850 Q 480 860, 1000 845"
            stroke="#1F1F26"
            strokeWidth="1"
            strokeDasharray="8 10"
            fill="none"
          />
          <text x="30" y="845" fill="#52525B" fontSize="9" fontFamily="monospace" letterSpacing="1">
            STRATA II · IRON ROCK (DAYS 15–45)
          </text>

          <path
            d="M 0 960 Q 520 950, 1000 965"
            stroke="#19191F"
            strokeWidth="1"
            strokeDasharray="10 12"
            fill="none"
          />
          <text x="30" y="955" fill="#3F3F46" fontSize="9" fontFamily="monospace" letterSpacing="1">
            STRATA III · SOVEREIGN BEDROCK (DAYS 46+)
          </text>

          {/* Root Network */}
          <g id="root-network">
            <path
              d="M 480 650 Q 460 720, 390 790 T 260 920 T 180 1020"
              stroke="#52525B"
              strokeWidth={Math.max(2, categoryProgress.discipline * 1.5)}
              strokeOpacity="0.6"
              fill="none"
            />
            <path
              d="M 520 650 Q 540 730, 610 810 T 740 930 T 820 1030"
              stroke="#52525B"
              strokeWidth={Math.max(2, categoryProgress.discipline * 1.5)}
              strokeOpacity="0.6"
              fill="none"
            />
            <path
              d="M 500 650 Q 505 760, 495 870 T 500 1060"
              stroke="#DC2626"
              strokeWidth={Math.max(3, categoryProgress.discipline * 2)}
              strokeOpacity="0.8"
              fill="none"
            />
            <path
              d="M 490 690 Q 420 740, 330 790 T 200 860"
              stroke="#383844"
              strokeWidth="1.8"
              fill="none"
            />
            <path
              d="M 510 710 Q 590 760, 670 820 T 800 880"
              stroke="#383844"
              strokeWidth="1.8"
              fill="none"
            />

            {/* Subterranean Calendar Nodes */}
            {rootNodes.map((node, idx) => {
              const isHovered = hoveredNode?.date === node.date;
              return (
                <g
                  key={node.date + idx}
                  className="cursor-pointer transition-transform duration-200 hover:scale-125"
                  onMouseEnter={() => setHoveredNode({ date: node.date, index: idx, x: node.x, y: node.y })}
                  onMouseLeave={() => setHoveredNode(null)}
                >
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r={isHovered ? 6 : 3.5}
                    fill={node.tier === 4 ? '#DC2626' : node.tier === 3 ? '#FAFAFA' : '#71717A'}
                    opacity={isHovered ? 1 : 0.9}
                  />
                  {idx === rootNodes.length - 1 && (
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r="8"
                      fill="none"
                      stroke="#DC2626"
                      strokeWidth="1.2"
                      opacity="0.85"
                    />
                  )}
                </g>
              );
            })}
          </g>

          {/* Root Summary Readout */}
          <g transform="translate(500, 1075)">
            <rect
              x="-180"
              y="-14"
              width="360"
              height="26"
              rx="2"
              fill="#0B0B0E"
              stroke="#24242C"
              strokeWidth="1"
            />
            <text
              textAnchor="middle"
              y="3"
              fill="#A1A1AA"
              fontSize="10"
              fontFamily="monospace"
              letterSpacing="1"
            >
              ROOT NETWORK · {rootNodes.length} ACTIVE DAYS ANCHORED
            </text>
          </g>
        </g>

        {/* Horizon / Ground Line */}
        <g id="ground-surface">
          <path
            d="M 0 650 Q 250 635, 500 645 T 1000 650 L 1000 656 L 0 656 Z"
            fill="#19191F"
          />
          <path
            d="M 120 648 Q 300 638, 500 644 T 880 648"
            stroke="#383844"
            strokeWidth="2.5"
            fill="none"
          />
          <path
            d="M 380 644 Q 500 640, 620 644"
            stroke="#DC2626"
            strokeWidth="2"
            fill="none"
          />
        </g>

        {/* CANOPY & TRUNK */}
        {isSeed ? (
          <g id="seed-stage" transform="translate(500, 638)">
            <circle cx="0" cy="-6" r="38" fill="none" stroke="#383844" strokeWidth="1" strokeDasharray="4 6" />
            <circle cx="0" cy="-6" r="24" fill="#DC2626" fillOpacity="0.08" />
            <circle cx="0" cy="-6" r="14" fill="#DC2626" fillOpacity="0.16" />

            <ellipse
              cx="0"
              cy="-6"
              rx="9"
              ry="13"
              fill="url(#trunkEnergy)"
              stroke="#FAFAFA"
              strokeWidth="1.5"
            />
            <circle cx="0" cy="-18" r="2.5" fill="#DC2626" />

            <text
              textAnchor="middle"
              y="-55"
              fill="#FAFAFA"
              fontSize="15"
              fontWeight="bold"
              letterSpacing="2"
              fontFamily="monospace"
            >
              THE SEED OF AWAKENING
            </text>
            <text
              textAnchor="middle"
              y="-36"
              fill="#A1A1AA"
              fontSize="11"
              fontFamily="monospace"
              letterSpacing="1"
            >
              &ldquo;Every legacy begins with a single choice.&rdquo;
            </text>
          </g>
        ) : isSprout ? (
          <g id="sprout-stage" transform="translate(500, 642)">
            <path
              d="M 0 0 Q -2 -35, 0 -65"
              stroke="url(#trunkEnergy)"
              strokeWidth="5"
              strokeLinecap="butt"
              fill="none"
            />
            <path
              d="M 0 -60 Q -30 -75, -25 -50 Q -10 -45, 0 -58"
              fill="#26262E"
              stroke="#A1A1AA"
              strokeWidth="1.2"
            />
            <path
              d="M 0 -64 Q 30 -80, 25 -54 Q 10 -48, 0 -62"
              fill="#DC2626"
              stroke="#FAFAFA"
              strokeWidth="1.2"
            />
            <circle cx="0" cy="-68" r="3" fill="#FAFAFA" />
          </g>
        ) : (
          <g id="living-tree-body">
            {/* Central Trunk */}
            <g id="trunk">
              <path
                d="M 430 648
                   C 460 550, 450 450, 465 380
                   C 475 320, 480 270, 500 220
                   C 520 270, 525 320, 535 380
                   C 550 450, 540 550, 570 648
                   Z"
                fill="url(#trunkGrad)"
                stroke="#383844"
                strokeWidth="1.5"
              />

              <path
                d="M 500 645
                   C 485 530, 515 420, 495 340
                   C 485 290, 505 250, 500 220"
                stroke="url(#trunkEnergy)"
                strokeWidth={isEternal ? 6 : 3.5}
                strokeLinecap="round"
                fill="none"
                opacity="0.9"
              />
            </g>

            {/* 1. KNOWLEDGE BRANCH (Education) */}
            {categoryProgress.education > 0 && (
              <g
                id="branch-education"
                className="cursor-pointer transition-opacity"
                onMouseEnter={() => setHoveredBranch('education')}
                onMouseLeave={() => setHoveredBranch(null)}
              >
                <path
                  d="M 475 350
                     C 410 330, 340 300, 270 240
                     C 230 200, 200 170, 160 150"
                  stroke="#A1A1AA"
                  strokeWidth={categoryProgress.education * 2.2}
                  strokeLinecap="round"
                  fill="none"
                  opacity={animatingBranchCategory === 'education' ? 1 : 0.9}
                />
                {categoryProgress.education >= 2 && (
                  <path
                    d="M 330 295 C 290 260, 260 220, 230 200"
                    stroke="#71717A"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    fill="none"
                  />
                )}
                {categoryProgress.education >= 3 && (
                  <path
                    d="M 230 210 C 200 190, 180 150, 150 120"
                    stroke="#D4D4D8"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    fill="none"
                  />
                )}
                <circle cx="270" cy="235" r={16 + categoryProgress.education * 3} fill={seasonTheme.leafColor2} fillOpacity="0.25" />
                <circle cx="210" cy="180" r={14 + categoryProgress.education * 3} fill={seasonTheme.leafColor1} fillOpacity="0.22" />
                <circle cx="155" cy="145" r={12 + categoryProgress.education * 3} fill={seasonTheme.bloomColor} fillOpacity="0.28" />
              </g>
            )}

            {/* 2. STRENGTH BRANCH (Fitness - Crimson) */}
            {categoryProgress.fitness > 0 && (
              <g
                id="branch-fitness"
                className="cursor-pointer transition-opacity"
                onMouseEnter={() => setHoveredBranch('fitness')}
                onMouseLeave={() => setHoveredBranch(null)}
              >
                <path
                  d="M 525 350
                     C 590 330, 660 300, 730 240
                     C 770 200, 800 170, 840 150"
                  stroke="#DC2626"
                  strokeWidth={categoryProgress.fitness * 2.2}
                  strokeLinecap="round"
                  fill="none"
                  opacity={animatingBranchCategory === 'fitness' ? 1 : 0.9}
                />
                {categoryProgress.fitness >= 2 && (
                  <path
                    d="M 670 295 C 710 260, 740 220, 770 200"
                    stroke="#EF4444"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    fill="none"
                  />
                )}
                {categoryProgress.fitness >= 3 && (
                  <path
                    d="M 770 210 C 800 190, 820 150, 850 120"
                    stroke="#EF4444"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    fill="none"
                  />
                )}
                <circle cx="730" cy="235" r={16 + categoryProgress.fitness * 3} fill="#DC2626" fillOpacity="0.24" />
                <circle cx="790" cy="180" r={14 + categoryProgress.fitness * 3} fill="#991B1B" fillOpacity="0.28" />
                <circle cx="845" cy="145" r={12 + categoryProgress.fitness * 3} fill={seasonTheme.leafColor1} fillOpacity="0.25" />
              </g>
            )}

            {/* 3. LIGHT BRANCH (Faith - Crown Apex) */}
            {categoryProgress.faith > 0 && (
              <g
                id="branch-faith"
                className="cursor-pointer transition-opacity"
                onMouseEnter={() => setHoveredBranch('faith')}
                onMouseLeave={() => setHoveredBranch(null)}
              >
                <path
                  d="M 500 220
                     C 490 170, 510 130, 500 70"
                  stroke="#FAFAFA"
                  strokeWidth={categoryProgress.faith * 2.4}
                  strokeLinecap="round"
                  fill="none"
                />
                {categoryProgress.faith >= 2 && (
                  <path
                    d="M 498 160 C 460 130, 440 90, 430 60"
                    stroke="#A1A1AA"
                    strokeWidth="2"
                    fill="none"
                  />
                )}
                {categoryProgress.faith >= 3 && (
                  <path
                    d="M 502 160 C 540 130, 560 90, 570 60"
                    stroke="#A1A1AA"
                    strokeWidth="2"
                    fill="none"
                  />
                )}
                <circle cx="500" cy="70" r={18 + categoryProgress.faith * 4} fill="#DC2626" fillOpacity="0.22" />
                <circle cx="500" cy="70" r="7" fill="#FAFAFA" />
              </g>
            )}

            {/* 4. PROSPERITY BRANCH (Career) */}
            {categoryProgress.career > 0 && (
              <g
                id="branch-career"
                className="cursor-pointer transition-opacity"
                onMouseEnter={() => setHoveredBranch('career')}
                onMouseLeave={() => setHoveredBranch(null)}
              >
                <path
                  d="M 460 450
                     C 380 440, 310 430, 240 400
                     C 190 380, 150 350, 110 320"
                  stroke="#D4D4D8"
                  strokeWidth={categoryProgress.career * 2}
                  strokeLinecap="round"
                  fill="none"
                />
                {categoryProgress.career >= 2 && (
                  <path d="M 290 425 C 240 430, 190 415, 140 400" stroke="#71717A" strokeWidth="2" fill="none" />
                )}
                <circle cx="230" cy="400" r={14 + categoryProgress.career * 2.5} fill={seasonTheme.leafColor2} fillOpacity="0.26" />
                <circle cx="120" cy="325" r={12 + categoryProgress.career * 2.5} fill={seasonTheme.bloomColor} fillOpacity="0.28" />
              </g>
            )}

            {/* 5. INSPIRATION BRANCH (Creativity) */}
            {categoryProgress.creativity > 0 && (
              <g
                id="branch-creativity"
                className="cursor-pointer transition-opacity"
                onMouseEnter={() => setHoveredBranch('creativity')}
                onMouseLeave={() => setHoveredBranch(null)}
              >
                <path
                  d="M 540 450
                     C 620 440, 690 430, 760 400
                     C 810 380, 850 350, 890 320"
                  stroke="#A1A1AA"
                  strokeWidth={categoryProgress.creativity * 2}
                  strokeLinecap="round"
                  fill="none"
                />
                {categoryProgress.creativity >= 2 && (
                  <path d="M 710 425 C 760 430, 810 415, 860 400" stroke="#71717A" strokeWidth="2" fill="none" />
                )}
                <circle cx="770" cy="400" r={14 + categoryProgress.creativity * 2.5} fill={seasonTheme.leafColor2} fillOpacity="0.26" />
                <circle cx="880" cy="325" r={12 + categoryProgress.creativity * 2.5} fill={seasonTheme.leafColor1} fillOpacity="0.28" />
              </g>
            )}

            {/* 6. VITALITY BRANCH (Health) */}
            {categoryProgress.health > 0 && (
              <g
                id="branch-health"
                className="cursor-pointer transition-opacity"
                onMouseEnter={() => setHoveredBranch('health')}
                onMouseLeave={() => setHoveredBranch(null)}
              >
                <path
                  d="M 485 410
                     C 430 400, 390 360, 350 330
                     C 310 300, 280 260, 250 220"
                  stroke="#71717A"
                  strokeWidth={categoryProgress.health * 1.8}
                  strokeLinecap="round"
                  fill="none"
                />
                <circle cx="340" cy="325" r={12 + categoryProgress.health * 2.5} fill={seasonTheme.leafColor2} fillOpacity="0.3" />
                <circle cx="260" cy="230" r={10 + categoryProgress.health * 2.5} fill={seasonTheme.bloomColor} fillOpacity="0.3" />
              </g>
            )}

            {/* HIDDEN LEGACY RELICS EMBEDDED ON BRANCHES */}
            <g id="hidden-relics-on-tree">
              {treeData.relics.map(relic => {
                if (!relic.unlocked) return null;

                let rx = 500;
                let ry = 250;
                if (relic.id === 'crystal_fruit') {
                  rx = 180;
                  ry = 160;
                } else if (relic.id === 'golden_leaf') {
                  rx = 130;
                  ry = 340;
                } else if (relic.id === 'ancient_rune') {
                  rx = 500;
                  ry = 65;
                } else if (relic.id === 'shadow_seed') {
                  rx = 820;
                  ry = 160;
                } else if (relic.id === 'eternal_bloom') {
                  rx = 500;
                  ry = 635;
                }

                return (
                  <g
                    key={relic.id}
                    transform={`translate(${rx}, ${ry})`}
                    className="cursor-pointer transition-transform hover:scale-125"
                    onClick={() => onSelectRelic(relic)}
                  >
                    <circle cx="0" cy="0" r="14" fill="#DC2626" fillOpacity="0.18" />
                    <circle cx="0" cy="0" r="9.5" fill="#08080A" stroke="#DC2626" strokeWidth="2" />
                    <circle cx="0" cy="0" r="4" fill="#FAFAFA" />
                  </g>
                );
              })}
            </g>
          </g>
        )}
      </svg>

      {/* Interactive Tooltip on Root Hover */}
      {hoveredNode && (
        <div className="absolute bottom-16 left-1/2 -translate-x-1/2 bg-[#121216] px-4 py-2 rounded-[2px] border border-[#383844] flex items-center gap-3 z-30 pointer-events-none">
          <Calendar className="w-4 h-4 text-[#DC2626]" />
          <div className="text-[11px] font-mono tabular-nums">
            <div className="text-[#FAFAFA] font-bold">Anchor Node: {hoveredNode.date}</div>
            <div className="text-[#A1A1AA] text-[10px]">
              Depth: ~{hoveredNode.depthMeters}m · Record #{hoveredNode.index + 1}
            </div>
          </div>
        </div>
      )}

      {/* Interactive Tooltip on Branch Hover */}
      {hoveredBranch && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 bg-[#121216] px-4 py-2 rounded-[2px] border border-[#383844] z-30 pointer-events-none">
          <div className="text-xs font-mono font-bold text-[#FAFAFA] uppercase tracking-wide">
            {BRANCH_CATEGORIES[hoveredBranch as keyof typeof BRANCH_CATEGORIES]?.branchName}
          </div>
          <div className="text-[10px] text-[#A1A1AA] font-mono tabular-nums">
            Tier {categoryProgress[hoveredBranch] || 0} / 4 · {BRANCH_CATEGORIES[hoveredBranch as keyof typeof BRANCH_CATEGORIES]?.description}
          </div>
        </div>
      )}
    </div>
  );
};
