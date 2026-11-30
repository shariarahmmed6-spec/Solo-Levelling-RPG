import React from 'react';
import {
  JourneyMomentItem,
  formatFullHumanDate
} from '../../data/overviewJourneyData';
import {
  Bookmark,
  ChevronRight,
  Star,
  TreePine,
  Trophy
} from 'lucide-react';

interface MomentsThatMatterSectionProps {
  moments: JourneyMomentItem[];
  onOpenAchievements: () => void;
  onOpenJourneyArchive: () => void;
  onOpenMomentsTab: () => void;
  onOpenLegacyTree: () => void;
  onPlayClick: () => void;
}

export const MomentsThatMatterSection: React.FC<MomentsThatMatterSectionProps> = ({
  moments,
  onOpenAchievements,
  onOpenJourneyArchive,
  onOpenMomentsTab,
  onOpenLegacyTree,
  onPlayClick
}) => {
  const featuredMoments = moments.slice(0, 4);

  return (
    <section
      id="overview-moments-that-matter"
      aria-labelledby="moments-that-matter-heading"
      className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 sm:p-6 flex flex-col justify-between gap-4"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <span className="text-[11px] font-mono text-[#71717A] uppercase tracking-[0.14em] block">
              Journey Milestones
            </span>
            <h2
              id="moments-that-matter-heading"
              className="font-display text-lg text-[#FAFAFA] tracking-tight"
            >
              Moments That Matter
            </h2>
          </div>

          <button
            type="button"
            onClick={() => {
              onPlayClick();
              onOpenJourneyArchive();
            }}
            className="text-xs font-mono text-[#A1A1AA] hover:text-[#FAFAFA] flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
          >
            <span>Full Chronicle</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {featuredMoments.length === 0 ? (
          <div className="py-7 px-5 bg-[#0B0B0E] border border-dashed border-[#24242C] rounded-[2px] space-y-3">
            <p className="text-sm text-[#FAFAFA] font-medium leading-snug">
              Every meaningful journey starts somewhere. Your first milestone is waiting.
            </p>
            <p className="text-xs text-[#A1A1AA] leading-relaxed max-w-xl">
              Your first completed mission, focus milestone, personal memory, and unlocked achievements will be preserved here as permanent proof of your effort.
            </p>
            <button
              type="button"
              onClick={() => {
                onPlayClick();
                onOpenMomentsTab();
              }}
              className="text-xs font-mono text-[#DC2626] hover:text-[#FAFAFA] flex items-center gap-1 cursor-pointer transition-colors"
            >
              <span>Save a Personal Moment</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <div className="divide-y divide-[#24242C] border-t border-[#24242C]">
            {featuredMoments.map((moment) => (
              <div
                key={moment.id}
                className="py-3.5 flex items-start justify-between gap-4"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="mt-0.5 shrink-0">
                    {moment.sourceLabel === 'Saved Memory' ? (
                      <Bookmark className="w-4 h-4 text-[#DC2626]" />
                    ) : moment.highlighted ? (
                      <Star className="w-4 h-4 text-[#DC2626]" />
                    ) : (
                      <Trophy className="w-4 h-4 text-[#A1A1AA]" />
                    )}
                  </div>
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono text-[#71717A] tabular-nums">
                      <span className="text-[#A1A1AA]">{moment.sourceLabel}</span>
                      {moment.date && (
                        <>
                          <span className="text-[#383844]" aria-hidden="true">·</span>
                          <span>{formatFullHumanDate(moment.date)}</span>
                        </>
                      )}
                      {moment.category && (
                        <>
                          <span className="text-[#383844]" aria-hidden="true">·</span>
                          <span>{moment.category}</span>
                        </>
                      )}
                    </div>
                    <h3 className="text-sm font-semibold text-[#FAFAFA] leading-snug break-words">
                      {moment.title}
                    </h3>
                    <p className="text-xs text-[#A1A1AA] leading-relaxed line-clamp-2">
                      {moment.description}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Footer History Links */}
      <div className="pt-3 border-t border-[#24242C] flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={() => {
            onPlayClick();
            onOpenAchievements();
          }}
          className="text-xs font-mono text-[#A1A1AA] hover:text-[#FAFAFA] flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
        >
          <Trophy className="w-3.5 h-3.5 text-[#A1A1AA]" />
          <span>All Achievements</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={() => {
            onPlayClick();
            onOpenLegacyTree();
          }}
          className="text-xs font-mono text-[#A1A1AA] hover:text-[#FAFAFA] flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
        >
          <TreePine className="w-3.5 h-3.5 text-[#DC2626]" />
          <span>Legacy Tree</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </section>
  );
};
