import React from 'react';

interface AppSkeletonProps {
  fullScreen?: boolean;
  label?: string;
}

export const AppSkeleton: React.FC<AppSkeletonProps> = ({
  fullScreen = false,
  label = 'Loading Interface'
}) => {
  const inner = (
    <div
      className="w-full max-w-6xl mx-auto space-y-5"
      role="status"
      aria-live="polite"
      aria-label={label}
    >
      {/* Header skeleton */}
      <div className="flex items-center justify-between gap-4 border-b border-[#24242C] pb-4">
        <div className="space-y-2 flex-1 max-w-xs">
          <div className="h-2.5 w-24 bg-[#19191F] rounded-[2px] arise-skeleton" />
          <div className="h-5 w-48 bg-[#19191F] rounded-[2px] arise-skeleton" />
        </div>
        <div className="h-8 w-24 bg-[#121216] border border-[#24242C] rounded-[2px] arise-skeleton shrink-0" />
      </div>

      {/* KPI strip skeleton */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="bg-[#121216] border border-[#24242C] rounded-[2px] p-4 space-y-2.5"
          >
            <div className="h-2.5 w-20 bg-[#19191F] rounded-[2px] arise-skeleton" />
            <div className="h-6 w-28 bg-[#19191F] rounded-[2px] arise-skeleton" />
            <div className="h-1.5 w-full bg-[#08080A] rounded-[1px] overflow-hidden">
              <div className="h-full w-2/3 bg-[#24242C] arise-skeleton" />
            </div>
          </div>
        ))}
      </div>

      {/* Primary content skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-[#121216] border border-[#24242C] rounded-[2px] p-5 space-y-3.5">
          <div className="h-3 w-36 bg-[#19191F] rounded-[2px] arise-skeleton" />
          {[0, 1, 2, 3].map((row) => (
            <div
              key={row}
              className="h-12 w-full bg-[#0B0B0E] border border-[#24242C] rounded-[2px] arise-skeleton"
            />
          ))}
        </div>
        <div className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 space-y-3.5">
          <div className="h-3 w-28 bg-[#19191F] rounded-[2px] arise-skeleton" />
          <div className="h-28 w-full bg-[#0B0B0E] border border-[#24242C] rounded-[2px] arise-skeleton" />
          <div className="h-16 w-full bg-[#0B0B0E] border border-[#24242C] rounded-[2px] arise-skeleton" />
        </div>
      </div>
    </div>
  );

  if (fullScreen) {
    return (
      <div className="min-h-dvh bg-[#060608] text-[#FAFAFA] p-4 pt-[calc(1rem+env(safe-area-inset-top,0px))] md:p-8 flex flex-col">
        {inner}
      </div>
    );
  }

  return <div className="py-2">{inner}</div>;
};

export default AppSkeleton;
