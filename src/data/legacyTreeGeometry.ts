import {
  GrowthCategory,
  LegacyMilestone,
  LegacyRelic,
  LegacyTreeData
} from '../types';
import { BRANCH_CATEGORIES, getStageDefinition } from './legacyTreeData';

export interface WorldBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface TreeBranchGeometry {
  id: string;
  milestone: LegacyMilestone;
  category: GrowthCategory;
  branchName: string;
  isGrown: boolean;
  level: number; // 1..4
  anchorX: number;
  anchorY: number;
  ctrl1X: number;
  ctrl1Y: number;
  ctrl2X: number;
  ctrl2Y: number;
  tipX: number;
  tipY: number;
  path: string;
  subTwigPath?: string;
  strokeWidth: number;
  angleRad: number;
}

export interface TreeLeafGeometry {
  id: string;
  index: number;
  x: number;
  y: number;
  angleDeg: number;
  scale: number;
  variant: 0 | 1 | 2;
  branchId: string | null;
  representsLeaves: number; // 1 for individual leaf, >1 when clustered for large leaf counts
}

export interface TreeRootNodeGeometry {
  date: string;
  index: number;
  x: number;
  y: number;
  depthMeters: number;
  tier: 1 | 2 | 3;
  stratumLabel: string;
  tendrilPath: string;
}

export interface TreeRelicSlotGeometry {
  relic: LegacyRelic;
  rootX: number;
  rootY: number;
  canopyX: number;
  canopyY: number;
  slotIndex: number;
}

export interface LegacyTreeGeometry {
  groundY: number;
  centerX: number;
  isSeed: boolean;
  trunkHeight: number;
  trunkBaseHalfWidth: number;
  trunkTopHalfWidth: number;
  trunkCrownY: number;
  trunkSilhouettePath: string;
  trunkVeinPath: string;
  trunkBarkPaths: string[];
  branches: TreeBranchGeometry[];
  grownBranches: TreeBranchGeometry[];
  lockedBranches: TreeBranchGeometry[];
  leaves: TreeLeafGeometry[];
  totalLeavesRepresented: number;
  rootMaxDepthY: number;
  rootMainPaths: { path: string; strokeWidth: number; isPrimary: boolean }[];
  rootNodes: TreeRootNodeGeometry[];
  relicSlots: TreeRelicSlotGeometry[];
  canopyBounds: WorldBox;
  rootsBounds: WorldBox;
  panoramicBounds: WorldBox;
}

export const GROUND_Y = 620;
export const CENTER_X = 500;
const MAX_RENDERED_LEAF_NODES = 240;

