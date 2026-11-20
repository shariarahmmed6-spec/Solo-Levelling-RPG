import React, { useState } from 'react';
import { Mission, Character, FitnessLog, LearningLog, BusinessLog, FaithLog } from '../types';
import { playSound } from '../utils/sound';
import { motion } from 'motion/react';
import {
  X,
  Award,
  Flame,
  BookOpen,
  CheckCircle2,
  Trash2,
  Compass,
  Dumbbell,
  Droplet,
  BookOpenCheck,
  Briefcase,
  Laptop,
  Youtube,
  Target,
  Video,
  Sunrise,
  Sun,
  CloudSun,
  Sunset,
  Moon
} from 'lucide-react';

interface MissionDashboardModalProps {
  mission: Mission;
  character: Character;
  onClose: () => void;
  onUpdateMission: (updated: Mission) => void;
  onLogLearning: (log: Omit<LearningLog, 'id' | 'date'>) => void;
  onLogBusiness: (log: Omit<BusinessLog, 'id' | 'date'>) => void;
  onLogFaith: (log: Omit<FaithLog, 'date'>) => void;
  onLogFitness: (log: Omit<FitnessLog, 'date'>) => void;
  soundEnabled: boolean;
  learningLogs?: LearningLog[];
}

function getTrackIcon(mission: Mission) {
  switch (mission.id) {
    case 'hsc':
      return BookOpen;
    case 'creator':
      return Video;
    case 'faith':
      return Compass;
    case 'fitness':
      return Dumbbell;
    default:
      return Target;
  }
}

