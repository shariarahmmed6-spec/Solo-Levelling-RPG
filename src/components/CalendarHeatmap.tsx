import React, { useState } from 'react';
import { Calendar, HelpCircle, Flame } from 'lucide-react';

interface CalendarHeatmapProps {
  xpHistory: { [date: string]: number };
  currentStreak: number;
  longestStreak: number;
}

export default function CalendarHeatmap({ xpHistory, currentStreak, longestStreak }: CalendarHeatmapProps) {
  const [hoveredDay, setHoveredDay] = useState<{ date: string; xp: number; formattedDate: string } | null>(null);

  const generateGridDays = () => {
    const days = [];
    const today = new Date();

    for (let i = 83; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);

      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const dateStr = `${year}-${month}-${day}`;

      days.push({
        date: dateStr,
        dayOfWeek: d.getDay(),
        formattedDate: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
        xp: xpHistory[dateStr] || 0
      });
    }
    return days;
  };

  const gridDays = generateGridDays();

  const getHeatmapColor = (xp: number) => {
    if (xp === 0) return 'bg-[#08080A] border-[#24242C]';
    if (xp < 25) return 'bg-[#450A0A] border-[#7F1D1D]';
    if (xp < 50) return 'bg-[#7F1D1D] border-[#991B1B]';
    if (xp < 100) return 'bg-[#B91C1C] border-[#DC2626]';
    return 'bg-[#DC2626] border-[#EF4444]';
  };

  return (
    <div className="space-y-6">
      {/* Overview Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 flex items-center gap-4">
          <div className="p-3 bg-[#0B0B0E] border border-[#24242C] text-[#DC2626] rounded-[2px] shrink-0">
            <Flame className="w-5 h-5" />
          </div>
          <div className="tabular-nums">
            <span className="text-[#71717A] uppercase text-[10px] tracking-[0.14em] block font-mono">
              Current Streak
            </span>
            <span className="font-display text-lg text-[#FAFAFA]">
              {currentStreak} Days
            </span>
          </div>
        </div>

        <div className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 flex items-center gap-4">
          <div className="p-3 bg-[#0B0B0E] border border-[#24242C] text-[#FAFAFA] rounded-[2px] shrink-0">
            <Calendar className="w-5 h-5" />
          </div>
          <div className="tabular-nums">
            <span className="text-[#71717A] uppercase text-[10px] tracking-[0.14em] block font-mono">
              Peak Recorded
            </span>
            <span className="font-display text-lg text-[#FAFAFA]">
              {longestStreak} Days
            </span>
          </div>
        </div>

        <div className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 flex flex-col justify-center gap-2">
          <span className="text-[#71717A] uppercase text-[10px] tracking-[0.14em] block font-mono">
            Output Density
          </span>
          <div className="flex items-center gap-1.5">
            <span className="text-[#71717A] text-[10px] font-mono uppercase">Idle</span>
            <span className="w-4 h-4 rounded-[1px] bg-[#08080A] border border-[#24242C]" />
            <span className="w-4 h-4 rounded-[1px] bg-[#450A0A] border border-[#7F1D1D]" />
            <span className="w-4 h-4 rounded-[1px] bg-[#7F1D1D] border border-[#991B1B]" />
            <span className="w-4 h-4 rounded-[1px] bg-[#B91C1C] border border-[#DC2626]" />
            <span className="w-4 h-4 rounded-[1px] bg-[#DC2626] border border-[#EF4444]" />
            <span className="text-[#FAFAFA] text-[10px] font-mono uppercase">Peak</span>
          </div>
        </div>
      </div>

      {/* 84-Day Matrix */}
      <div className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 sm:p-6">
        <div className="flex items-center justify-between border-b border-[#24242C] pb-3 mb-5">
          <h3 className="text-xs font-semibold text-[#FAFAFA] uppercase flex items-center gap-2 font-mono tracking-[0.14em]">
            <Calendar className="w-4 h-4 text-[#DC2626]" />
            <span>84-Day Consistency Matrix</span>
          </h3>
          <span className="text-[11px] font-mono text-[#71717A] uppercase">12 Weeks</span>
        </div>

        <div className="flex flex-wrap gap-1.5 justify-start">
          {gridDays.map((day) => (
            <button
              type="button"
              key={day.date}
              onMouseEnter={() => setHoveredDay(day)}
              onFocus={() => setHoveredDay(day)}
              onMouseLeave={() => setHoveredDay(null)}
              aria-label={`${day.formattedDate}: ${day.xp} XP`}
              className={`w-5 h-5 rounded-[1px] border cursor-crosshair transition-colors hover:border-[#FAFAFA] ${getHeatmapColor(day.xp)}`}
            />
          ))}
        </div>

        <div className="mt-5 border-t border-[#24242C] pt-3.5 flex items-center justify-between min-h-[36px]">
          {hoveredDay ? (
            <div className="text-xs text-[#FAFAFA] font-mono tabular-nums flex items-center gap-2">
              <span className="font-semibold uppercase">{hoveredDay.formattedDate}</span>
              <span className="text-[#383844]">/</span>
              <span className="text-[#DC2626] font-semibold">+{hoveredDay.xp} XP Earned</span>
            </div>
          ) : (
            <span className="text-xs text-[#71717A] flex items-center gap-1.5 font-mono">
              <HelpCircle className="w-3.5 h-3.5 shrink-0" />
              <span>Hover or focus any cell to inspect historical output.</span>
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