// Deterministic PRNG helper (Mulberry32-style hash in [0, 1))
function hash01(seed: number): number {
  let t = (seed + 0x6d2b79f5) | 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function evalCubicBezier(
  t: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  x3: number,
  y3: number
): { x: number; y: number; tangentRad: number } {
  const mt = 1 - t;
  const mt2 = mt * mt;
  const t2 = t * t;
  const x = mt2 * mt * x0 + 3 * mt2 * t * x1 + 3 * mt * t2 * x2 + t2 * t * x3;
  const y = mt2 * mt * y0 + 3 * mt2 * t * y1 + 3 * mt * t2 * y2 + t2 * t * y3;

  const dx = 3 * mt2 * (x1 - x0) + 6 * mt * t * (x2 - x1) + 3 * t2 * (x3 - x2);
  const dy = 3 * mt2 * (y1 - y0) + 6 * mt * t * (y2 - y1) + 3 * t2 * (y3 - y2);
  const tangentRad = Math.atan2(dy, dx);
  return { x, y, tangentRad };
}

function expandBox(box: WorldBox, x: number, y: number, margin: number = 0): void {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return;
  if (x - margin < box.minX) box.minX = x - margin;
  if (x + margin > box.maxX) box.maxX = x + margin;
  if (y - margin < box.minY) box.minY = y - margin;
  if (y + margin > box.maxY) box.maxY = y + margin;
}

interface PillarLayoutSpec {
  // Base trunk height fraction where tier 1 attaches (0 = ground, 1 = crown apex)
  trunkFrac: number;
  // Base angle in degrees (-90 = straight up, -180 = pure left, 0 = pure right)
  baseAngleDeg: number;
  // Angular spread per tier
  tierAngleStepDeg: number;
  // Base length scale multiplier
  lengthScale: number;
  // Side sign for trunk collar offset (-1 left, 0 center, 1 right)
  side: -1 | 0 | 1;
}

const PILLAR_LAYOUT: Record<GrowthCategory, PillarLayoutSpec> = {
  career: {
    trunkFrac: 0.44,
    baseAngleDeg: -160,
    tierAngleStepDeg: 7,
    lengthScale: 1.0,
    side: -1
  },
  creativity: {
    trunkFrac: 0.46,
    baseAngleDeg: -20,
    tierAngleStepDeg: -7,
    lengthScale: 1.0,
    side: 1
  },
  discipline: {
    trunkFrac: 0.56,
    baseAngleDeg: -146,
    tierAngleStepDeg: -5,
    lengthScale: 0.94,
    side: -1
  },
  health: {
    trunkFrac: 0.62,
    baseAngleDeg: -34,
    tierAngleStepDeg: 5,
    lengthScale: 0.94,
    side: 1
  },
  education: {
    trunkFrac: 0.76,
    baseAngleDeg: -130,
    tierAngleStepDeg: 6,
    lengthScale: 1.04,
    side: -1
  },
  fitness: {
    trunkFrac: 0.76,
    baseAngleDeg: -50,
    tierAngleStepDeg: -6,
    lengthScale: 1.04,
    side: 1
  },
  faith: {
    trunkFrac: 0.96,
    baseAngleDeg: -90,
    tierAngleStepDeg: 10,
    lengthScale: 0.92,
    side: 0
  }
};

/**
 * Pure, deterministic SVG geometry builder for the Legacy Tree.
 * Trunk height, thickness, 28 branches (grown vs locked ghost buds), exact/clustered leaves,
 * subterranean root depth + active day nodes, 5 relic slots, and tight auto-fit camera boxes
 * are all computed directly from real user data.
 */
export function buildLegacyTreeGeometry(
  treeData: LegacyTreeData,
  activeDays: string[]
): LegacyTreeGeometry {
  const milestones = Array.isArray(treeData.milestones) ? treeData.milestones : [];
  const relics = Array.isArray(treeData.relics) ? treeData.relics : [];
  const safeActiveDays = Array.isArray(activeDays) ? [...activeDays].sort() : [];
  const activeCount = safeActiveDays.length;
  const totalLeaves = Math.max(0, Math.floor(treeData.totalLeaves || 0));
  const unlockedCount = milestones.filter((m) => m.unlocked).length;
  const stageDef = getStageDefinition(treeData.stage);

  const isSeed = treeData.stage === 'seed' && unlockedCount === 0 && totalLeaves === 0 && activeCount === 0;

  // Smooth, proportional scaling of trunk & canopy from real totals + stage
  // Seed: 0 height (seed core). Sprout (1 day, 5 leaves): ~145px.
  // Young Tree (11 days, 83 leaves, 2 branches): ~275px tall with real presence.
  // Ancient / Eternal (60+ days, 400+ leaves, 26+ branches): ~385px tall.
  const leafFactor = Math.min(1, Math.sqrt(totalLeaves / 380));
  const branchFactor = Math.min(1, unlockedCount / 22);
  const dayFactor = Math.min(1, Math.sqrt(activeCount / 90));
  const stageFactor = stageDef.index / 6;
  const maturity = isSeed
    ? 0
    : Math.min(1, 0.14 + stageFactor * 0.28 + leafFactor * 0.30 + branchFactor * 0.18 + dayFactor * 0.10);

  const trunkHeight = isSeed ? 0 : Math.round(145 + maturity * 235);
  const trunkBaseHalfWidth = isSeed ? 0 : Math.round(14 + maturity * 30);
  const trunkTopHalfWidth = isSeed ? 0 : Math.round(4 + maturity * 10);
  const trunkCrownY = GROUND_Y - trunkHeight;

  // Build organic tapered trunk silhouette
  const midY1 = GROUND_Y - trunkHeight * 0.34;
  const midY2 = GROUND_Y - trunkHeight * 0.72;
  const waistHalf = trunkBaseHalfWidth * 0.56;
  const upperHalf = trunkTopHalfWidth * 1.45;
  const sway = isSeed ? 0 : Math.round(6 * Math.sin(maturity * 2.2));

  const trunkSilhouettePath = isSeed
    ? ''
    : [
        `M ${CENTER_X - trunkBaseHalfWidth - 10} ${GROUND_Y + 6}`,
        `C ${CENTER_X - trunkBaseHalfWidth * 0.9} ${GROUND_Y - trunkHeight * 0.14}, ${CENTER_X - waistHalf - sway * 0.4} ${midY1}, ${CENTER_X - upperHalf + sway * 0.5} ${midY2}`,
        `C ${CENTER_X - trunkTopHalfWidth} ${trunkCrownY + trunkHeight * 0.14}, ${CENTER_X - trunkTopHalfWidth * 0.7} ${trunkCrownY + 8}, ${CENTER_X} ${trunkCrownY}`,
        `C ${CENTER_X + trunkTopHalfWidth * 0.7} ${trunkCrownY + 8}, ${CENTER_X + trunkTopHalfWidth} ${trunkCrownY + trunkHeight * 0.14}, ${CENTER_X + upperHalf + sway * 0.5} ${midY2}`,
        `C ${CENTER_X + waistHalf - sway * 0.4} ${midY1}, ${CENTER_X + trunkBaseHalfWidth * 0.9} ${GROUND_Y - trunkHeight * 0.14}, ${CENTER_X + trunkBaseHalfWidth + 10} ${GROUND_Y + 6}`,
        'Z'
      ].join(' ');

  const trunkVeinPath = isSeed
    ? ''
    : `M ${CENTER_X} ${GROUND_Y + 2} C ${CENTER_X - 5} ${midY1}, ${CENTER_X + 6} ${midY2}, ${CENTER_X} ${trunkCrownY + 6}`;

  const trunkBarkPaths: string[] = isSeed
    ? []
    : [
        `M ${CENTER_X - trunkBaseHalfWidth * 0.55} ${GROUND_Y - 10} Q ${CENTER_X - waistHalf * 0.45} ${midY1 + 10}, ${CENTER_X - upperHalf * 0.4} ${midY2 + 24}`,
        `M ${CENTER_X + trunkBaseHalfWidth * 0.52} ${GROUND_Y - 14} Q ${CENTER_X + waistHalf * 0.4} ${midY1}, ${CENTER_X + upperHalf * 0.35} ${midY2 + 18}`
      ];

  // Build exact 28 branch geometries (1-to-1 with milestones)
  const branchReachScale = isSeed ? 0.55 : 0.62 + maturity * 0.52;
  const branches: TreeBranchGeometry[] = [];
  const pillarLastTip: Partial<Record<GrowthCategory, { x: number; y: number }>> = {};

  // Group milestones by category sorted by branchLevel 1..4 so tiers chain naturally
  const byCategory: Record<GrowthCategory, LegacyMilestone[]> = {
    education: [],
    fitness: [],
    faith: [],
    career: [],
    creativity: [],
    health: [],
    discipline: []
  };
  milestones.forEach((m) => {
    if (byCategory[m.category]) {
      byCategory[m.category].push(m);
    }
  });
  (Object.keys(byCategory) as GrowthCategory[]).forEach((cat) => {
    byCategory[cat].sort((a, b) => a.branchLevel - b.branchLevel);
  });

  const effectiveTrunkH = isSeed ? 110 : trunkHeight;

  (Object.keys(byCategory) as GrowthCategory[]).forEach((category) => {
    const spec = PILLAR_LAYOUT[category];
    const meta = BRANCH_CATEGORIES[category];
    const list = byCategory[category];

    list.forEach((milestone, tierIdx) => {
      const tier = tierIdx + 1; // 1..4
      const isGrown = Boolean(milestone.unlocked);

      // Tier 1 anchors on the trunk; tiers 2..4 branch gracefully off the previous tier or higher trunk fork
      let anchorX: number;
      let anchorY: number;

      if (tier === 1 || !pillarLastTip[category]) {
        const yFrac = Math.min(0.97, spec.trunkFrac + (tier - 1) * 0.04);
        anchorY = GROUND_Y - effectiveTrunkH * yFrac;
        const halfWAtY = isSeed
          ? 2
          : trunkBaseHalfWidth * (1 - yFrac) + trunkTopHalfWidth * yFrac;
        anchorX = CENTER_X + spec.side * halfWAtY * 0.72;
      } else {
        // Branch off 72% along parent or parent tip so every bough forms a real connected limb
        const parentTip = pillarLastTip[category]!;
        anchorX = parentTip.x;
        anchorY = parentTip.y;
      }

      // Compute organic outward + upward angle for this tier
      const fanOffset =
        category === 'faith'
          ? (tier === 1 ? 0 : tier === 2 ? -24 : tier === 3 ? 24 : 0)
          : spec.tierAngleStepDeg * (tier - 1) + (tier % 2 === 0 ? -7 : 5);
      const angleDeg = spec.baseAngleDeg + fanOffset;
      const angleRad = (angleDeg * Math.PI) / 180;

      // Grown branches extend full organic length; locked ghost buds stay compact & airy
      const baseSegLen = (tier === 1 ? 92 : tier === 2 ? 68 : tier === 3 ? 58 : 50) * spec.lengthScale;
      const length = baseSegLen * branchReachScale * (isGrown ? 1.05 : 0.72);

      const tipX = anchorX + Math.cos(angleRad) * length;
      const tipY = Math.min(GROUND_Y - 36, anchorY + Math.sin(angleRad) * length);

      // Curvature perpendicular to branch vector for graceful natural sweep
      const perpX = -Math.sin(angleRad);
      const perpY = Math.cos(angleRad);
      const curveSign = spec.side === 0 ? (tier % 2 === 0 ? -1 : 1) : spec.side;
      const curveMag = length * 0.16 * curveSign;

      const ctrl1X = anchorX + (tipX - anchorX) * 0.36 + perpX * curveMag;
      const ctrl1Y = anchorY + (tipY - anchorY) * 0.36 + perpY * curveMag - length * 0.08;
      const ctrl2X = anchorX + (tipX - anchorX) * 0.74 - perpX * curveMag * 0.35;
      const ctrl2Y = anchorY + (tipY - anchorY) * 0.74 - perpY * curveMag * 0.35 - length * 0.05;

      const path = `M ${anchorX.toFixed(1)} ${anchorY.toFixed(1)} C ${ctrl1X.toFixed(1)} ${ctrl1Y.toFixed(1)}, ${ctrl2X.toFixed(1)} ${ctrl2Y.toFixed(1)}, ${tipX.toFixed(1)} ${tipY.toFixed(1)}`;

      // Secondary architectural fork twig on grown branches
      let subTwigPath: string | undefined;
      if (isGrown) {
        const midPt = evalCubicBezier(0.58, anchorX, anchorY, ctrl1X, ctrl1Y, ctrl2X, ctrl2Y, tipX, tipY);
        const twigAngle = angleRad + (tier % 2 === 0 ? -0.48 : 0.48);
        const twigLen = length * 0.38;
        const twigEndX = midPt.x + Math.cos(twigAngle) * twigLen;
        const twigEndY = Math.min(GROUND_Y - 40, midPt.y + Math.sin(twigAngle) * twigLen);
        const twigCtrlX = midPt.x + Math.cos(twigAngle) * twigLen * 0.5;
        const twigCtrlY = midPt.y + Math.sin(twigAngle) * twigLen * 0.5 - 6;
        subTwigPath = `M ${midPt.x.toFixed(1)} ${midPt.y.toFixed(1)} Q ${twigCtrlX.toFixed(1)} ${twigCtrlY.toFixed(1)}, ${twigEndX.toFixed(1)} ${twigEndY.toFixed(1)}`;
      }

      const strokeWidth = isGrown
        ? Math.max(2.6, (6.4 - tier * 1.05) * (0.78 + maturity * 0.35))
        : Math.max(1.2, 2.1 - tier * 0.2);

      // Update chain anchor for next tier (use mid-upper point if current is grown, else keep compact)
      const chainPt = evalCubicBezier(0.84, anchorX, anchorY, ctrl1X, ctrl1Y, ctrl2X, ctrl2Y, tipX, tipY);
      pillarLastTip[category] = { x: chainPt.x, y: chainPt.y };

      branches.push({
        id: milestone.id,
        milestone,
        category,
        branchName: meta.branchName,
        isGrown,
        level: tier,
        anchorX,
        anchorY,
        ctrl1X,
        ctrl1Y,
        ctrl2X,
        ctrl2Y,
        tipX,
        tipY,
        path,
        subTwigPath,
        strokeWidth,
        angleRad
      });
    });
  });

  const grownBranches = branches.filter((b) => b.isGrown);
  const lockedBranches = branches.filter((b) => !b.isGrown);

  // Build Leaves distributed strictly from real totalLeaves along unlocked branches + upper trunk/crown
  const leaves: TreeLeafGeometry[] = [];
  let totalLeavesRepresented = 0;

  if (totalLeaves > 0 && !isSeed) {
    const nodeCount = Math.min(totalLeaves, MAX_RENDERED_LEAF_NODES);
    const baseWeight = Math.floor(totalLeaves / nodeCount);
    const remainder = totalLeaves % nodeCount;

    // Determine how many leaves sit on unlocked branches vs the crown/trunk apex
    // When branches exist (e.g. 2 branches, 83 leaves): ~70% drape richly along unlocked branches
    // and ~30% form the living crown foliage at the upper trunk & fork!
    // When 0 branches exist but user has earned leaves (e.g. Sprout/Sapling): 100% form a lush upper trunk/crown spray!
    const hasGrownBranches = grownBranches.length > 0;
    const crownLeafShare = hasGrownBranches
      ? Math.max(0.18, 0.42 - Math.min(0.24, grownBranches.length * 0.04))
      : 1.0;

    for (let i = 0; i < nodeCount; i++) {
      const representsLeaves = baseWeight + (i < remainder ? 1 : 0);
      totalLeavesRepresented += representsLeaves;

      const r1 = hash01(i * 17 + 31);
      const r2 = hash01(i * 43 + 97);
      const r3 = hash01(i * 71 + 151);
      const r4 = hash01(i * 113 + 211);

      const placeOnCrown = !hasGrownBranches || r1 < crownLeafShare;
      let lx: number;
      let ly: number;
      let angleDeg: number;
      let branchId: string | null = null;

      if (!placeOnCrown && grownBranches.length > 0) {
        const b = grownBranches[i % grownBranches.length];
        branchId = b.id;
        // Position along the branch curve from t=0.18 to t=1.02
        const t = 0.16 + r2 * 0.86;
        const pt = evalCubicBezier(t, b.anchorX, b.anchorY, b.ctrl1X, b.ctrl1Y, b.ctrl2X, b.ctrl2Y, b.tipX, b.tipY);
        const sideSign = i % 2 === 0 ? 1 : -1;
        // Wider canopy bloom around branch as leaf count grows
        const spreadRadius = (10 + r3 * (26 + Math.min(34, totalLeaves * 0.18))) * (0.55 + t * 0.65);
        const perpAngle = pt.tangentRad + sideSign * (Math.PI * 0.35 + (r4 - 0.5) * 0.7);
        lx = pt.x + Math.cos(perpAngle) * spreadRadius;
        ly = Math.min(GROUND_Y - 26, pt.y + Math.sin(perpAngle) * spreadRadius);
        angleDeg = (perpAngle * 180) / Math.PI;
      } else {
        // Crown & upper trunk organic canopy dome
        const goldenAngle = i * 2.3999632297; // Fibonacci phyllotaxis for balanced organic canopy
        const canopyRadiusX = 36 + Math.min(115, Math.sqrt(totalLeaves) * 8.5);
        const canopyRadiusY = 30 + Math.min(90, Math.sqrt(totalLeaves) * 6.8);
        const radial = Math.sqrt((i + 0.5) / nodeCount);
        const domeCenterY = trunkCrownY + Math.min(48, trunkHeight * 0.18);
        lx = CENTER_X + Math.cos(goldenAngle) * canopyRadiusX * radial * (0.78 + r2 * 0.35);
        ly = Math.min(
          GROUND_Y - 30,
          domeCenterY + Math.sin(goldenAngle) * canopyRadiusY * radial * 0.82 - (1 - radial) * 18
        );
        angleDeg = (Math.atan2(ly - domeCenterY, lx - CENTER_X) * 180) / Math.PI + (r3 - 0.5) * 32;
      }

      const clusterBoost = representsLeaves > 1 ? Math.min(0.45, Math.log2(representsLeaves) * 0.18) : 0;
      const scale = Number((0.72 + r4 * 0.56 + clusterBoost).toFixed(2));
      const variant = (i % 3) as 0 | 1 | 2;

      leaves.push({
        id: `leaf_${i}`,
        index: i,
        x: Number(lx.toFixed(1)),
        y: Number(ly.toFixed(1)),
        angleDeg: Number(angleDeg.toFixed(1)),
        scale,
        variant,
        branchId,
        representsLeaves
      });
    }
  }

  // Build Subterranean Roots scaled cleanly to activeDays
  // Strata lines sit at y = 720 (Strata I: Days 1-14), y = 835 (Strata II: Days 15-45), y = 950 (Strata III: Days 46+)
  const rootDepthFactor =
    activeCount === 0
      ? 0.16
      : activeCount <= 14
        ? 0.28 + (activeCount / 14) * 0.26
        : activeCount <= 45
          ? 0.54 + ((activeCount - 14) / 31) * 0.24
          : 0.78 + Math.min(1, (activeCount - 45) / 90) * 0.22;

  const rootMaxDepthY = Math.round(GROUND_Y + 95 + rootDepthFactor * 315); // 765..1030
  const rootSpanX = Math.round(135 + rootDepthFactor * 255); // 175..390

  const disciplineBranches = grownBranches.filter((b) => b.category === 'discipline').length;
  const taprootWidth = Math.max(2.2, 2.4 + rootDepthFactor * 3.8 + disciplineBranches * 0.8);
  const lateralWidth = Math.max(1.5, 1.5 + rootDepthFactor * 2.4 + disciplineBranches * 0.5);

  const rootMainPaths: { path: string; strokeWidth: number; isPrimary: boolean }[] = [
    // Central Taproot
    {
      path: `M ${CENTER_X} ${GROUND_Y} C ${CENTER_X - 8} ${GROUND_Y + (rootMaxDepthY - GROUND_Y) * 0.35}, ${CENTER_X + 10} ${GROUND_Y + (rootMaxDepthY - GROUND_Y) * 0.7}, ${CENTER_X} ${rootMaxDepthY}`,
      strokeWidth: taprootWidth,
      isPrimary: true
    },
    // Left Primary Root
    {
      path: `M ${CENTER_X - 14} ${GROUND_Y + 2} C ${CENTER_X - rootSpanX * 0.28} ${GROUND_Y + (rootMaxDepthY - GROUND_Y) * 0.26}, ${CENTER_X - rootSpanX * 0.68} ${GROUND_Y + (rootMaxDepthY - GROUND_Y) * 0.58}, ${CENTER_X - rootSpanX} ${Math.round(GROUND_Y + (rootMaxDepthY - GROUND_Y) * 0.88)}`,
      strokeWidth: lateralWidth,
      isPrimary: false
    },
    // Right Primary Root
    {
      path: `M ${CENTER_X + 14} ${GROUND_Y + 2} C ${CENTER_X + rootSpanX * 0.28} ${GROUND_Y + (rootMaxDepthY - GROUND_Y) * 0.26}, ${CENTER_X + rootSpanX * 0.68} ${GROUND_Y + (rootMaxDepthY - GROUND_Y) * 0.58}, ${CENTER_X + rootSpanX} ${Math.round(GROUND_Y + (rootMaxDepthY - GROUND_Y) * 0.88)}`,
      strokeWidth: lateralWidth,
      isPrimary: false
    }
  ];

  if (activeCount >= 3) {
    rootMainPaths.push(
      {
        path: `M ${CENTER_X - 8} ${GROUND_Y + 34} Q ${CENTER_X - rootSpanX * 0.45} ${GROUND_Y + (rootMaxDepthY - GROUND_Y) * 0.34}, ${CENTER_X - rootSpanX * 0.82} ${Math.round(GROUND_Y + (rootMaxDepthY - GROUND_Y) * 0.56)}`,
        strokeWidth: Math.max(1.2, lateralWidth * 0.68),
        isPrimary: false
      },
      {
        path: `M ${CENTER_X + 8} ${GROUND_Y + 38} Q ${CENTER_X + rootSpanX * 0.45} ${GROUND_Y + (rootMaxDepthY - GROUND_Y) * 0.36}, ${CENTER_X + rootSpanX * 0.82} ${Math.round(GROUND_Y + (rootMaxDepthY - GROUND_Y) * 0.58)}`,
        strokeWidth: Math.max(1.2, lateralWidth * 0.68),
        isPrimary: false
      }
    );
  }

  // Exact 1-to-1 Root Anchor Nodes for activeDays (0 nodes if 0 active days!)
  const rootNodes: TreeRootNodeGeometry[] = safeActiveDays.map((day, idx) => {
    const progress = safeActiveDays.length === 1 ? 0.35 : (idx + 1) / safeActiveDays.length;
    const dayNum = idx + 1;
    const tier: 1 | 2 | 3 = dayNum <= 14 ? 1 : dayNum <= 45 ? 2 : 3;
    const stratumLabel =
      tier === 1
        ? 'Strata I · Topsoil Foundation'
        : tier === 2
          ? 'Strata II · Iron Rock'
          : 'Strata III · Sovereign Bedrock';

    const usableDepth = rootMaxDepthY - (GROUND_Y + 36);
    const y = Math.max(
      GROUND_Y + 34,
      Math.min(rootMaxDepthY - 8, GROUND_Y + 36 + progress * usableDepth + Math.cos(idx * 2.1) * 12)
    );
    const sideOsc = Math.sin(idx * 1.65 + 0.5);
    const xSpread = 52 + progress * (rootSpanX - 42);
    const x = Math.max(
      CENTER_X - rootSpanX + 12,
      Math.min(CENTER_X + rootSpanX - 12, CENTER_X + sideOsc * xSpread)
    );
    const depthMeters = Math.max(1, Math.round(dayNum * 2.4));

    const parentX = CENTER_X + (x - CENTER_X) * 0.28;
    const parentY = Math.max(GROUND_Y + 10, y - 34);
    const tendrilPath = `M ${parentX.toFixed(1)} ${parentY.toFixed(1)} Q ${((parentX + x) / 2).toFixed(1)} ${(parentY + 12).toFixed(1)}, ${x.toFixed(1)} ${y.toFixed(1)}`;

    return {
      date: day,
      index: idx,
      x: Number(x.toFixed(1)),
      y: Number(y.toFixed(1)),
      depthMeters,
      tier,
      stratumLabel,
      tendrilPath
    };
  });

  // 5 Hidden Relic Slots anchored visibly in the Roots Layer (so players see all 5 slots even at 0/5)
  const relicSlotOffsets: { dx: number; dyFrac: number; canopyX: number; canopyY: number }[] = [
    { dx: -0.66, dyFrac: 0.42, canopyX: CENTER_X - 140, canopyY: Math.max(190, trunkCrownY + 25) },
    { dx: -0.34, dyFrac: 0.72, canopyX: CENTER_X - 175, canopyY: Math.max(280, trunkCrownY + 115) },
    { dx: 0.0, dyFrac: 0.88, canopyX: CENTER_X, canopyY: Math.max(140, trunkCrownY - 38) },
    { dx: 0.34, dyFrac: 0.72, canopyX: CENTER_X + 175, canopyY: Math.max(280, trunkCrownY + 115) },
    { dx: 0.66, dyFrac: 0.42, canopyX: CENTER_X + 140, canopyY: Math.max(190, trunkCrownY + 25) }
  ];

  const relicSpanX = Math.max(200, rootSpanX * 0.92);
  const relicSpanY = Math.max(130, rootMaxDepthY - GROUND_Y);

  const relicSlots: TreeRelicSlotGeometry[] = relics.slice(0, 5).map((relic, idx) => {
    const off = relicSlotOffsets[idx] || relicSlotOffsets[0];
    const rootX = Math.round(CENTER_X + off.dx * relicSpanX);
    const rootY = Math.round(GROUND_Y + 42 + off.dyFrac * (relicSpanY - 22));
    return {
      relic,
      rootX,
      rootY,
      canopyX: off.canopyX,
      canopyY: off.canopyY,
      slotIndex: idx
    };
  });

  // Compute tight, well-proportioned bounding boxes for auto-fit framing
  const canopyBounds: WorldBox = {
    minX: CENTER_X - 165,
    minY: isSeed ? GROUND_Y - 120 : trunkCrownY - 56,
    maxX: CENTER_X + 165,
    maxY: GROUND_Y + 34
  };

  if (!isSeed) {
    branches.forEach((b) => {
      const margin = b.isGrown ? 42 : 22;
      expandBox(canopyBounds, b.tipX, b.tipY, margin);
      expandBox(canopyBounds, b.anchorX, b.anchorY, 20);
    });
    leaves.forEach((leaf) => {
      expandBox(canopyBounds, leaf.x, leaf.y, 26);
    });
  } else {
    // Seed state: include faint future crown silhouette cleanly
    canopyBounds.minX = CENTER_X - 185;
    canopyBounds.maxX = CENTER_X + 185;
    canopyBounds.minY = GROUND_Y - 135;
    canopyBounds.maxY = GROUND_Y + 36;
  }

  // Keep canopy bounds symmetrically centered around CENTER_X for balanced architectural framing
  const canopyHalfW = Math.max(CENTER_X - canopyBounds.minX, canopyBounds.maxX - CENTER_X, 195);
  canopyBounds.minX = Math.round(CENTER_X - canopyHalfW);
  canopyBounds.maxX = Math.round(CENTER_X + canopyHalfW);
  canopyBounds.minY = Math.round(canopyBounds.minY - 24);
  canopyBounds.maxY = Math.round(canopyBounds.maxY);

  const rootsBounds: WorldBox = {
    minX: Math.round(CENTER_X - Math.max(220, relicSpanX + 60)),
    minY: GROUND_Y - 40,
    maxX: Math.round(CENTER_X + Math.max(220, relicSpanX + 60)),
    maxY: Math.round(Math.max(rootMaxDepthY + 58, GROUND_Y + 210))
  };

  rootNodes.forEach((n) => expandBox(rootsBounds, n.x, n.y, 34));
  relicSlots.forEach((s) => expandBox(rootsBounds, s.rootX, s.rootY, 42));
  const rootsHalfW = Math.max(CENTER_X - rootsBounds.minX, rootsBounds.maxX - CENTER_X, 235);
  rootsBounds.minX = Math.round(CENTER_X - rootsHalfW);
  rootsBounds.maxX = Math.round(CENTER_X + rootsHalfW);

  const panoramicHalfW = Math.max(canopyHalfW, rootsHalfW);
  const panoramicBounds: WorldBox = {
    minX: Math.round(CENTER_X - panoramicHalfW),
    minY: canopyBounds.minY,
    maxX: Math.round(CENTER_X + panoramicHalfW),
    maxY: rootsBounds.maxY
  };

  return {
    groundY: GROUND_Y,
    centerX: CENTER_X,
    isSeed,
    trunkHeight,
    trunkBaseHalfWidth,
    trunkTopHalfWidth,
    trunkCrownY,
    trunkSilhouettePath,
    trunkVeinPath,
    trunkBarkPaths,
    branches,
    grownBranches,
    lockedBranches,
    leaves,
    totalLeavesRepresented,
    rootMaxDepthY,
    rootMainPaths,
    rootNodes,
    relicSlots,
    canopyBounds,
    rootsBounds,
    panoramicBounds
  };
}

/**
 * Fits a target WorldBox into an SVG viewBox string matching the live container's aspect ratio,
 * applying gentle clamped zoom and pan offsets with sensible padding so the tree fills the canvas.
 */
export function computeFittedViewBox(params: {
  box: WorldBox;
  containerWidth: number;
  containerHeight: number;
  zoom: number;
  panX: number;
  panY: number;
  paddingRatio?: number;
}): { x: number; y: number; width: number; height: number; viewBox: string } {
  const { box, zoom, panX, panY, paddingRatio = 0.08 } = params;
  const safeCW = Math.max(240, Number.isFinite(params.containerWidth) ? params.containerWidth : 960);
  const safeCH = Math.max(260, Number.isFinite(params.containerHeight) ? params.containerHeight : 580);
  const containerAspect = safeCW / safeCH;

  const rawW = Math.max(120, box.maxX - box.minX);
  const rawH = Math.max(120, box.maxY - box.minY);
  const paddedW = rawW * (1 + paddingRatio * 2);
  const paddedH = rawH * (1 + paddingRatio * 2);
  const boxAspect = paddedW / paddedH;

  let fitW = paddedW;
  let fitH = paddedH;
  if (containerAspect > boxAspect) {
    fitW = paddedH * containerAspect;
  } else {
    fitH = paddedW / containerAspect;
  }

  const safeZoom = Math.max(0.75, Math.min(2.8, Number.isFinite(zoom) ? zoom : 1));
  const finalW = fitW / safeZoom;
  const finalH = fitH / safeZoom;

  const cx = (box.minX + box.maxX) / 2;
  const cy = (box.minY + box.maxY) / 2;

  const maxPanX = fitW * 0.42;
  const maxPanY = fitH * 0.42;
  const clampedPanX = Math.max(-maxPanX, Math.min(maxPanX, Number.isFinite(panX) ? panX : 0));
  const clampedPanY = Math.max(-maxPanY, Math.min(maxPanY, Number.isFinite(panY) ? panY : 0));

  const x = cx - finalW / 2 - clampedPanX;
  const y = cy - finalH / 2 - clampedPanY;

  return {
    x,
    y,
    width: finalW,
    height: finalH,
    viewBox: `${x.toFixed(1)} ${y.toFixed(1)} ${finalW.toFixed(1)} ${finalH.toFixed(1)}`
  };
}
