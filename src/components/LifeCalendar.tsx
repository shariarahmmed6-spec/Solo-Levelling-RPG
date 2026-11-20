import React, { useState, useMemo } from 'react';
import { AppState, DailyLifeArchive, LifeCalendarSettings } from '../types';
import { playSound } from '../utils/sound';
import { getTodayDateString } from '../utils/state';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Save,
  Plus,
  Trash2,
  Trophy,
  Activity,
  BookOpen,
  Compass,
  Lock,
  Check
} from 'lucide-react';

interface LifeCalendarProps {
  state: AppState;
  onUpdateState: (newState: AppState) => void;
}

export default function LifeCalendar({ state, onUpdateState }: LifeCalendarProps) {
  const soundEnabled = state.settings.soundEnabled;

  const settings: LifeCalendarSettings = useMemo(() => {
    const fallbackBirthDate = state.character?.birthDate || '2007-04-17';
    return (
      state.lifeCalendarSettings || {
        expectedLifespanYears: 60,
        birthDate: fallbackBirthDate,
        themeColor: 'cyan',
        showStats: true,
        showMotivations: true,
        customMilestones: []
      }
    );
  }, [state.lifeCalendarSettings, state.character?.birthDate]);

  const [zoomLevel, setZoomLevel] = useState<'daily' | 'monthly' | 'yearly' | 'lifetime'>('daily');
  const [selectedYear, setSelectedYear] = useState<number>(() => {
    const dob = new Date(settings.birthDate);
    const today = new Date();
    let age = today.getFullYear() - dob.getFullYear();
    const m = today.getMonth() - dob.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) {
      age--;
    }
    return Math.max(0, age);
  });

  const [selectedDateArchive, setSelectedDateArchive] = useState<string | null>(null);
  const [milestoneAge, setMilestoneAge] = useState<string>('');
  const [milestoneLabel, setMilestoneLabel] = useState<string>('');
  const [milestoneError, setMilestoneError] = useState<string>('');

  const todayStr = getTodayDateString();
  const [todayReflection, setTodayReflection] = useState<string>(() => state.lifeReflections?.[todayStr] || '');
  const [reflectionSaved, setReflectionSaved] = useState<boolean>(false);

  const quotes = [
    'Time is your most limited resource.',
    'You cannot earn back a day once it has passed.',
    'The best time to plant a tree was 20 years ago. The second best time is today.',
    'Every day is a small lifetime: every morning is a small youth.',
    'Do not count the days, make the days count.',
    'Your time is limited, so do not waste it.',
    'Live as if you were to die tomorrow. Learn as if you were to live forever.',
    'A year from now you may wish you had started today.'
  ];

  const currentQuote = useMemo(() => {
    const d = new Date();
    const index = (d.getFullYear() + d.getMonth() * 31 + d.getDate()) % quotes.length;
    return quotes[index];
  }, []);

  const birthDateObj = useMemo(() => new Date(settings.birthDate), [settings.birthDate]);
  const todayObj = useMemo(() => new Date(), []);

  const {
    currentAge,
    daysLived,
    daysRemaining,
    weeksRemaining,
    monthsRemaining,
    yearsRemaining,
    pctUsed,
    pctRemaining
  } = useMemo(() => {
    const dob = birthDateObj;
    const lifespan = settings.expectedLifespanYears;

    const endDate = new Date(dob);
    endDate.setFullYear(dob.getFullYear() + lifespan);

    const diffLifespanTime = endDate.getTime() - dob.getTime();
    const totalDays = Math.max(1, Math.ceil(diffLifespanTime / (1000 * 60 * 60 * 24)));

    const diffLivedTime = todayObj.getTime() - dob.getTime();
    const daysLived = Math.max(0, Math.ceil(diffLivedTime / (1000 * 60 * 60 * 24)));
    const daysRemaining = Math.max(0, totalDays - daysLived);

    let age = todayObj.getFullYear() - dob.getFullYear();
    const m = todayObj.getMonth() - dob.getMonth();
    if (m < 0 || (m === 0 && todayObj.getDate() < dob.getDate())) {
      age--;
    }
    const currentAge = Math.max(0, age);

    const weeksRemaining = Math.ceil(daysRemaining / 7);
    const monthsRemaining = Math.max(
      0,
      lifespan * 12 - (todayObj.getFullYear() - dob.getFullYear()) * 12 - (todayObj.getMonth() - dob.getMonth())
    );
    const yearsRemaining = Math.max(0, lifespan - currentAge);

    const pctUsed = Number(((daysLived / totalDays) * 100).toFixed(2));
    const pctRemaining = Number((100 - pctUsed).toFixed(2));

    return {
      currentAge,
      daysLived,
      daysRemaining,
      weeksRemaining,
      monthsRemaining,
      yearsRemaining,
      pctUsed,
      pctRemaining
    };
  }, [birthDateObj, todayObj, settings.expectedLifespanYears]);

  const defaultMilestones = [
    { age: 18, label: 'Adulthood & Civic Responsibility' },
    { age: 20, label: 'Entering Twenties' },
    { age: 25, label: 'Quarter-Life Calibration' },
    { age: 30, label: 'Peak Cognitive Window' },
    { age: 40, label: 'Mid-Career Authority' },
    { age: 50, label: 'Executive Synthesis' },
    { age: 60, label: 'Master Horizon' }
  ];

  const milestonesMap = useMemo(() => {
    const map: { [age: number]: string } = {};
    defaultMilestones.forEach(m => {
      map[m.age] = m.label;
    });
    if (settings.customMilestones) {
      settings.customMilestones.forEach(m => {
        map[m.ageYears] = m.label;
      });
    }
    return map;
  }, [settings.customMilestones]);

  // Unified brutalist cell registers (preserving persisted themeColor keys for backwards compatibility)
  const brutalistCells = {
    past: 'bg-[#19191F] border-[#383844] text-[#A1A1AA]',
    today: 'bg-[#DC2626] border-[#EF4444] text-[#FAFAFA]',
    future: 'bg-[#08080A] border-[#24242C] text-[#71717A]'
  };

  const themeColors: Record<LifeCalendarSettings['themeColor'], typeof brutalistCells> = {
    cyan: brutalistCells,
    emerald: brutalistCells,
    amber: brutalistCells,
    blue: brutalistCells,
    rose: brutalistCells
  };

  const activeColor = themeColors[settings.themeColor] || brutalistCells;

  const handleSaveReflection = (e: React.FormEvent) => {
    e.preventDefault();
    playSound('click', soundEnabled);

    const updatedReflections = {
      ...(state.lifeReflections || {}),
      [todayStr]: todayReflection
    };

    const updatedArchive = { ...(state.lifeHistoryArchive || {}) };
    if (updatedArchive[todayStr]) {
      updatedArchive[todayStr].reflection = todayReflection;
    }

    onUpdateState({
      ...state,
      lifeReflections: updatedReflections,
      lifeHistoryArchive: updatedArchive
    });

    setReflectionSaved(true);
    setTimeout(() => setReflectionSaved(false), 2000);
  };

  const handleAddMilestone = (e: React.FormEvent) => {
    e.preventDefault();
    setMilestoneError('');

    const age = parseInt(milestoneAge, 10);
    if (isNaN(age) || age <= 0 || age > settings.expectedLifespanYears) {
      setMilestoneError(`Enter a valid age between 1 and ${settings.expectedLifespanYears}.`);
      playSound('failure', soundEnabled);
      return;
    }

    if (!milestoneLabel.trim()) {
      setMilestoneError('Enter a description for the milestone.');
      playSound('failure', soundEnabled);
      return;
    }

    const newMilestone = {
      id: `milestone_${Date.now()}`,
      ageYears: age,
      label: milestoneLabel.trim()
    };

    const updatedCustom = [...(settings.customMilestones || []), newMilestone].sort((a, b) => a.ageYears - b.ageYears);

    onUpdateState({
      ...state,
      lifeCalendarSettings: {
        ...settings,
        customMilestones: updatedCustom
      }
    });

    setMilestoneAge('');
    setMilestoneLabel('');
    playSound('levelUp', soundEnabled);
  };

  const handleDeleteMilestone = (id: string) => {
    playSound('click', soundEnabled);
    const updatedCustom = (settings.customMilestones || []).filter(m => m.id !== id);
    onUpdateState({
      ...state,
      lifeCalendarSettings: {
        ...settings,
        customMilestones: updatedCustom
      }
    });
  };

  const renderDailyDetailView = () => {
    const startYear = birthDateObj.getFullYear() + selectedYear;

    const days: { dateStr: string; label: string; state: 'past' | 'today' | 'future'; dateObj: Date }[] = [];
    const birthYear = birthDateObj.getFullYear();
    const dobMonth = birthDateObj.getMonth();
    const dobDate = birthDateObj.getDate();

    const yearStart = new Date(birthYear + selectedYear, dobMonth, dobDate);
    const yearEnd = new Date(birthYear + selectedYear + 1, dobMonth, dobDate);

    const cur = new Date(yearStart);
    while (cur < yearEnd) {
      const year = cur.getFullYear();
      const month = String(cur.getMonth() + 1).padStart(2, '0');
      const date = String(cur.getDate()).padStart(2, '0');
      const curDateStr = `${year}-${month}-${date}`;

      let dayState: 'past' | 'today' | 'future' = 'past';
      const compareCur = new Date(year, cur.getMonth(), cur.getDate()).getTime();
      const compareToday = new Date(todayObj.getFullYear(), todayObj.getMonth(), todayObj.getDate()).getTime();

      if (compareCur === compareToday) dayState = 'today';
      else if (compareCur > compareToday) dayState = 'future';

      days.push({
        dateStr: curDateStr,
        label: cur.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
        state: dayState,
        dateObj: new Date(cur)
      });

      cur.setDate(cur.getDate() + 1);
    }

    const monthsGroup: { [monthName: string]: typeof days } = {};
    days.forEach(d => {
      const mName = d.dateObj.toLocaleDateString('en-US', { month: 'long' });
      if (!monthsGroup[mName]) monthsGroup[mName] = [];
      monthsGroup[mName].push(d);
    });

    const isCurrentYear = selectedYear === currentAge;

    return (
      <div className="space-y-5">
        <div className="flex items-center justify-between bg-[#0B0B0E] p-3 rounded-[2px] border border-[#24242C]">
          <button
            type="button"
            disabled={selectedYear === 0}
            onClick={() => {
              setSelectedYear(prev => prev - 1);
              playSound('click', soundEnabled);
            }}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center bg-[#121216] border border-[#24242C] hover:border-[#383844] text-[#A1A1AA] hover:text-[#FAFAFA] rounded-[2px] cursor-pointer disabled:opacity-30 transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="text-center tabular-nums">
            <span className="text-[10px] font-mono tracking-[0.14em] text-[#71717A] uppercase block">
              Active Time Slice
            </span>
            <span className="text-xs font-bold font-mono text-[#FAFAFA] uppercase">
              Year {selectedYear + 1} · Age {selectedYear} · {startYear}–{startYear + 1}
              {isCurrentYear && <span className="ml-2 text-[#DC2626]">Current</span>}
            </span>
          </div>

          <button
            type="button"
            disabled={selectedYear >= settings.expectedLifespanYears - 1}
            onClick={() => {
              setSelectedYear(prev => prev + 1);
              playSound('click', soundEnabled);
            }}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center bg-[#121216] border border-[#24242C] hover:border-[#383844] text-[#A1A1AA] hover:text-[#FAFAFA] rounded-[2px] cursor-pointer disabled:opacity-30 transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {milestonesMap[selectedYear] && (
          <div className="flex items-center gap-3 bg-[#0B0B0E] border border-[#DC2626] p-3.5 rounded-[2px]">
            <Trophy className="w-4 h-4 text-[#DC2626] shrink-0" />
            <div className="text-xs">
              <span className="font-mono text-[10px] text-[#71717A] uppercase block">Milestone Horizon</span>
              <span className="font-mono text-[#FAFAFA] font-semibold uppercase">
                Age {selectedYear}: {milestonesMap[selectedYear]}
              </span>
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {Object.entries(monthsGroup).map(([mName, mDays]) => (
            <div key={mName} className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-3 space-y-2">
              <span className="text-[10px] font-mono text-[#71717A] uppercase block font-semibold tracking-wider border-b border-[#24242C] pb-1">
                {mName}
              </span>
              <div className="grid grid-cols-7 gap-1">
                {mDays.map(d => {
                  const hasArchive = state.lifeHistoryArchive?.[d.dateStr];
                  const hasReflection = state.lifeReflections?.[d.dateStr];
                  const isToday = d.state === 'today';
                  const cellColor =
                    d.state === 'today' ? activeColor.today : d.state === 'past' ? activeColor.past : activeColor.future;

                  return (
                    <button
                      type="button"
                      key={d.dateStr}
                      onClick={() => {
                        if (d.state === 'past' || isToday) {
                          setSelectedDateArchive(d.dateStr);
                          playSound('click', soundEnabled);
                        }
                      }}
                      className={`aspect-square rounded-[1px] border flex items-center justify-center cursor-pointer transition-colors hover:border-[#FAFAFA] relative group ${cellColor}`}
                      title={`${d.label} (${d.dateStr})`}
                    >
                      {(hasArchive || hasReflection) && d.state === 'past' && (
                        <div className="w-1 h-1 bg-[#DC2626]" />
                      )}
                      <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 hidden group-hover:block z-20 bg-[#060608] border border-[#383844] text-[10px] font-mono py-1 px-2 rounded-[2px] whitespace-nowrap text-[#FAFAFA] pointer-events-none">
                        {d.label} {isToday ? '(Today)' : ''}
                        {(hasArchive || hasReflection) && ' · Logged'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderMonthlyView = () => {
    const totalMonths = settings.expectedLifespanYears * 12;
    const months: { ageYears: number; monthIndex: number; state: 'past' | 'today' | 'future'; dateStr: string }[] = [];
    const monthsLivedTotal =
      (todayObj.getFullYear() - birthDateObj.getFullYear()) * 12 + (todayObj.getMonth() - birthDateObj.getMonth());

    for (let i = 0; i < totalMonths; i++) {
      const ageYears = Math.floor(i / 12);
      const monthIndex = i % 12;

      const targetDate = new Date(birthDateObj);
      targetDate.setMonth(birthDateObj.getMonth() + i);
      const y = targetDate.getFullYear();
      const m = String(targetDate.getMonth() + 1).padStart(2, '0');

      let mState: 'past' | 'today' | 'future' = 'past';
      if (i === monthsLivedTotal) mState = 'today';
      else if (i > monthsLivedTotal) mState = 'future';

      months.push({ ageYears, monthIndex, state: mState, dateStr: `${y}-${m}-01` });
    }

    return (
      <div className="space-y-4">
        <div className="flex justify-between items-center text-[11px] font-mono text-[#71717A] uppercase tabular-nums">
          <span>Age 0</span>
          <span>Monthly Matrix ({totalMonths} Months)</span>
          <span>Age {settings.expectedLifespanYears}</span>
        </div>

        <div className="grid grid-cols-12 gap-1.5 p-4 bg-[#0B0B0E] border border-[#24242C] rounded-[2px]">
          {months.map((m, idx) => {
            const isMilestoneYear = milestonesMap[m.ageYears] && m.monthIndex === 0;
            const isToday = m.state === 'today';
            const cellColor =
              m.state === 'today' ? activeColor.today : m.state === 'past' ? activeColor.past : activeColor.future;

            return (
              <button
                type="button"
                key={idx}
                className={`aspect-square rounded-[1px] border flex items-center justify-center transition-colors cursor-pointer relative group ${cellColor} ${
                  isMilestoneYear && m.state !== 'today' ? 'border-[#FAFAFA]' : ''
                }`}
                onClick={() => {
                  setSelectedYear(m.ageYears);
                  setZoomLevel('daily');
                  playSound('click', soundEnabled);
                }}
              >
                {isMilestoneYear && m.state !== 'today' && <div className="w-1.5 h-1.5 bg-[#DC2626]" />}

                <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 hidden group-hover:block z-20 bg-[#060608] border border-[#383844] text-[10px] font-mono py-1 px-2 rounded-[2px] whitespace-nowrap text-[#FAFAFA] pointer-events-none">
                  Age {m.ageYears}y, Mo {m.monthIndex + 1} {isToday ? '(Current)' : ''}
                  {milestonesMap[m.ageYears] && m.monthIndex === 0 && ` · ${milestonesMap[m.ageYears]}`}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const renderYearlyView = () => {
    const totalYears = settings.expectedLifespanYears;
    const years: { ageYears: number; state: 'past' | 'today' | 'future' }[] = [];

    for (let i = 0; i < totalYears; i++) {
      let yState: 'past' | 'today' | 'future' = 'past';
      if (i === currentAge) yState = 'today';
      else if (i > currentAge) yState = 'future';
      years.push({ ageYears: i, state: yState });
    }

    return (
      <div className="space-y-4">
        <div className="flex justify-between items-center text-[11px] font-mono text-[#71717A] uppercase">
          <span>Inception</span>
          <span>Yearly Milestone Cells</span>
          <span>Horizon</span>
        </div>

        <div className="grid grid-cols-5 sm:grid-cols-10 gap-2.5 p-4 bg-[#0B0B0E] border border-[#24242C] rounded-[2px]">
          {years.map((y) => {
            const hasMilestone = !!milestonesMap[y.ageYears];
            const isToday = y.state === 'today';
            const cellColor =
              y.state === 'today' ? activeColor.today : y.state === 'past' ? activeColor.past : activeColor.future;

            return (
              <button
                type="button"
                key={y.ageYears}
                onClick={() => {
                  setSelectedYear(y.ageYears);
                  setZoomLevel('daily');
                  playSound('click', soundEnabled);
                }}
                className={`flex flex-col justify-between p-3 h-20 rounded-[2px] border cursor-pointer transition-colors relative group text-left tabular-nums ${cellColor} ${
                  hasMilestone && !isToday ? 'border-[#DC2626]' : ''
                }`}
              >
                <div className="flex justify-between items-start w-full">
                  <span className="text-[11px] font-mono font-bold">Y{y.ageYears + 1}</span>
                  {hasMilestone && <Trophy className={`w-3.5 h-3.5 ${isToday ? 'text-[#FAFAFA]' : 'text-[#DC2626]'}`} />}
                </div>

                <span className="text-[9px] font-mono uppercase tracking-wider opacity-80 mt-auto">
                  {isToday ? 'Active' : y.state === 'past' ? 'Past' : 'Future'}
                </span>

                <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 hidden group-hover:block z-20 bg-[#060608] border border-[#383844] text-[10px] font-mono py-1 px-2 rounded-[2px] whitespace-nowrap text-[#FAFAFA] pointer-events-none">
                  Age {y.ageYears} ({birthDateObj.getFullYear() + y.ageYears})
                  {milestonesMap[y.ageYears] && ` · ${milestonesMap[y.ageYears]}`}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const renderLifetimeView = () => {
    const totalYears = settings.expectedLifespanYears;
    const totalWeeks = totalYears * 52;
    const weeks: { ageYears: number; weekIndex: number; state: 'past' | 'today' | 'future' }[] = [];

    const diffTime = todayObj.getTime() - birthDateObj.getTime();
    const weeksLivedTotal = Math.max(0, Math.floor(diffTime / (1000 * 60 * 60 * 24 * 7)));

    for (let i = 0; i < totalWeeks; i++) {
      const ageYears = Math.floor(i / 52);
      const weekIndex = i % 52;
      let wState: 'past' | 'today' | 'future' = 'past';
      if (i === weeksLivedTotal) wState = 'today';
      else if (i > weeksLivedTotal) wState = 'future';
      weeks.push({ ageYears, weekIndex, state: wState });
    }

    return (
      <div className="space-y-4">
        <div className="flex justify-between items-center text-[11px] font-mono text-[#71717A] uppercase tabular-nums">
          <span>Week 1</span>
          <span>Lifetime Matrix ({totalWeeks.toLocaleString()} Weeks)</span>
          <span>Week {totalWeeks.toLocaleString()}</span>
        </div>

        <div className="overflow-x-auto p-4 bg-[#0B0B0E] border border-[#24242C] rounded-[2px]">
          <div className="min-w-[650px] space-y-1">
            <div className="flex justify-between text-[9px] font-mono text-[#71717A] mb-1.5 pl-12">
              <span>W1</span>
              <span>W10</span>
              <span>W20</span>
              <span>W30</span>
              <span>W40</span>
              <span>W52</span>
            </div>

            {Array.from({ length: totalYears }).map((_, yIdx) => {
              const yearMilestone = milestonesMap[yIdx];
              return (
                <div key={yIdx} className="flex items-center gap-2">
                  <span className="w-10 text-[9px] font-mono text-[#71717A] select-none text-right uppercase tabular-nums">
                    {yIdx}y
                  </span>

                  <div className="flex-1 grid grid-cols-[repeat(52,minmax(0,1fr))] gap-0.5">
                    {Array.from({ length: 52 }).map((__, wIdx) => {
                      const absoluteWeekIdx = yIdx * 52 + wIdx;
                      const w = weeks[absoluteWeekIdx];
                      if (!w) return null;

                      const isToday = w.state === 'today';
                      const cellColor =
                        w.state === 'today' ? activeColor.today : w.state === 'past' ? activeColor.past : activeColor.future;

                      return (
                        <button
                          type="button"
                          key={wIdx}
                          onClick={() => {
                            setSelectedYear(yIdx);
                            setZoomLevel('daily');
                            playSound('click', soundEnabled);
                          }}
                          className={`aspect-square rounded-[1px] border-[0.5px] cursor-pointer relative group ${cellColor} ${
                            yearMilestone && wIdx === 0 ? 'border-[#FAFAFA]' : ''
                          }`}
                        >
                          <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 hidden group-hover:block z-20 bg-[#060608] border border-[#383844] text-[9px] font-mono py-1 px-2 rounded-[2px] whitespace-nowrap text-[#FAFAFA] pointer-events-none">
                            Age {yIdx}y, W{wIdx + 1} {isToday ? '(Current)' : ''}
                            {yearMilestone && wIdx === 0 && ` · ${yearMilestone}`}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  };

  const renderHistoryModal = () => {
    if (!selectedDateArchive) return null;

    const archive: DailyLifeArchive | undefined = state.lifeHistoryArchive?.[selectedDateArchive];
    const reflection = state.lifeReflections?.[selectedDateArchive] || archive?.reflection;
    const formattedDate = new Date(selectedDateArchive).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#060608]/85 p-4">
        <div className="w-full max-w-2xl bg-[#121216] border border-[#24242C] rounded-[2px] p-6 relative">
          <div className="flex justify-between items-center border-b border-[#24242C] pb-4 mb-5">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-[#DC2626]" />
              <h3 className="text-xs font-semibold font-mono uppercase tracking-[0.14em] text-[#FAFAFA]">
                Timeline Archive Record
              </h3>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedDateArchive(null);
                playSound('click', soundEnabled);
              }}
              className="min-h-[36px] px-3 border border-[#24242C] hover:border-[#383844] bg-[#0B0B0E] text-[#A1A1AA] hover:text-[#FAFAFA] text-xs font-mono uppercase cursor-pointer rounded-[2px]"
            >
              Close
            </button>
          </div>

          <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
            <div className="grid grid-cols-2 gap-4 bg-[#0B0B0E] p-4 border border-[#24242C] rounded-[2px] font-mono text-xs tabular-nums">
              <div>
                <span className="text-[#71717A] text-[10px] block uppercase">Date</span>
                <span className="text-[#FAFAFA] font-semibold">{formattedDate}</span>
              </div>
              <div>
                <span className="text-[#71717A] text-[10px] block uppercase">Sector Key</span>
                <span className="text-[#A1A1AA] font-semibold">{selectedDateArchive}</span>
              </div>
            </div>

            {archive ? (
              <div className="space-y-4">
                {reflection && (
                  <div className="bg-[#0B0B0E] p-4 border border-[#24242C] rounded-[2px] space-y-1">
                    <span className="text-[10px] font-mono text-[#DC2626] uppercase tracking-wider block font-semibold">
                      Daily Reflection
                    </span>
                    <p className="text-[#FAFAFA] text-xs italic leading-relaxed">"{reflection}"</p>
                  </div>
                )}

                <div>
                  <span className="text-[10px] font-mono text-[#71717A] uppercase tracking-wider block mb-2">
                    Completed Tasks
                  </span>
                  {archive.completedQuests.length > 0 ? (
                    <div className="divide-y divide-[#24242C] border border-[#24242C] bg-[#0B0B0E] rounded-[2px]">
                      {archive.completedQuests.map((q, qIdx) => (
                        <div key={qIdx} className="flex justify-between items-center px-3.5 py-2.5 text-xs font-mono text-[#FAFAFA] tabular-nums">
                          <span className="truncate font-sans">{q.text}</span>
                          <span className="text-[#DC2626] shrink-0 ml-2 font-semibold">+{q.xpReward} XP</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <span className="text-xs text-[#71717A] font-mono block">No completed tasks logged.</span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="bg-[#0B0B0E] border border-[#24242C] p-4 rounded-[2px] space-y-3">
                    <div>
                      <span className="text-[10px] font-mono text-[#71717A] uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                        <Activity className="w-3.5 h-3.5 text-[#DC2626]" />
                        <span>Physical Output</span>
                      </span>
                      {archive.workout ? (
                        <div className="grid grid-cols-2 gap-2 text-xs font-mono text-[#A1A1AA] tabular-nums">
                          <div>Pushups: <span className="text-[#FAFAFA] font-semibold">{archive.workout.pushups}</span></div>
                          <div>Pullups: <span className="text-[#FAFAFA] font-semibold">{archive.workout.pullups}</span></div>
                          <div>Squats: <span className="text-[#FAFAFA] font-semibold">{archive.workout.squats}</span></div>
                          <div>Run: <span className="text-[#FAFAFA] font-semibold">{archive.workout.runKm} km</span></div>
                        </div>
                      ) : (
                        <span className="text-xs text-[#71717A]">No exercise logged.</span>
                      )}
                    </div>

                    <div className="border-t border-[#24242C] pt-3">
                      <span className="text-[10px] font-mono text-[#71717A] uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                        <Compass className="w-3.5 h-3.5 text-[#DC2626]" />
                        <span>Faith Alignment</span>
                      </span>
                      {archive.prayerCompleted ? (
                        <div className="flex gap-1.5 flex-wrap">
                          {Object.entries(archive.prayerCompleted).map(([name, completed]) => (
                            <span
                              key={name}
                              className={`text-[10px] font-mono px-2 py-0.5 rounded-[2px] border uppercase ${
                                completed
                                  ? 'bg-[#DC2626] border-[#DC2626] text-[#FAFAFA] font-semibold'
                                  : 'bg-[#08080A] border-[#24242C] text-[#71717A]'
                              }`}
                            >
                              {name}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-[#71717A]">No faith log recorded.</span>
                      )}
                    </div>
                  </div>

                  <div className="bg-[#0B0B0E] border border-[#24242C] p-4 rounded-[2px] space-y-3">
                    <div>
                      <span className="text-[10px] font-mono text-[#71717A] uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                        <BookOpen className="w-3.5 h-3.5 text-[#DC2626]" />
                        <span>Study & Yield</span>
                      </span>
                      <div className="text-xs font-mono text-[#A1A1AA] space-y-1 tabular-nums">
                        <div>Study: <span className="text-[#FAFAFA] font-semibold">{archive.studyHours}h</span></div>
                        <div>XP Earned: <span className="text-[#DC2626] font-semibold">+{archive.xpEarned} XP</span></div>
                      </div>
                    </div>

                    <div className="border-t border-[#24242C] pt-3">
                      <span className="text-[10px] font-mono text-[#71717A] uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                        <Trophy className="w-3.5 h-3.5 text-[#DC2626]" />
                        <span>Milestones</span>
                      </span>
                      {archive.achievementsUnlocked && archive.achievementsUnlocked.length > 0 ? (
                        <div className="space-y-1">
                          {archive.achievementsUnlocked.map((name, aIdx) => (
                            <div key={aIdx} className="text-xs font-mono text-[#FAFAFA]">
                              · {name}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-[#71717A]">No milestones unlocked.</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ) : reflection ? (
              <div className="bg-[#0B0B0E] p-4 border border-[#24242C] rounded-[2px] space-y-1">
                <span className="text-[10px] font-mono text-[#DC2626] uppercase tracking-wider block font-semibold">
                  Daily Reflection
                </span>
                <p className="text-[#FAFAFA] text-xs italic leading-relaxed">"{reflection}"</p>
              </div>
            ) : (
              <div className="text-center py-6 text-xs font-mono text-[#71717A]">
                No archived records for this date. Complete tasks or record reflections to populate timeline logs.
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 sm:p-6">
        <div className="flex flex-col md:flex-row gap-4 justify-between items-start md:items-center">
          <div className="space-y-1">
            <h2 className="font-display text-lg text-[#FAFAFA] flex items-center gap-2 tracking-tight">
              <Calendar className="w-4.5 h-4.5 text-[#DC2626]" />
              <span>Lifetime Deep Horizon</span>
            </h2>
            <p className="text-xs text-[#A1A1AA] max-w-xl">
              Chronological mapping of expected lifespan. Time is finite—audit every block against deliberate goals.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5 shrink-0">
            {(['daily', 'monthly', 'yearly', 'lifetime'] as const).map((view) => (
              <button
                type="button"
                key={view}
                onClick={() => {
                  setZoomLevel(view);
                  playSound('click', soundEnabled);
                }}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-[2px] border text-[11px] font-mono font-semibold uppercase tracking-wider cursor-pointer transition-colors ${
                  zoomLevel === view
                    ? 'bg-[#DC2626] border-[#DC2626] text-[#FAFAFA]'
                    : 'bg-[#0B0B0E] border-[#24242C] text-[#A1A1AA] hover:text-[#FAFAFA]'
                }`}
              >
                {view}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Telemetry */}
      {settings.showStats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 tabular-nums font-mono">
          <div className="bg-[#121216] border border-[#24242C] rounded-[2px] p-4 space-y-1">
            <span className="text-[10px] text-[#71717A] uppercase block">Age</span>
            <span className="font-display text-lg text-[#FAFAFA] block">{currentAge} Years</span>
            <span className="text-[10px] text-[#71717A] block">{settings.birthDate}</span>
          </div>

          <div className="bg-[#121216] border border-[#24242C] rounded-[2px] p-4 space-y-1">
            <span className="text-[10px] text-[#71717A] uppercase block">Elapsed</span>
            <span className="font-display text-lg text-[#FAFAFA] block">{daysLived.toLocaleString()} Days</span>
            <span className="text-[10px] text-[#71717A] block">{pctUsed}% Spent</span>
          </div>

          <div className="bg-[#121216] border border-[#24242C] rounded-[2px] p-4 space-y-1">
            <span className="text-[10px] text-[#71717A] uppercase block">Remaining</span>
            <span className="font-display text-lg text-[#DC2626] block">{daysRemaining.toLocaleString()} Days</span>
            <span className="text-[10px] text-[#71717A] block">{pctRemaining}% Open</span>
          </div>

          <div className="bg-[#121216] border border-[#24242C] rounded-[2px] p-4 space-y-1">
            <span className="text-[10px] text-[#71717A] uppercase block">Horizon Breakdown</span>
            <div className="text-[11px] text-[#A1A1AA] leading-snug">
              {weeksRemaining.toLocaleString()} Weeks
              <br />
              {monthsRemaining.toLocaleString()} Months
              <br />
              {yearsRemaining} Years
            </div>
          </div>
        </div>
      )}

      {/* Calendar Grid */}
      <div className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 sm:p-6">
        {zoomLevel === 'daily' && renderDailyDetailView()}
        {zoomLevel === 'monthly' && renderMonthlyView()}
        {zoomLevel === 'yearly' && renderYearlyView()}
        {zoomLevel === 'lifetime' && renderLifetimeView()}
      </div>

      {/* Reflection & Milestones */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <h3 className="text-xs font-semibold text-[#FAFAFA] uppercase mb-2 flex items-center gap-2 font-mono tracking-[0.14em]">
              <BookOpen className="w-4 h-4 text-[#DC2626]" />
              <span>Daily Reflection</span>
            </h3>
            <p className="text-xs text-[#A1A1AA] leading-relaxed">
              Record concise daily execution notes into your permanent chronological archive.
            </p>

            <form onSubmit={handleSaveReflection} className="mt-4 space-y-3">
              <textarea
                value={todayReflection}
                onChange={(e) => setTodayReflection(e.target.value)}
                placeholder="What meaningful discipline did you execute today?"
                className="w-full h-24 bg-[#08080A] border border-[#24242C] rounded-[2px] p-3 text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none focus:border-[#DC2626] resize-none"
              />
              <div className="flex justify-between items-center">
                <span className="text-[11px] font-mono text-[#71717A] tabular-nums">{todayStr}</span>
                <button
                  type="submit"
                  className="min-h-[40px] px-4 py-2 bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] text-xs font-mono font-semibold uppercase tracking-wider rounded-[2px] cursor-pointer flex items-center gap-2 transition-colors"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Entry</span>
                </button>
              </div>
            </form>

            {reflectionSaved && (
              <p className="text-[#FAFAFA] text-[11px] font-mono mt-2 flex items-center justify-end gap-1.5">
                <Check className="w-3.5 h-3.5 text-[#DC2626]" />
                <span>Entry archived</span>
              </p>
            )}
          </div>

          {settings.showMotivations && (
            <div className="border-t border-[#24242C] pt-4 mt-6">
              <span className="text-[10px] font-mono text-[#71717A] uppercase tracking-wider block mb-1">
                Daily Principle
              </span>
              <p className="text-xs text-[#A1A1AA] italic">"{currentQuote}"</p>
            </div>
          )}
        </div>

        <div className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 sm:p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-[#FAFAFA] uppercase flex items-center gap-2 font-mono tracking-[0.14em]">
              <Trophy className="w-4 h-4 text-[#DC2626]" />
              <span>Life Milestones</span>
            </h3>
            <p className="text-xs text-[#A1A1AA] leading-relaxed">
              Mark critical age horizons across monthly, yearly, and weekly lifetime timelines.
            </p>

            <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
              <span className="text-[10px] font-mono text-[#71717A] uppercase block tracking-wider">
                Standard Horizons
              </span>
              {defaultMilestones.map((m, idx) => (
                <div
                  key={idx}
                  className="flex justify-between items-center bg-[#0B0B0E] border border-[#24242C] px-3 py-2 rounded-[2px] text-xs font-mono tabular-nums"
                >
                  <span className="text-[#FAFAFA] font-semibold">Age {m.age}</span>
                  <span className="text-[#A1A1AA] truncate ml-3 font-sans">{m.label}</span>
                </div>
              ))}

              {settings.customMilestones && settings.customMilestones.length > 0 && (
                <>
                  <span className="text-[10px] font-mono text-[#71717A] uppercase block tracking-wider pt-2">
                    Custom Horizons
                  </span>
                  {settings.customMilestones.map((m) => (
                    <div
                      key={m.id}
                      className="flex justify-between items-center bg-[#0B0B0E] border border-[#DC2626]/40 px-3 py-2 rounded-[2px] text-xs font-mono tabular-nums"
                    >
                      <span className="text-[#DC2626] font-semibold shrink-0">Age {m.ageYears}</span>
                      <span className="text-[#FAFAFA] truncate mx-3 font-sans flex-1">{m.label}</span>
                      <button
                        type="button"
                        onClick={() => handleDeleteMilestone(m.id)}
                        aria-label="Delete milestone"
                        className="p-1 text-[#71717A] hover:text-[#EF4444] cursor-pointer transition-colors shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </>
              )}
            </div>
          </div>

          <form onSubmit={handleAddMilestone} className="border-t border-[#24242C] pt-4 space-y-2">
            <span className="text-[10px] font-mono text-[#71717A] uppercase tracking-wider block">
              Add Custom Horizon
            </span>
            <div className="flex gap-2">
              <input
                type="number"
                value={milestoneAge}
                onChange={(e) => setMilestoneAge(e.target.value)}
                placeholder="Age"
                className="bg-[#08080A] border border-[#24242C] rounded-[2px] px-2.5 py-2 text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none focus:border-[#DC2626] text-xs font-mono w-16 text-center tabular-nums"
              />
              <input
                type="text"
                value={milestoneLabel}
                onChange={(e) => setMilestoneLabel(e.target.value)}
                placeholder="Milestone objective"
                className="flex-1 bg-[#08080A] border border-[#24242C] rounded-[2px] px-3 py-2 text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none focus:border-[#DC2626] text-xs"
              />
              <button
                type="submit"
                aria-label="Add milestone"
                className="min-h-[40px] px-3 bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] rounded-[2px] cursor-pointer flex items-center justify-center transition-colors"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
            {milestoneError && <p className="text-[#EF4444] text-[11px] font-mono">{milestoneError}</p>}
          </form>
        </div>
      </div>

      {renderHistoryModal()}
    </div>
  );
}