export default function MissionDashboardModal({
  mission,
  character,
  onClose,
  onUpdateMission,
  onLogLearning,
  onLogBusiness,
  onLogFaith,
  onLogFitness,
  soundEnabled,
  learningLogs = []
}: MissionDashboardModalProps) {
  const [activeTab, setActiveTab] = useState<'stats' | 'boss' | 'objectives'>('stats');

  // HSC Mission States
  const [focusPreset, setFocusPreset] = useState<'25' | '50' | '90' | 'custom'>('25');
  const [customStudyMinutes, setCustomStudyMinutes] = useState<number>(60);
  const [studyNotes, setStudyNotes] = useState<string>('');

  // Creator Mission States
  const [newIdeaTitle, setNewIdeaTitle] = useState<string>('');
  const [newIdeaCategory] = useState<string>('Tech/Productivity');
  const [ytTask, setYtTask] = useState<'script' | 'record' | 'edit' | 'thumbnail' | 'upload' | 'analyze'>('script');
  const [contestProjectName, setContestProjectName] = useState<string>('');
  const [contestHours] = useState<number>(3);
  const [contestWonAmount] = useState<number>(250);
  const [newSkillName, setNewSkillName] = useState<string>('');
  const [newSkillCategory, setNewSkillCategory] = useState<string>('AI Tool');

  // Faith Mission States
  const [localSalah, setLocalSalah] = useState({
    fajr: false,
    dhuhr: false,
    asr: false,
    maghrib: false,
    isha: false
  });
  const [localQuranPages, setLocalQuranPages] = useState<number>(2);
  const [dhikrText, setDhikrText] = useState<'SubhanAllah' | 'Alhamdulillah' | 'Allahu Akbar' | 'Astaghfirullah'>('SubhanAllah');
  const [newJournalEntry, setNewJournalEntry] = useState<string>('');

  // Fitness Mission States
  const [localPushups, setLocalPushups] = useState<number>(0);
  const [localPullups, setLocalPullups] = useState<number>(0);
  const [localSquats, setLocalSquats] = useState<number>(0);
  const [localRunKm, setLocalRunKm] = useState<number>(0);
  const [proteinGrams, setProteinGrams] = useState<number>(120);

  const TrackIcon = getTrackIcon(mission);

  const handleDhikrTap = () => {
    playSound('click', soundEnabled);
    const updated = { ...mission };
    updated.stats.dhikrCount = (updated.stats.dhikrCount || 0) + 1;
    onUpdateMission(updated);
  };

  const submitHscStudy = (e: React.FormEvent) => {
    e.preventDefault();

    let duration = 25;
    let focusLabel = 'Pomodoro Block';
    if (focusPreset === '50') {
      duration = 50;
      focusLabel = 'Deep Focus Sprint';
    } else if (focusPreset === '90') {
      duration = 90;
      focusLabel = 'Extended Focus Block';
    } else if (focusPreset === 'custom') {
      duration = customStudyMinutes;
      focusLabel = 'Custom Focus Block';
    }

    onLogLearning({
      type: 'course',
      title: focusLabel,
      durationMinutes: duration,
      progressPercent: 100,
      notes: studyNotes.trim() || `Completed a structured ${duration}-minute study block.`
    });

    const durationHours = duration / 60;
    const isDeep = duration >= 50;

    const updated = { ...mission };
    updated.stats = {
      ...updated.stats,
      studyHours: (updated.stats.studyHours || 0) + durationHours,
      focusSessions: (updated.stats.focusSessions || 0) + 1,
      deepWorkSessions: (updated.stats.deepWorkSessions || 0) + (isDeep ? 1 : 0),
      lifetimeStudyHours: (updated.stats.lifetimeStudyHours || 0) + durationHours
    };
    onUpdateMission(updated);

    playSound('missionComplete', soundEnabled);
    setStudyNotes('');
  };

  const submitYtTask = (e: React.FormEvent) => {
    e.preventDefault();
    const taskLabels: Record<string, string> = {
      script: 'Draft Video Script',
      record: 'Record Video/Audio',
      edit: 'Video Editing Sprint',
      thumbnail: 'Design Video Thumbnail',
      upload: 'SEO & Publish Content',
      analyze: 'Analyze Performance Metrics'
    };
    const hoursAssigned = ytTask === 'edit' || ytTask === 'record' ? 2 : 1;

    onLogBusiness({
      projectName: `YouTube: ${taskLabels[ytTask]}`,
      deepWorkHours: hoursAssigned,
      income: 0,
      clientsCount: 0,
      revenue: 0,
      completedTasksCount: 1
    });

    const updated = { ...mission };
    updated.stats = {
      ...updated.stats,
      videosCreated: (updated.stats.videosCreated || 0) + (ytTask === 'upload' ? 1 : 0),
      deepWorkHours: (updated.stats.deepWorkHours || 0) + hoursAssigned
    };
    onUpdateMission(updated);

    playSound('missionComplete', soundEnabled);
  };

  const submitContestSubmission = (e: React.FormEvent) => {
    e.preventDefault();
    const name = contestProjectName.trim() || 'Client Design Submission';

    onLogBusiness({
      projectName: `Contest Submission: ${name}`,
      deepWorkHours: contestHours,
      income: 0,
      clientsCount: 0,
      revenue: 0,
      completedTasksCount: 1
    });

    const updated = { ...mission };
    updated.stats = {
      ...updated.stats,
      contestsSubmitted: (updated.stats.contestsSubmitted || 0) + 1,
      deepWorkHours: (updated.stats.deepWorkHours || 0) + contestHours
    };
    onUpdateMission(updated);

    playSound('missionComplete', soundEnabled);
    setContestProjectName('');
  };

  const submitContestWin = (e: React.FormEvent) => {
    e.preventDefault();
    const name = contestProjectName.trim() || 'Design Contest Award';

    onLogBusiness({
      projectName: `Contest Win: ${name}`,
      deepWorkHours: 4,
      income: contestWonAmount,
      clientsCount: 1,
      revenue: contestWonAmount,
      completedTasksCount: 1
    });

    const updated = { ...mission };
    updated.stats = {
      ...updated.stats,
      contestsWon: (updated.stats.contestsWon || 0) + 1,
      incomeEarned: (updated.stats.incomeEarned || 0) + contestWonAmount
    };
    onUpdateMission(updated);

    playSound('levelUp', soundEnabled);
    setContestProjectName('');
  };

  const submitSkillGrowth = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSkillName.trim()) return;

    onLogLearning({
      type: 'course',
      title: `Skill [${newSkillCategory}]: ${newSkillName.trim()}`,
      durationMinutes: 60,
      progressPercent: 100,
      notes: `Studied and applied skill: ${newSkillName.trim()}`
    });

    const updated = { ...mission };
    const currentSkills = updated.stats.skillsLearned || [];
    if (!currentSkills.includes(newSkillName.trim())) {
      updated.stats.skillsLearned = [...currentSkills, newSkillName.trim()];
    }
    const objIndex = updated.monthlyObjectives.findIndex((o: any) => o.id === 'creator_m_skills');
    if (objIndex !== -1) {
      updated.monthlyObjectives[objIndex].current = Math.min(
        updated.monthlyObjectives[objIndex].target,
        updated.monthlyObjectives[objIndex].current + 1
      );
      if (updated.monthlyObjectives[objIndex].current >= updated.monthlyObjectives[objIndex].target) {
        updated.monthlyObjectives[objIndex].completed = true;
      }
    }
    onUpdateMission(updated);

    playSound('missionComplete', soundEnabled);
    setNewSkillName('');
  };

  const addVideoIdea = () => {
    if (!newIdeaTitle.trim()) return;
    const updated = { ...mission };
    updated.stats.ideas = [
      ...(updated.stats.ideas || []),
      { title: newIdeaTitle.trim(), category: newIdeaCategory, date: new Date().toLocaleDateString() }
    ];
    onUpdateMission(updated);
    setNewIdeaTitle('');
    playSound('click', soundEnabled);
  };

  const removeVideoIdea = (index: number) => {
    const updated = { ...mission };
    updated.stats.ideas = (updated.stats.ideas || []).filter((_: any, i: number) => i !== index);
    onUpdateMission(updated);
    playSound('click', soundEnabled);
  };

  const submitFaithLog = () => {
    onLogFaith({
      prayers: localSalah,
      quranPages: localQuranPages,
      dhikrCount: 0,
      lastDhikrPhrase: dhikrText
    });

    setLocalSalah({ fajr: false, dhuhr: false, asr: false, maghrib: false, isha: false });
    setLocalQuranPages(2);
    setNewJournalEntry('');
    playSound('missionComplete', soundEnabled);
  };

  const submitFitnessWorkout = (e: React.FormEvent) => {
    e.preventDefault();
    onLogFitness({
      pushups: localPushups,
      pullups: localPullups,
      squats: localSquats,
      runKm: localRunKm,
      runMinutes: localRunKm * 6,
      calories: Math.round(localRunKm * 60 + (localPushups + localPullups + localSquats) * 0.4),
      weight: 70,
      bodyFat: 15,
      notes: 'Logged via Mission Console'
    });

    const updated = { ...mission };
    updated.stats.proteinDays = (updated.stats.proteinDays || 0) + (proteinGrams >= 140 ? 1 : 0);
    onUpdateMission(updated);

    setLocalPushups(0);
    setLocalPullups(0);
    setLocalSquats(0);
    setLocalRunKm(0);
    playSound('missionComplete', soundEnabled);
  };

  const logHydration = () => {
    const updated = { ...mission };
    updated.stats.waterLitres = Math.min(3, (updated.stats.waterLitres || 0) + 0.25);
    onUpdateMission(updated);
    playSound('click', soundEnabled);
  };

  const claimBossRewards = () => {
    const updated = { ...mission };
    updated.bossBattle.completed = true;
    updated.bossBattle.hp = 0;
    onUpdateMission(updated);
    playSound('levelUp', soundEnabled);
  };

  const xpPercent = Math.min(100, Math.round((mission.xp / Math.max(1, mission.xpNeeded)) * 100));

  const getPrayerIcon = (prayer: string) => {
    switch (prayer) {
      case 'fajr':
        return Sunrise;
      case 'dhuhr':
        return Sun;
      case 'asr':
        return CloudSun;
      case 'maghrib':
        return Sunset;
      default:
        return Moon;
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-[#060608]/85 flex items-center justify-center p-2 sm:p-4">
      <motion.div
        id={`mission_panel_${mission.id}`}
        initial={{ opacity: 0, scale: 0.97, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 12 }}
        className="w-full max-w-2xl bg-[#121216] border border-[#24242C] rounded-[2px] overflow-hidden flex flex-col max-h-[92vh]"
      >
        {/* Header */}
        <div className="p-5 sm:p-6 border-b border-[#24242C] bg-[#0B0B0E] flex justify-between items-start gap-4">
          <div className="space-y-2 min-w-0">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-[2px] border border-[#24242C] bg-[#121216] text-[#DC2626] flex items-center justify-center shrink-0">
                <TrackIcon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <span className="text-[10px] font-mono text-[#DC2626] uppercase tracking-[0.14em] block font-semibold">
                  Objective Console
                </span>
                <h2 className="font-display text-base text-[#FAFAFA] tracking-tight truncate">
                  {mission.name}
                </h2>
              </div>
            </div>
            <p className="text-xs text-[#A1A1AA] leading-relaxed">{mission.description}</p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center border border-[#24242C] hover:border-[#383844] bg-[#121216] rounded-[2px] text-[#A1A1AA] hover:text-[#FAFAFA] cursor-pointer transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Telemetry Strip */}
        <div className="bg-[#08080A] py-3.5 px-6 border-b border-[#24242C] grid grid-cols-3 gap-4 text-center tabular-nums">
          <div className="space-y-0.5">
            <span className="text-[10px] font-mono text-[#71717A] uppercase tracking-wider block">Grade</span>
            <span className="text-sm font-semibold text-[#FAFAFA] font-mono">Level {mission.level}</span>
          </div>
          <div className="space-y-0.5">
            <span className="text-[10px] font-mono text-[#71717A] uppercase tracking-wider block">Rank</span>
            <span className="text-xs font-semibold text-[#FAFAFA] uppercase tracking-wider truncate block">
              {mission.rank}
            </span>
          </div>
          <div className="space-y-0.5">
            <span className="text-[10px] font-mono text-[#71717A] uppercase tracking-wider block">Streak</span>
            <span className="text-xs font-semibold text-[#DC2626] font-mono flex items-center justify-center gap-1">
              <Flame className="w-3.5 h-3.5" />
              {mission.streak || character.level} Days
            </span>
          </div>
        </div>

        {/* Track XP Bar */}
        <div className="bg-[#0B0B0E] px-6 py-2.5 border-b border-[#24242C] flex items-center gap-3 tabular-nums">
          <div className="flex-1 bg-[#08080A] border border-[#24242C] h-1.5 rounded-[1px] overflow-hidden">
            <div className="h-full bg-[#DC2626] transition-all duration-300" style={{ width: `${xpPercent}%` }} />
          </div>
          <span className="text-[11px] font-mono text-[#A1A1AA] font-semibold shrink-0">
            {mission.xp} / {mission.xpNeeded} XP ({xpPercent}%)
          </span>
        </div>

        {/* Sub-Tabs */}
        <div className="flex bg-[#0B0B0E] border-b border-[#24242C]">
          {[
            { id: 'stats', label: 'Operations & Logs' },
            { id: 'boss', label: 'Milestone Sprint' },
            { id: 'objectives', label: 'Strategic Targets' }
          ].map((t) => (
            <button
              type="button"
              key={t.id}
              onClick={() => {
                setActiveTab(t.id as any);
                playSound('click', soundEnabled);
              }}
              className={`flex-1 min-h-[44px] py-2.5 text-xs font-mono uppercase tracking-wider border-b-2 transition-colors cursor-pointer ${
                activeTab === t.id
                  ? 'border-[#DC2626] text-[#FAFAFA] font-semibold bg-[#121216]'
                  : 'border-transparent text-[#71717A] hover:text-[#A1A1AA]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
          {activeTab === 'stats' && (
            <div className="space-y-6">
              {/* === HSC === */}
              {mission.id === 'hsc' && (() => {
                const todayStr = new Date().toISOString().split('T')[0];
                const todayLogs = learningLogs.filter(log => log.date === todayStr);
                const todayHours = todayLogs.reduce((acc, log) => acc + log.durationMinutes / 60, 0);

                const oneDayMs = 24 * 60 * 60 * 1000;
                const startOfWeek = new Date(Date.now() - 7 * oneDayMs);
                const weeklyHours = learningLogs
                  .filter(log => new Date(log.date) >= startOfWeek)
                  .reduce((acc, log) => acc + log.durationMinutes / 60, 0);

                const startOfMonth = new Date(Date.now() - 30 * oneDayMs);
                const monthlyHours = learningLogs
                  .filter(log => new Date(log.date) >= startOfMonth)
                  .reduce((acc, log) => acc + log.durationMinutes / 60, 0);

                const lifetimeHours = learningLogs.reduce((acc, log) => acc + log.durationMinutes / 60, 0);
                const focusSessionsCount = learningLogs.length;
                const deepWorkSessionsCount = learningLogs.filter(log => log.durationMinutes >= 50).length;

                const loggedDates = Array.from(new Set(learningLogs.map(log => log.date))).sort();
                let studyStreak = 0;
                if (loggedDates.length > 0) {
                  const checkDateObj = new Date();
                  let checking = true;
                  while (checking) {
                    const checkStr = checkDateObj.toISOString().split('T')[0];
                    if (loggedDates.includes(checkStr)) {
                      studyStreak++;
                      checkDateObj.setDate(checkDateObj.getDate() - 1);
                    } else {
                      if (checkStr === todayStr) {
                        checkDateObj.setDate(checkDateObj.getDate() - 1);
                        const yesterdayStr = checkDateObj.toISOString().split('T')[0];
                        if (loggedDates.includes(yesterdayStr)) continue;
                      }
                      checking = false;
                    }
                  }
                }

                const dailyGoal = mission.stats.dailyGoalHours || 5;
                const weeklyGoal = mission.stats.weeklyGoalHours || 35;
                const monthlyGoal = mission.stats.monthlyGoalHours || 150;

                const todayProgressPct = Math.min(100, Math.round((todayHours / dailyGoal) * 100));
                const weeklyProgressPct = Math.min(100, Math.round((weeklyHours / weeklyGoal) * 100));
                const monthlyProgressPct = Math.min(100, Math.round((monthlyHours / monthlyGoal) * 100));

                return (
                  <div className="space-y-6">
                    <form onSubmit={submitHscStudy} className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-5 space-y-4">
                      <div className="flex justify-between items-center border-b border-[#24242C] pb-2.5">
                        <span className="text-[11px] font-mono text-[#FAFAFA] uppercase tracking-wider font-semibold">
                          Study Session Logger
                        </span>
                        <span className="text-[10px] font-mono text-[#71717A] uppercase">Manual Entry</span>
                      </div>

                      <div className="space-y-2">
                        <label className="text-[10px] font-mono text-[#71717A] block uppercase tracking-wider">
                          Duration Preset
                        </label>
                        <div className="grid grid-cols-4 gap-2">
                          {[
                            { val: '25', label: '25m', desc: 'Pomodoro' },
                            { val: '50', label: '50m', desc: 'Deep Work' },
                            { val: '90', label: '90m', desc: 'Extended' },
                            { val: 'custom', label: 'Custom', desc: 'Slider' }
                          ].map(preset => (
                            <button
                              key={preset.val}
                              type="button"
                              onClick={() => {
                                setFocusPreset(preset.val as any);
                                playSound('click', soundEnabled);
                              }}
                              className={`min-h-[44px] p-2 rounded-[2px] border font-mono text-center flex flex-col items-center justify-center cursor-pointer transition-colors ${
                                focusPreset === preset.val
                                  ? 'bg-[#DC2626] border-[#DC2626] text-[#FAFAFA] font-semibold'
                                  : 'bg-[#08080A] border-[#24242C] text-[#A1A1AA] hover:text-[#FAFAFA]'
                              }`}
                            >
                              <span className="text-xs font-semibold">{preset.label}</span>
                              <span className="text-[9px] uppercase opacity-80">{preset.desc}</span>
                            </button>
                          ))}
                        </div>
                      </div>

                      {focusPreset === 'custom' && (
                        <div className="space-y-2 bg-[#08080A] p-3 rounded-[2px] border border-[#24242C]">
                          <div className="flex justify-between text-[11px] font-mono text-[#A1A1AA] tabular-nums">
                            <span>Custom Duration</span>
                            <span className="text-[#DC2626] font-semibold">
                              {customStudyMinutes} min ({(customStudyMinutes / 60).toFixed(1)}h)
                            </span>
                          </div>
                          <input
                            type="range"
                            min="15"
                            max="300"
                            step="5"
                            value={customStudyMinutes}
                            onChange={(e) => setCustomStudyMinutes(parseInt(e.target.value, 10))}
                            className="w-full accent-[#DC2626] cursor-pointer"
                          />
                        </div>
                      )}

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-mono text-[#71717A] uppercase tracking-wider block">
                          Session Memo (Optional)
                        </label>
                        <input
                          type="text"
                          placeholder="Mathematics integration sets & physics derivations"
                          value={studyNotes}
                          onChange={(e) => setStudyNotes(e.target.value)}
                          className="w-full min-h-[44px] bg-[#08080A] border border-[#24242C] rounded-[2px] px-3 py-2 text-xs text-[#FAFAFA] focus:border-[#DC2626] outline-none placeholder:text-[#71717A]"
                        />
                      </div>

                      <button
                        type="submit"
                        className="w-full min-h-[44px] py-2.5 bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] text-xs font-mono font-semibold uppercase tracking-wider rounded-[2px] transition-colors cursor-pointer flex items-center justify-center gap-2"
                      >
                        <BookOpenCheck className="w-4 h-4" />
                        <span>Record Study Block</span>
                      </button>
                    </form>

                    {/* Summary */}
                    <div className="space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="text-[11px] font-mono text-[#71717A] uppercase tracking-wider">
                          Study Volume Summary
                        </span>
                        <div className="flex items-center gap-1.5 text-[#DC2626] font-mono text-[11px] font-semibold tabular-nums">
                          <Flame className="w-3.5 h-3.5" />
                          <span>{studyStreak} Day Streak</span>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        {[
                          { label: 'Today', val: todayHours, goal: dailyGoal, pct: todayProgressPct },
                          { label: '7-Day', val: weeklyHours, goal: weeklyGoal, pct: weeklyProgressPct },
                          { label: '30-Day', val: monthlyHours, goal: monthlyGoal, pct: monthlyProgressPct }
                        ].map((card) => (
                          <div
                            key={card.label}
                            className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-4 space-y-3 tabular-nums"
                          >
                            <div className="space-y-1">
                              <span className="text-[10px] font-mono text-[#71717A] uppercase tracking-wider block">
                                {card.label}
                              </span>
                              <div className="flex justify-between items-baseline">
                                <span className="font-display text-lg text-[#FAFAFA]">{card.val.toFixed(1)}h</span>
                                <span className="text-xs font-mono text-[#71717A]">Target {card.goal}h</span>
                              </div>
                            </div>
                            <div className="space-y-1">
                              <div className="w-full h-1.5 bg-[#08080A] border border-[#24242C] rounded-[1px] overflow-hidden">
                                <div className="h-full bg-[#DC2626]" style={{ width: `${card.pct}%` }} />
                              </div>
                              <span className="text-[10px] font-mono text-[#A1A1AA] block text-right">
                                {card.pct}% Complete
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="grid grid-cols-3 gap-3 pt-1 font-mono tabular-nums">
                        <div className="bg-[#0B0B0E] p-3 border border-[#24242C] rounded-[2px] text-center">
                          <span className="text-[10px] text-[#71717A] uppercase block">Lifetime</span>
                          <span className="text-xs font-bold text-[#FAFAFA] mt-1 block">{lifetimeHours.toFixed(1)}h</span>
                        </div>
                        <div className="bg-[#0B0B0E] p-3 border border-[#24242C] rounded-[2px] text-center">
                          <span className="text-[10px] text-[#71717A] uppercase block">Sessions</span>
                          <span className="text-xs font-bold text-[#FAFAFA] mt-1 block">{focusSessionsCount}</span>
                        </div>
                        <div className="bg-[#0B0B0E] p-3 border border-[#24242C] rounded-[2px] text-center">
                          <span className="text-[10px] text-[#71717A] uppercase block">Deep (50m+)</span>
                          <span className="text-xs font-bold text-[#FAFAFA] mt-1 block">{deepWorkSessionsCount}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* === CREATOR ECONOMY === */}
              {mission.id === 'creator' && (() => {
                const day = new Date().getDay();
                const getDailyGoalForDay = () => {
                  switch (day) {
                    case 1:
                      return { text: 'Monday: Script Drafting', desc: 'Research a core concept and structure your next script.' };
                    case 2:
                      return { text: 'Tuesday: Production & Editing', desc: 'Capture voiceover tracks and complete a focused 2-hour edit.' };
                    case 3:
                      return { text: 'Wednesday: Client Contest Draft', desc: 'Scope an open Freelancer.com brief and assemble initial concepts.' };
                    case 4:
                      return { text: 'Thursday: Packaging & Publish', desc: 'Finalize thumbnail, metadata, and schedule release.' };
                    case 5:
                      return { text: 'Friday: Final Contest Delivery', desc: 'Refine assets and submit final entry cleanly.' };
                    case 6:
                      return { text: 'Saturday: Telemetry Audit', desc: 'Evaluate retention metrics and outline five new concepts.' };
                    case 0:
                      return { text: 'Sunday: Weekly Review', desc: 'Total output hours and lock priorities for the upcoming cycle.' };
                    default:
                      return { text: 'Creator Execution Cycle', desc: 'Ship digital assets and build repeatable skill leverage.' };
                  }
                };
                const activeGoal = getDailyGoalForDay();

                const stats = mission.stats || {};
                const videosCreated = stats.videosCreated || stats.videosPublished || 0;
                const contestsSubmitted = stats.contestsSubmitted || 0;
                const incomeEarned = stats.incomeEarned || 0;
                const deepWorkHours = stats.deepWorkHours || 0;
                const skillsList = stats.skillsLearned || [];

                const weeklyContestObj = mission.weeklyObjectives?.find((o: any) => o.id === 'creator_w_contest');
                const weeklyContestCount = weeklyContestObj?.current || 0;

                return (
                  <div className="space-y-6">
                    <div className="p-4 bg-[#0B0B0E] border border-[#24242C] rounded-[2px] flex items-start gap-3.5">
                      <div className="p-2.5 bg-[#08080A] rounded-[2px] border border-[#24242C] text-[#DC2626] shrink-0">
                        <Briefcase className="w-4.5 h-4.5" />
                      </div>
                      <div className="space-y-1 min-w-0">
                        <span className="text-[10px] font-mono text-[#DC2626] uppercase tracking-wider font-semibold block">
                          Daily Directive
                        </span>
                        <h4 className="text-sm font-semibold text-[#FAFAFA]">{activeGoal.text}</h4>
                        <p className="text-xs text-[#A1A1AA] leading-relaxed">{activeGoal.desc}</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 tabular-nums">
                      <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-4 space-y-3">
                        <div className="flex justify-between items-center text-[10px] font-mono text-[#71717A] uppercase">
                          <span>Contests</span>
                          <span className="text-[#FAFAFA]">
                            {weeklyContestCount >= 2 ? 'Target Met' : `${Math.max(0, 2 - weeklyContestCount)} Left`}
                          </span>
                        </div>
                        <div className="flex justify-between items-baseline">
                          <span className="font-display text-xl text-[#FAFAFA]">{weeklyContestCount} / 2</span>
                          <span className="text-[10px] font-mono text-[#71717A] uppercase">Weekly</span>
                        </div>
                        <div className="w-full h-1.5 bg-[#08080A] border border-[#24242C] rounded-[1px] overflow-hidden">
                          <div
                            className="h-full bg-[#DC2626]"
                            style={{ width: `${Math.min(100, (weeklyContestCount / 2) * 100)}%` }}
                          />
                        </div>
                      </div>

                      <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-4 grid grid-cols-2 gap-2 text-center">
                        <div className="bg-[#08080A] p-2.5 border border-[#24242C] rounded-[2px]">
                          <span className="text-[10px] font-mono text-[#71717A] uppercase block">Videos</span>
                          <span className="text-base font-bold text-[#FAFAFA] font-mono">{videosCreated}</span>
                        </div>
                        <div className="bg-[#08080A] p-2.5 border border-[#24242C] rounded-[2px]">
                          <span className="text-[10px] font-mono text-[#71717A] uppercase block">Entries</span>
                          <span className="text-base font-bold text-[#FAFAFA] font-mono">{contestsSubmitted}</span>
                        </div>
                      </div>

                      <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-4 grid grid-cols-2 gap-2 text-center">
                        <div className="bg-[#08080A] p-2.5 border border-[#24242C] rounded-[2px]">
                          <span className="text-[10px] font-mono text-[#71717A] uppercase block">Earned</span>
                          <span className="text-base font-bold text-[#FAFAFA] font-mono">${incomeEarned}</span>
                        </div>
                        <div className="bg-[#08080A] p-2.5 border border-[#24242C] rounded-[2px]">
                          <span className="text-[10px] font-mono text-[#71717A] uppercase block">Deep Hrs</span>
                          <span className="text-base font-bold text-[#DC2626] font-mono">{deepWorkHours.toFixed(1)}h</span>
                        </div>
                      </div>
                    </div>

                    <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-4 space-y-4">
                      <span className="text-[11px] font-mono text-[#71717A] uppercase tracking-wider block">
                        Production & Client Console
                      </span>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <form onSubmit={submitYtTask} className="space-y-3 p-4 bg-[#08080A] border border-[#24242C] rounded-[2px]">
                          <div className="flex items-center gap-2 text-xs font-semibold text-[#FAFAFA]">
                            <Youtube className="w-4 h-4 text-[#DC2626]" />
                            <span>YouTube Pipeline</span>
                          </div>
                          <select
                            value={ytTask}
                            onChange={(e: any) => setYtTask(e.target.value)}
                            className="w-full min-h-[40px] bg-[#121216] border border-[#24242C] rounded-[2px] px-3 py-2 text-xs text-[#FAFAFA] focus:border-[#DC2626] outline-none"
                          >
                            <option value="script">Draft Script (+25 XP)</option>
                            <option value="record">Record Tracks (+40 XP)</option>
                            <option value="edit">Editing Sprint (+40 XP)</option>
                            <option value="thumbnail">Thumbnail Packaging (+25 XP)</option>
                            <option value="upload">SEO & Publish (+25 XP)</option>
                            <option value="analyze">Audit Analytics (+15 XP)</option>
                          </select>
                          <button
                            type="submit"
                            className="w-full min-h-[40px] py-2 bg-[#19191F] hover:bg-[#24242C] border border-[#383844] text-[#FAFAFA] text-xs font-mono uppercase tracking-wider rounded-[2px] cursor-pointer"
                          >
                            Log Pipeline Task
                          </button>
                        </form>

                        <div className="space-y-3 p-4 bg-[#08080A] border border-[#24242C] rounded-[2px]">
                          <div className="flex items-center gap-2 text-xs font-semibold text-[#FAFAFA]">
                            <Briefcase className="w-4 h-4 text-[#DC2626]" />
                            <span>Client Contests</span>
                          </div>
                          <input
                            type="text"
                            placeholder="Project or contest title"
                            value={contestProjectName}
                            onChange={(e) => setContestProjectName(e.target.value)}
                            className="w-full min-h-[40px] bg-[#121216] border border-[#24242C] rounded-[2px] px-3 py-2 text-xs text-[#FAFAFA] focus:border-[#DC2626] outline-none placeholder:text-[#71717A]"
                          />
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={submitContestSubmission}
                              className="min-h-[40px] py-2 px-2 bg-[#19191F] hover:bg-[#24242C] border border-[#383844] text-[#FAFAFA] text-[11px] font-mono uppercase rounded-[2px] cursor-pointer"
                            >
                              Submit (+45 XP)
                            </button>
                            <button
                              type="button"
                              onClick={submitContestWin}
                              className="min-h-[40px] py-2 px-2 bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] text-[11px] font-mono font-semibold uppercase rounded-[2px] cursor-pointer"
                            >
                              Won (+300 XP)
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Skill Bank */}
                      <form onSubmit={submitSkillGrowth} className="p-4 bg-[#08080A] border border-[#24242C] rounded-[2px] space-y-3">
                        <div className="flex items-center gap-2 text-xs font-semibold text-[#FAFAFA]">
                          <Laptop className="w-4 h-4 text-[#DC2626]" />
                          <span>Professional Skill Acquisition</span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                          <input
                            type="text"
                            placeholder="Skill practiced (e.g., Motion Graphics, Systems Design)"
                            value={newSkillName}
                            onChange={(e) => setNewSkillName(e.target.value)}
                            className="md:col-span-2 min-h-[40px] bg-[#121216] border border-[#24242C] rounded-[2px] px-3 py-2 text-xs text-[#FAFAFA] focus:border-[#DC2626] outline-none placeholder:text-[#71717A]"
                          />
                          <select
                            value={newSkillCategory}
                            onChange={(e) => setNewSkillCategory(e.target.value)}
                            className="min-h-[40px] bg-[#121216] border border-[#24242C] rounded-[2px] px-3 py-2 text-xs text-[#FAFAFA] focus:border-[#DC2626] outline-none"
                          >
                            <option value="AI Tool">AI Tool</option>
                            <option value="Video Editing">Video Editing</option>
                            <option value="Thumbnail Design">Thumbnail Design</option>
                            <option value="Storytelling">Storytelling</option>
                            <option value="Communication">Communication</option>
                          </select>
                        </div>

                        <button
                          type="submit"
                          className="w-full min-h-[40px] py-2 bg-[#19191F] hover:bg-[#24242C] border border-[#383844] text-[#FAFAFA] text-xs font-mono uppercase tracking-wider rounded-[2px] cursor-pointer"
                        >
                          Log Skill Session (+40 XP)
                        </button>

                        {skillsList.length > 0 && (
                          <div className="pt-2 border-t border-[#24242C]">
                            <span className="text-[10px] font-mono text-[#71717A] uppercase block mb-2">
                              Acquired Skills ({skillsList.length})
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {skillsList.map((skill: string, index: number) => (
                                <span
                                  key={index}
                                  className="px-2 py-1 bg-[#121216] border border-[#24242C] rounded-[2px] text-[11px] font-mono text-[#A1A1AA]"
                                >
                                  {skill}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </form>
                    </div>

                    {/* Ideas Bank */}
                    <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-4 space-y-3">
                      <span className="text-[11px] font-mono text-[#71717A] uppercase tracking-wider block">
                        Concept Ledger ({stats.ideas?.length || 0})
                      </span>

                      <div className="grid grid-cols-3 gap-2">
                        <input
                          type="text"
                          placeholder="New video or project concept"
                          value={newIdeaTitle}
                          onChange={(e) => setNewIdeaTitle(e.target.value)}
                          className="col-span-2 min-h-[40px] bg-[#08080A] border border-[#24242C] rounded-[2px] px-3 py-2 text-xs text-[#FAFAFA] focus:border-[#DC2626] outline-none placeholder:text-[#71717A]"
                        />
                        <button
                          type="button"
                          onClick={addVideoIdea}
                          className="min-h-[40px] bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] rounded-[2px] text-xs font-semibold cursor-pointer uppercase font-mono tracking-wider"
                        >
                          Add Concept
                        </button>
                      </div>

                      <div className="space-y-2 max-h-[160px] overflow-y-auto pt-1">
                        {(stats.ideas || []).map((idea: any, idx: number) => (
                          <div
                            key={idx}
                            className="p-2.5 bg-[#08080A] border border-[#24242C] rounded-[2px] flex justify-between items-center text-xs"
                          >
                            <div className="min-w-0 pr-2">
                              <span className="font-semibold text-[#FAFAFA] block truncate">{idea.title}</span>
                              <span className="text-[10px] text-[#71717A] uppercase font-mono">
                                {idea.category} · {idea.date}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => removeVideoIdea(idx)}
                              aria-label="Delete concept"
                              className="p-1.5 text-[#71717A] hover:text-[#EF4444] cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* === FAITH === */}
              {mission.id === 'faith' && (
                <div className="space-y-5">
                  <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-4 space-y-3">
                    <span className="text-[11px] font-mono text-[#71717A] uppercase tracking-wider block">
                      Daily Prayers
                    </span>
                    <div className="grid grid-cols-5 gap-2 text-center font-mono">
                      {(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const).map((p) => {
                        const checked = localSalah[p];
                        const PrayerIcon = getPrayerIcon(p);
                        return (
                          <button
                            type="button"
                            key={p}
                            onClick={() => {
                              playSound('click', soundEnabled);
                              setLocalSalah(prev => ({ ...prev, [p]: !prev[p] }));
                            }}
                            className={`min-h-[56px] p-2 border rounded-[2px] flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                              checked
                                ? 'bg-[#DC2626] border-[#DC2626] text-[#FAFAFA] font-semibold'
                                : 'bg-[#08080A] border-[#24242C] text-[#71717A] hover:text-[#FAFAFA]'
                            }`}
                          >
                            <PrayerIcon className="w-4 h-4" />
                            <span className="uppercase text-[10px] tracking-wider">{p}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-4 space-y-3 flex flex-col justify-between">
                      <span className="text-[11px] font-mono text-[#71717A] uppercase tracking-wider block">
                        Quran Recitation
                      </span>
                      <div className="flex justify-between items-center tabular-nums">
                        <span className="text-xs text-[#A1A1AA]">Pages Today</span>
                        <span className="font-mono font-bold text-[#FAFAFA] text-sm">{localQuranPages} Pages</span>
                      </div>
                      <input
                        type="range"
                        min="1"
                        max="20"
                        value={localQuranPages}
                        onChange={(e) => setLocalQuranPages(parseInt(e.target.value, 10))}
                        className="w-full accent-[#DC2626] cursor-pointer"
                      />
                    </div>

                    <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-4 flex flex-col justify-between space-y-3">
                      <span className="text-[11px] font-mono text-[#71717A] uppercase tracking-wider block">
                        Devotion Reflection
                      </span>
                      <textarea
                        value={newJournalEntry}
                        onChange={(e) => setNewJournalEntry(e.target.value)}
                        placeholder="Short reflection note..."
                        className="flex-1 min-h-[52px] bg-[#08080A] border border-[#24242C] rounded-[2px] p-2.5 text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:border-[#DC2626] outline-none resize-none"
                      />
                      <button
                        type="button"
                        onClick={submitFaithLog}
                        className="w-full min-h-[40px] py-2 bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] rounded-[2px] text-xs font-mono font-semibold uppercase tracking-wider cursor-pointer"
                      >
                        Log Devotions
                      </button>
                    </div>
                  </div>

                  <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-5 space-y-4 text-center">
                    <span className="text-[11px] font-mono text-[#71717A] uppercase tracking-wider block">
                      Dhikr Counter
                    </span>

                    <div className="flex justify-center gap-1.5 text-[10px] font-mono flex-wrap">
                      {(['SubhanAllah', 'Alhamdulillah', 'Allahu Akbar', 'Astaghfirullah'] as const).map((w) => (
                        <button
                          type="button"
                          key={w}
                          onClick={() => setDhikrText(w)}
                          className={`px-2.5 py-1.5 border rounded-[2px] transition-colors cursor-pointer ${
                            dhikrText === w
                              ? 'bg-[#DC2626] border-[#DC2626] text-[#FAFAFA]'
                              : 'bg-[#08080A] border-[#24242C] text-[#A1A1AA] hover:text-[#FAFAFA]'
                          }`}
                        >
                          {w}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={handleDhikrTap}
                      className="w-24 h-24 rounded-[2px] bg-[#08080A] border border-[#DC2626] hover:bg-[#19191F] flex flex-col items-center justify-center mx-auto cursor-pointer tabular-nums"
                    >
                      <span className="text-[9px] font-mono text-[#71717A] uppercase">Tap</span>
                      <span className="font-display text-xl text-[#FAFAFA]">{mission.stats.dhikrCount || 0}</span>
                      <span className="text-[9px] font-mono text-[#DC2626] truncate max-w-[84px]">{dhikrText}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* === FITNESS === */}
              {mission.id === 'fitness' && (
                <div className="space-y-5">
                  <form onSubmit={submitFitnessWorkout} className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-4 space-y-4">
                    <span className="text-[11px] font-mono text-[#71717A] uppercase tracking-wider block">
                      Training Volume Logger
                    </span>

                    <div className="grid grid-cols-2 gap-3 text-xs font-mono">
                      {[
                        { label: 'Pushups', val: localPushups, set: setLocalPushups },
                        { label: 'Pullups', val: localPullups, set: setLocalPullups },
                        { label: 'Squats', val: localSquats, set: setLocalSquats },
                        { label: 'Protein (g)', val: proteinGrams, set: setProteinGrams }
                      ].map((f) => (
                        <div key={f.label} className="space-y-1">
                          <label className="text-[#71717A] text-[10px] uppercase block">{f.label}</label>
                          <input
                            type="number"
                            min="0"
                            value={f.val}
                            onChange={(e) => f.set(Math.max(0, parseInt(e.target.value, 10) || 0))}
                            className="w-full min-h-[40px] bg-[#08080A] border border-[#24242C] rounded-[2px] px-3 py-2 text-[#FAFAFA] outline-none focus:border-[#DC2626] tabular-nums"
                          />
                        </div>
                      ))}
                      <div className="col-span-2 space-y-1">
                        <label className="text-[#71717A] text-[10px] uppercase block">Run Distance (km)</label>
                        <input
                          type="number"
                          step="0.1"
                          min="0"
                          value={localRunKm}
                          onChange={(e) => setLocalRunKm(Math.max(0, parseFloat(e.target.value) || 0))}
                          className="w-full min-h-[40px] bg-[#08080A] border border-[#24242C] rounded-[2px] px-3 py-2 text-[#FAFAFA] outline-none focus:border-[#DC2626] tabular-nums"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="w-full min-h-[44px] py-2.5 bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] text-xs font-mono font-semibold uppercase tracking-wider rounded-[2px] cursor-pointer"
                    >
                      Record Workout
                    </button>
                  </form>

                  <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-4 flex justify-between items-center gap-4">
                    <div className="space-y-0.5 tabular-nums">
                      <span className="text-[10px] font-mono text-[#71717A] uppercase tracking-wider block">
                        Daily Hydration
                      </span>
                      <span className="font-display text-lg text-[#FAFAFA] block">
                        {(mission.stats.waterLitres || 0).toFixed(2)} L / 3.00 L
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={logHydration}
                      className="min-h-[44px] px-4 py-2 bg-[#08080A] hover:bg-[#19191F] border border-[#24242C] hover:border-[#DC2626] text-[#FAFAFA] font-mono font-semibold text-xs uppercase rounded-[2px] cursor-pointer flex items-center gap-2 transition-colors"
                    >
                      <Droplet className="w-4 h-4 text-[#DC2626]" />
                      <span>+250 ml</span>
                    </button>
                  </div>
                </div>
              )}

              {/* === CUSTOM PROTOCOL === */}
              {!['hsc', 'creator', 'faith', 'fitness'].includes(mission.id) && (
                <div className="space-y-5">
                  <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-5 space-y-3">
                    <div className="flex justify-between items-start gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono uppercase tracking-wider">
                          <span className="text-[#DC2626] font-semibold">
                            {mission.goalCategory || 'Custom Protocol'}
                          </span>
                          {mission.priority && (
                            <>
                              <span className="text-[#383844]">·</span>
                              <span className="text-[#A1A1AA]">Priority #{mission.priority}</span>
                            </>
                          )}
                        </div>
                        <h2 className="font-display text-base text-[#FAFAFA]">{mission.name}</h2>
                      </div>
                      <span className="text-[11px] font-mono px-2.5 py-1 bg-[#08080A] border border-[#24242C] text-[#FAFAFA] rounded-[2px] shrink-0">
                        LVL {mission.level}
                      </span>
                    </div>

                    <p className="text-xs text-[#A1A1AA] leading-relaxed">{mission.description}</p>

                    {mission.originalGoal && (
                      <div className="p-3 bg-[#08080A] border border-[#24242C] rounded-[2px] text-xs font-mono text-[#A1A1AA]">
                        <span className="text-[#DC2626] font-semibold uppercase mr-2">Directive:</span>
                        <span className="text-[#FAFAFA]">"{mission.originalGoal}"</span>
                      </div>
                    )}
                  </div>

                  <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-5 space-y-3">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-[#FAFAFA] font-semibold block">
                      Log Execution Block
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {[30, 45, 60, 90].map((mins) => (
                        <button
                          key={mins}
                          type="button"
                          onClick={() => {
                            playSound('missionComplete', soundEnabled);
                            const updated = { ...mission };
                            const hours = mins / 60;
                            updated.stats = updated.stats || {};
                            updated.stats.completedSessions = (updated.stats.completedSessions || 0) + 1;
                            updated.stats.hoursInvested = Number(((updated.stats.hoursInvested || 0) + hours).toFixed(2));
                            updated.xp = updated.xp + (mins >= 60 ? 30 : 15);
                            if (updated.xp >= updated.xpNeeded) {
                              updated.level += 1;
                              updated.xp = updated.xp - updated.xpNeeded;
                              updated.xpNeeded = Math.round(updated.xpNeeded * 1.25);
                            }
                            onUpdateMission(updated);
                          }}
                          className="min-h-[44px] px-3 py-2 rounded-[2px] bg-[#08080A] hover:bg-[#19191F] border border-[#24242C] hover:border-[#DC2626] text-xs font-mono text-[#FAFAFA] transition-colors cursor-pointer flex flex-col items-center justify-center tabular-nums"
                        >
                          <span className="font-semibold">+{mins}m</span>
                          <span className="text-[10px] text-[#71717A]">+{mins >= 60 ? 30 : 15} XP</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3 font-mono tabular-nums">
                    <div className="p-3.5 bg-[#0B0B0E] border border-[#24242C] rounded-[2px] text-center">
                      <span className="text-[10px] text-[#71717A] uppercase block">Sessions</span>
                      <span className="text-base font-bold text-[#FAFAFA]">{mission.stats?.completedSessions || 0}</span>
                    </div>
                    <div className="p-3.5 bg-[#0B0B0E] border border-[#24242C] rounded-[2px] text-center">
                      <span className="text-[10px] text-[#71717A] uppercase block">Hours</span>
                      <span className="text-base font-bold text-[#FAFAFA]">
                        {(mission.stats?.hoursInvested || 0).toFixed(1)}h
                      </span>
                    </div>
                    <div className="p-3.5 bg-[#0B0B0E] border border-[#24242C] rounded-[2px] text-center">
                      <span className="text-[10px] text-[#71717A] uppercase block">Progress</span>
                      <span className="text-base font-bold text-[#DC2626]">{xpPercent}%</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'boss' && (
            <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-5 space-y-4">
              <div className="space-y-1 text-center">
                <span className="text-[10px] font-mono text-[#DC2626] tracking-[0.14em] font-semibold uppercase block">
                  Weekly Milestone Challenge
                </span>
                <h3 className="font-display text-base text-[#FAFAFA]">{mission.bossBattle.name}</h3>
              </div>

              <div className="space-y-2 tabular-nums">
                <div className="flex justify-between items-center text-xs font-mono">
                  <span className="text-[#DC2626] font-semibold">
                    Remaining HP: {mission.bossBattle.hp} / {mission.bossBattle.maxHp}
                  </span>
                  <span className="text-[#71717A] uppercase">
                    {mission.bossBattle.completed ? 'Resolved' : 'Pending'}
                  </span>
                </div>
                <div className="w-full h-2 bg-[#08080A] border border-[#24242C] rounded-[1px] overflow-hidden">
                  <div
                    className="h-full bg-[#DC2626] transition-all duration-300"
                    style={{
                      width: `${Math.min(100, (mission.bossBattle.hp / Math.max(1, mission.bossBattle.maxHp)) * 100)}%`
                    }}
                  />
                </div>
              </div>

              <div className="bg-[#08080A] border border-[#24242C] p-4 rounded-[2px] space-y-2">
                <span className="text-[10px] font-mono text-[#71717A] uppercase tracking-wider block mb-1">
                  Validation Requirements
                </span>
                {mission.bossBattle.tasks.map((task) => (
                  <div
                    key={task.id}
                    className="flex justify-between items-center text-xs font-mono border-b border-[#24242C] py-2 last:border-0 tabular-nums"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <CheckCircle2
                        className={`w-4 h-4 shrink-0 ${task.completed ? 'text-[#DC2626]' : 'text-[#383844]'}`}
                      />
                      <span className={task.completed ? 'text-[#71717A] line-through truncate' : 'text-[#FAFAFA] truncate font-sans'}>
                        {task.text}
                      </span>
                    </div>
                    <span className="font-semibold text-[#A1A1AA] shrink-0 ml-2">
                      {task.current} / {task.target} {task.unit}
                    </span>
                  </div>
                ))}
              </div>

              {mission.bossBattle.hp === 0 && !mission.bossBattle.completed && (
                <button
                  type="button"
                  onClick={claimBossRewards}
                  className="w-full min-h-[44px] py-2.5 bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] font-mono font-semibold text-xs uppercase rounded-[2px] cursor-pointer tracking-wider"
                >
                  Resolve Challenge & Claim Yield
                </button>
              )}

              {mission.bossBattle.completed ? (
                <div className="p-3 border border-[#DC2626] bg-[#121216] text-[#FAFAFA] rounded-[2px] text-xs font-mono flex items-center justify-center gap-2">
                  <Award className="w-4 h-4 text-[#DC2626]" />
                  <span>Challenge Resolved · Title: {mission.bossBattle.rewardTitle}</span>
                </div>
              ) : (
                <div className="text-[11px] font-mono text-[#71717A] text-center">
                  Completion bounty: +{mission.bossBattle.rewardCoins} coins · Title "{mission.bossBattle.rewardTitle}"
                </div>
              )}
            </div>
          )}

          {activeTab === 'objectives' && (
            <div className="space-y-4">
              {[
                { label: 'Weekly Objectives', items: mission.weeklyObjectives },
                { label: 'Monthly Strategic Objectives', items: mission.monthlyObjectives }
              ].map((section) => (
                <div key={section.label} className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-4 space-y-2.5">
                  <span className="text-[11px] font-mono text-[#71717A] uppercase tracking-wider block">
                    {section.label}
                  </span>
                  <div className="divide-y divide-[#24242C] border border-[#24242C] bg-[#08080A] rounded-[2px]">
                    {section.items.map((obj) => (
                      <div
                        key={obj.id}
                        className="p-3 flex justify-between items-center text-xs font-mono tabular-nums"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <CheckCircle2
                            className={`w-4 h-4 shrink-0 ${obj.completed ? 'text-[#DC2626]' : 'text-[#383844]'}`}
                          />
                          <span className={obj.completed ? 'text-[#71717A] line-through truncate' : 'text-[#FAFAFA] truncate font-sans'}>
                            {obj.text}
                          </span>
                        </div>
                        <span className="font-semibold text-[#A1A1AA] shrink-0 ml-2">
                          {obj.current} / {obj.target} {obj.unit}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
