import React from 'react';
import { Character, FocusCommandData } from '../types';
import { formatDurationCompact, selectCanonicalFocusOverview } from '../data/focusCommandData';
import { useTheme } from '../context/ThemeContext';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar
} from 'recharts';
import { TrendingUp, BarChart2, Clock } from 'lucide-react';

interface AnalyticsViewProps {
  character: Character;
  xpHistory: { [date: string]: number };
  focusCommand?: FocusCommandData;
}

export default function AnalyticsView({ character, xpHistory, focusCommand }: AnalyticsViewProps) {
  const { tokens } = useTheme();
  const chartFont = tokens.typography?.mono || 'monospace';
  const focusOverview = selectCanonicalFocusOverview(focusCommand);

  const generateSevenDayXpData = () => {
    const data = [];
    const today = new Date();

    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);

      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const dateStr = `${year}-${month}-${day}`;

      const dayLabel = d.toLocaleDateString('en-US', { weekday: 'short' });
      const dateShort = d.toLocaleDateString('en-US', { month: 'numeric', day: 'numeric' });

      data.push({
        label: `${dayLabel} (${dateShort})`,
        XP: xpHistory[dateStr] || 0
      });
    }
    return data;
  };

  const xpChartData = generateSevenDayXpData();

  const radarData = Object.keys(character.stats).map((key) => {
    const stat = character.stats[key as keyof Character['stats']];
    return {
      subject: key,
      Level: stat.level,
      fullMark: 100
    };
  });

  const totalWeeklyXp = xpChartData.reduce((acc, curr) => acc + curr.XP, 0);
  const avgDailyXp = Math.round(totalWeeklyXp / 7);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 sm:p-6 flex flex-col md:flex-row justify-between gap-4 items-start md:items-center">
        <div className="space-y-1">
          <h2 className="font-display text-lg text-[#FAFAFA] tracking-tight">
            Performance Analytics
          </h2>
          <p className="text-xs text-[#A1A1AA]">
            Evaluate attribute balance and 7-day execution velocity across active routines.
          </p>
        </div>

        <div className="flex flex-wrap gap-3 shrink-0 font-mono tabular-nums">
          <div className="px-4 py-2.5 bg-[#0B0B0E] border border-[#24242C] rounded-[2px]">
            <span className="text-[#71717A] uppercase block tracking-wider text-[10px]">
              7-Day Cumulative
            </span>
            <span className="text-sm font-bold text-[#FAFAFA]">+{totalWeeklyXp.toLocaleString()} XP</span>
          </div>
          <div className="px-4 py-2.5 bg-[#0B0B0E] border border-[#24242C] rounded-[2px]">
            <span className="text-[#71717A] uppercase block tracking-wider text-[10px]">
              Daily Average
            </span>
            <span className="text-sm font-bold text-[#DC2626]">+{avgDailyXp.toLocaleString()} XP / Day</span>
          </div>
        </div>
      </div>

      {/* Canonical Focus Execution Overview */}
      <section
        aria-label="Focus Execution Overview"
        className="bg-[#121216] border border-[#24242C] rounded-[2px] p-4 sm:p-5 space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#DC2626]" />
            <h3 className="text-xs font-semibold text-[#FAFAFA] uppercase font-mono tracking-[0.14em]">
              Focus Execution Totals
            </h3>
          </div>
          <span className="text-[11px] font-mono text-[#71717A] tabular-nums">
            {focusOverview.activeDays} {focusOverview.activeDays === 1 ? 'active day' : 'active days'}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono tabular-nums">
          <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-3">
            <span className="block text-[10px] text-[#71717A]">Today</span>
            <span className="block text-sm font-bold text-[#FAFAFA] mt-1">
              {formatDurationCompact(focusOverview.todayMinutes * 60)}
            </span>
          </div>
          <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-3">
            <span className="block text-[10px] text-[#71717A]">Last 7 Days</span>
            <span className="block text-sm font-bold text-[#FAFAFA] mt-1">
              {formatDurationCompact(focusOverview.weekMinutes * 60)}
            </span>
          </div>
          <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-3">
            <span className="block text-[10px] text-[#71717A]">Lifetime Focused</span>
            <span className="block text-sm font-bold text-[#DC2626] mt-1">
              {formatDurationCompact(focusOverview.totalSeconds)} ({focusOverview.totalHours}h)
            </span>
          </div>
          <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-3">
            <span className="block text-[10px] text-[#71717A]">Sessions</span>
            <span className="block text-sm font-bold text-[#FAFAFA] mt-1">
              {focusOverview.completedSessions} done
              {focusOverview.interruptedSessions > 0 && (
                <span className="text-[#71717A] font-normal text-xs">
                  {' '}· {focusOverview.interruptedSessions} int.
                </span>
              )}
            </span>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Attribute Balance Radar */}
        <div className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 sm:p-6 flex flex-col justify-between">
          <div className="mb-4 border-b border-[#24242C] pb-3">
            <h3 className="text-xs font-semibold text-[#FAFAFA] uppercase flex items-center gap-2 font-mono tracking-[0.14em]">
              <BarChart2 className="w-4 h-4 text-[#DC2626]" />
              <span>Attribute Balance Assessment</span>
            </h3>
            <p className="text-xs text-[#71717A] mt-1">
              Relative distribution across all ten structural domains.
            </p>
          </div>

          <div className="h-80 w-full flex items-center justify-center select-none">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart cx="50%" cy="50%" outerRadius="78%" data={radarData}>
                <PolarGrid stroke={tokens.charts.grid} />
                <PolarAngleAxis dataKey="subject" tick={{ fill: tokens.charts.text, fontSize: 10, fontFamily: chartFont }} />
                <PolarRadiusAxis angle={30} domain={[0, 'auto']} tick={{ fill: tokens.text.muted, fontSize: 9, fontFamily: chartFont }} />
                <Radar
                  name={character.name}
                  dataKey="Level"
                  stroke={tokens.charts.primary}
                  fill={tokens.charts.primary}
                  fillOpacity={0.22}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 7-Day XP Velocity */}
        <div className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 sm:p-6 flex flex-col justify-between">
          <div className="mb-4 border-b border-[#24242C] pb-3">
            <h3 className="text-xs font-semibold text-[#FAFAFA] uppercase flex items-center gap-2 font-mono tracking-[0.14em]">
              <TrendingUp className="w-4 h-4 text-[#DC2626]" />
              <span>Execution Velocity</span>
            </h3>
            <p className="text-xs text-[#71717A] mt-1">
              Daily XP logged across the trailing seven sessions.
            </p>
          </div>

          <div className="h-80 w-full select-none">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={xpChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorXp" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={tokens.charts.primary} stopOpacity={0.28} />
                    <stop offset="95%" stopColor={tokens.charts.primary} stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={tokens.charts.grid} />
                <XAxis dataKey="label" tick={{ fill: tokens.text.muted, fontSize: 10, fontFamily: chartFont }} />
                <YAxis tick={{ fill: tokens.text.muted, fontSize: 10, fontFamily: chartFont }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: tokens.charts.tooltipBg,
                    borderColor: tokens.border.default,
                    borderRadius: '2px',
                    fontSize: '11px',
                    fontFamily: chartFont,
                    color: tokens.text.primary
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="XP"
                  stroke={tokens.charts.primary}
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#colorXp)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
