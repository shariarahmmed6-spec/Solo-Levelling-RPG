import React, { useState } from 'react';
import { FitnessLog, LearningLog, BusinessLog, FaithLog, Character } from '../types';
import { playSound } from '../utils/sound';
import {
  BookOpen,
  TrendingUp,
  Compass,
  Dumbbell,
  Upload,
  X
} from 'lucide-react';

interface TrackersProps {
  onLogFitness: (log: Omit<FitnessLog, 'date'>) => void;
  onLogLearning: (log: Omit<LearningLog, 'id' | 'date'>) => void;
  onLogBusiness: (log: Omit<BusinessLog, 'id' | 'date'>) => void;
  onLogFaith: (log: Omit<FaithLog, 'date'>) => void;
  fitnessLogs: FitnessLog[];
  learningLogs: LearningLog[];
  businessLogs: BusinessLog[];
  faithLogs: FaithLog[];
  character: Character;
  soundEnabled: boolean;
}

const ISLAMIC_REMINDERS = [
  'Take benefit of five before five: your youth before your old age, your health before your sickness, your wealth before your poverty, your free time before your preoccupation, and your life before your death.',
  'Indeed, with hardship comes ease. (Quran 94:6)',
  'The most beloved deeds to Allah are those that are most consistent, even if they are small.',
  'He who treads a path in search of knowledge, Allah will direct him to a path of Paradise.',
  'Verily, in the remembrance of Allah do hearts find rest. (Quran 13:28)'
];

export default function Trackers({
  onLogFitness,
  onLogLearning,
  onLogBusiness,
  onLogFaith,
  fitnessLogs,
  learningLogs,
  businessLogs,
  soundEnabled
}: TrackersProps) {
  const [activeTab, setActiveTab] = useState<'fitness' | 'learning' | 'business' | 'faith'>('fitness');

  // Fitness State
  const [pushups, setPushups] = useState(0);
  const [pullups, setPullups] = useState(0);
  const [squats, setSquats] = useState(0);
  const [runKm, setRunKm] = useState(0);
  const [runMins, setRunMins] = useState(0);
  const [weight, setWeight] = useState(70);
  const [bodyFat] = useState(15);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);

  // Learning State
  const [learnType, setLearnType] = useState<'book' | 'course' | 'video' | 'other'>('book');
  const [learnTitle, setLearnTitle] = useState('');
  const [learnMins, setLearnMins] = useState(30);
  const [learnNotes, setLearnNotes] = useState('');

  // Business State
  const [bizHours, setBizHours] = useState(1);
  const [bizIncome, setBizIncome] = useState(0);
  const [bizProject, setBizProject] = useState('');
  const [bizTasks, setBizTasks] = useState(0);

  // Faith State
  const [prayers, setPrayers] = useState({
    fajr: false,
    dhuhr: false,
    asr: false,
    maghrib: false,
    isha: false
  });
  const [quranPages, setQuranPages] = useState(0);
  const [dhikrCount, setDhikrCount] = useState(0);
  const [activeDhikrWord, setActiveDhikrWord] = useState('SubhanAllah');

  const handleDhikrTap = () => {
    setDhikrCount(prev => prev + 1);
    playSound('click', soundEnabled);
  };

  const handleFitnessSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onLogFitness({
      pushups,
      pullups,
      squats,
      runKm,
      runMinutes: runMins,
      calories: Math.round(runKm * 60 + (pushups + pullups + squats) * 0.4),
      weight,
      bodyFat,
      notes: 'Logged via Fitness Ledger.',
      photoUrl: photoUrl || undefined
    });
    setPushups(0);
    setPullups(0);
    setSquats(0);
    setRunKm(0);
    setRunMins(0);
    playSound('achievement', soundEnabled);
  };

  const handleLearningSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!learnTitle.trim()) return;
    onLogLearning({
      type: learnType,
      title: learnTitle.trim(),
      durationMinutes: learnMins,
      progressPercent: 100,
      notes: learnNotes.trim()
    });
    setLearnTitle('');
    setLearnNotes('');
    playSound('achievement', soundEnabled);
  };

  const handleBusinessSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bizProject.trim()) return;
    onLogBusiness({
      deepWorkHours: bizHours,
      income: bizIncome,
      clientsCount: bizIncome > 0 ? 1 : 0,
      revenue: bizIncome,
      projectName: bizProject.trim(),
      completedTasksCount: bizTasks
    });
    setBizProject('');
    setBizIncome(0);
    setBizTasks(0);
    playSound('achievement', soundEnabled);
  };

  const handleFaithSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onLogFaith({
      prayers,
      quranPages,
      dhikrCount,
      lastDhikrPhrase: activeDhikrWord
    });
    setQuranPages(0);
    setDhikrCount(0);
    playSound('achievement', soundEnabled);
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setPhotoUrl(URL.createObjectURL(file));
      playSound('click', soundEnabled);
    }
  };

  const tabs = [
    { id: 'fitness', label: 'Physical Fitness', icon: Dumbbell },
    { id: 'learning', label: 'Study & Learning', icon: BookOpen },
    { id: 'business', label: 'Business & Output', icon: TrendingUp },
    { id: 'faith', label: 'Faith & Devotions', icon: Compass }
  ] as const;

  return (
    <div className="space-y-6">
      {/* Navigation Strip */}
      <div className="flex border-b border-[#24242C] font-mono text-xs overflow-x-auto gap-1 uppercase tracking-wider">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              type="button"
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id);
                playSound('click', soundEnabled);
              }}
              className={`min-h-[44px] flex items-center gap-2 px-4 py-3 cursor-pointer border-b-2 font-semibold shrink-0 transition-colors ${
                isActive
                  ? 'border-[#DC2626] text-[#FAFAFA]'
                  : 'border-transparent text-[#71717A] hover:text-[#A1A1AA]'
              }`}
            >
              <Icon className={`w-4 h-4 ${isActive ? 'text-[#DC2626]' : ''}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Form Area */}
        <div className="lg:col-span-2 bg-[#121216] border border-[#24242C] rounded-[2px] p-5 sm:p-6 h-fit">
          {activeTab === 'fitness' && (
            <form onSubmit={handleFitnessSubmit} className="space-y-5">
              <div className="flex items-center gap-2 border-b border-[#24242C] pb-3">
                <Dumbbell className="w-4 h-4 text-[#DC2626]" />
                <h3 className="font-semibold text-[#FAFAFA] font-mono text-xs uppercase tracking-[0.14em]">
                  Log Daily Fitness Metrics
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {[
                  { label: 'Pushups', val: pushups, set: setPushups, step: '1' },
                  { label: 'Pullups', val: pullups, set: setPullups, step: '1' },
                  { label: 'Squats', val: squats, set: setSquats, step: '1' },
                  { label: 'Run Distance (km)', val: runKm, set: setRunKm, step: '0.1', float: true },
                  { label: 'Run Duration (min)', val: runMins, set: setRunMins, step: '1' },
                  { label: 'Body Weight (kg)', val: weight, set: setWeight, step: '0.1', float: true }
                ].map((field) => (
                  <div key={field.label} className="space-y-1.5">
                    <label className="text-[10px] font-mono text-[#71717A] uppercase tracking-wider block">
                      {field.label}
                    </label>
                    <input
                      type="number"
                      step={field.step}
                      min="0"
                      value={field.val}
                      onChange={(e) => {
                        const parsed = field.float ? parseFloat(e.target.value) : parseInt(e.target.value, 10);
                        field.set(Math.max(0, Number.isNaN(parsed) ? 0 : parsed));
                      }}
                      className="w-full min-h-[44px] bg-[#08080A] border border-[#24242C] px-3 py-2 rounded-[2px] text-[#FAFAFA] focus:outline-none focus:border-[#DC2626] text-xs font-mono tabular-nums"
                    />
                  </div>
                ))}
              </div>

              <div className="space-y-2 pt-2">
                <label className="text-[10px] font-mono text-[#71717A] uppercase block tracking-wider">
                  Progress Snapshot (Local Only)
                </label>
                <div className="flex items-center gap-4">
                  <label className="flex flex-col items-center justify-center border border-dashed border-[#383844] hover:border-[#DC2626] p-3 rounded-[2px] cursor-pointer bg-[#0B0B0E] hover:bg-[#19191F] transition-colors shrink-0 w-28 h-20">
                    <Upload className="w-4 h-4 mb-1 text-[#DC2626]" />
                    <span className="text-[10px] font-mono font-semibold uppercase text-[#FAFAFA]">
                      Attach Image
                    </span>
                    <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                  </label>

                  {photoUrl ? (
                    <div className="relative w-28 h-20 rounded-[2px] overflow-hidden border border-[#24242C]">
                      <img
                        src={photoUrl}
                        alt="Fitness progress"
                        onError={() => setPhotoUrl(null)}
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setPhotoUrl(null)}
                        aria-label="Remove snapshot"
                        className="absolute top-1 right-1 p-1 bg-[#060608]/85 border border-[#24242C] rounded-[2px] text-[#FAFAFA] hover:text-[#EF4444] cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <span className="text-xs font-mono text-[#71717A]">
                      Optional local snapshot. Nothing uploaded externally.
                    </span>
                  )}
                </div>
              </div>

              <button
                type="submit"
                className="w-full min-h-[44px] py-2.5 bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] rounded-[2px] text-xs font-mono font-semibold uppercase tracking-wider cursor-pointer transition-colors"
              >
                Record Fitness Session
              </button>
            </form>
          )}

          {activeTab === 'learning' && (
            <form onSubmit={handleLearningSubmit} className="space-y-5">
              <div className="flex items-center gap-2 border-b border-[#24242C] pb-3">
                <BookOpen className="w-4 h-4 text-[#DC2626]" />
                <h3 className="font-semibold text-[#FAFAFA] font-mono text-xs uppercase tracking-[0.14em]">
                  Log Study & Learning Block
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-mono text-[#71717A] uppercase tracking-wider block">
                    Medium
                  </label>
                  <select
                    value={learnType}
                    onChange={(e) => setLearnType(e.target.value as any)}
                    className="w-full min-h-[44px] bg-[#08080A] border border-[#24242C] px-3 py-2 rounded-[2px] text-[#FAFAFA] text-xs focus:outline-none focus:border-[#DC2626]"
                  >
                    <option value="book">Book Reading</option>
                    <option value="course">Coursework</option>
                    <option value="video">Technical Lecture</option>
                    <option value="other">General Study</option>
                  </select>
                </div>
                <div className="sm:col-span-2 space-y-1.5">
                  <label className="text-[10px] font-mono text-[#71717A] uppercase tracking-wider block">
                    Subject / Material
                  </label>
                  <input
                    type="text"
                    required
                    value={learnTitle}
                    onChange={(e) => setLearnTitle(e.target.value)}
                    placeholder="Linear Algebra — Eigenvalues & Spectral Decomposition"
                    className="w-full min-h-[44px] bg-[#08080A] border border-[#24242C] px-3 py-2 rounded-[2px] text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none focus:border-[#DC2626] text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-mono text-[#71717A] uppercase tracking-wider block">
                    Duration (Minutes)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={learnMins}
                    onChange={(e) => setLearnMins(Math.max(1, parseInt(e.target.value, 10) || 0))}
                    className="w-full min-h-[44px] bg-[#08080A] border border-[#24242C] px-3 py-2 rounded-[2px] text-[#FAFAFA] focus:outline-none focus:border-[#DC2626] text-xs font-mono tabular-nums"
                  />
                </div>
                <div className="sm:col-span-2 space-y-1.5">
                  <label className="text-[10px] font-mono text-[#71717A] uppercase tracking-wider block">
                    Synthesis Notes
                  </label>
                  <input
                    type="text"
                    value={learnNotes}
                    onChange={(e) => setLearnNotes(e.target.value)}
                    placeholder="Completed 15 proof exercises without reference."
                    className="w-full min-h-[44px] bg-[#08080A] border border-[#24242C] px-3 py-2 rounded-[2px] text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none focus:border-[#DC2626] text-xs"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full min-h-[44px] py-2.5 bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] rounded-[2px] text-xs font-mono font-semibold uppercase tracking-wider cursor-pointer transition-colors"
              >
                Record Study Session
              </button>
            </form>
          )}

          {activeTab === 'business' && (
            <form onSubmit={handleBusinessSubmit} className="space-y-5">
              <div className="flex items-center gap-2 border-b border-[#24242C] pb-3">
                <TrendingUp className="w-4 h-4 text-[#DC2626]" />
                <h3 className="font-semibold text-[#FAFAFA] font-mono text-xs uppercase tracking-[0.14em]">
                  Log Business & Production Output
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-mono text-[#71717A] uppercase tracking-wider block">
                    Project / Deliverable
                  </label>
                  <input
                    type="text"
                    required
                    value={bizProject}
                    onChange={(e) => setBizProject(e.target.value)}
                    placeholder="Client SaaS Architecture Delivery"
                    className="w-full min-h-[44px] bg-[#08080A] border border-[#24242C] px-3 py-2 rounded-[2px] text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none focus:border-[#DC2626] text-xs"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-mono text-[#71717A] uppercase tracking-wider block">
                      Deep Hours
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      value={bizHours}
                      onChange={(e) => setBizHours(Math.max(0, parseFloat(e.target.value) || 0))}
                      className="w-full min-h-[44px] bg-[#08080A] border border-[#24242C] px-3 py-2 rounded-[2px] text-[#FAFAFA] focus:outline-none focus:border-[#DC2626] text-xs font-mono tabular-nums"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-mono text-[#71717A] uppercase tracking-wider block">
                      Deliverables
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={bizTasks}
                      onChange={(e) => setBizTasks(Math.max(0, parseInt(e.target.value, 10) || 0))}
                      className="w-full min-h-[44px] bg-[#08080A] border border-[#24242C] px-3 py-2 rounded-[2px] text-[#FAFAFA] focus:outline-none focus:border-[#DC2626] text-xs font-mono tabular-nums"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-mono text-[#71717A] uppercase tracking-wider block">
                  Revenue Credit (Coins Equivalent)
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[10px] font-mono text-[#71717A] font-semibold">
                    COINS
                  </span>
                  <input
                    type="number"
                    min="0"
                    value={bizIncome}
                    onChange={(e) => setBizIncome(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    className="w-full min-h-[44px] bg-[#08080A] border border-[#24242C] pl-16 pr-4 py-2 rounded-[2px] text-[#FAFAFA] focus:outline-none focus:border-[#DC2626] text-xs font-mono tabular-nums"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full min-h-[44px] py-2.5 bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] rounded-[2px] text-xs font-mono font-semibold uppercase tracking-wider cursor-pointer transition-colors"
              >
                Record Production Log
              </button>
            </form>
          )}

          {activeTab === 'faith' && (
            <form onSubmit={handleFaithSubmit} className="space-y-5">
              <div className="flex items-center gap-2 border-b border-[#24242C] pb-3">
                <Compass className="w-4 h-4 text-[#DC2626]" />
                <h3 className="font-semibold text-[#FAFAFA] font-mono text-xs uppercase tracking-[0.14em]">
                  Faith & Devotions Ledger
                </h3>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-mono text-[#71717A] uppercase tracking-wider block">
                  Obligatory Prayers
                </label>
                <div className="grid grid-cols-5 gap-1.5">
                  {(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const).map((prKey) => {
                    const checked = prayers[prKey];
                    return (
                      <button
                        key={prKey}
                        type="button"
                        onClick={() => {
                          setPrayers(prev => ({ ...prev, [prKey]: !prev[prKey] }));
                          playSound('click', soundEnabled);
                        }}
                        className={`min-h-[44px] py-2.5 px-2 border rounded-[2px] font-mono text-xs text-center uppercase cursor-pointer transition-colors ${
                          checked
                            ? 'bg-[#DC2626] border-[#DC2626] text-[#FAFAFA] font-semibold'
                            : 'bg-[#08080A] border-[#24242C] text-[#71717A] hover:text-[#FAFAFA]'
                        }`}
                      >
                        {prKey}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-mono text-[#71717A] uppercase tracking-wider block">
                    Quran Pages Read
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={quranPages}
                    onChange={(e) => setQuranPages(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    className="w-full min-h-[44px] bg-[#08080A] border border-[#24242C] px-3 py-2 rounded-[2px] text-[#FAFAFA] focus:outline-none focus:border-[#DC2626] text-xs font-mono tabular-nums"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-mono text-[#71717A] uppercase tracking-wider block">
                    Dhikr Phrase
                  </label>
                  <select
                    value={activeDhikrWord}
                    onChange={(e) => setActiveDhikrWord(e.target.value)}
                    className="w-full min-h-[44px] bg-[#08080A] border border-[#24242C] px-3 py-2 rounded-[2px] text-[#FAFAFA] text-xs focus:outline-none focus:border-[#DC2626]"
                  >
                    <option value="SubhanAllah">SubhanAllah</option>
                    <option value="Alhamdulillah">Alhamdulillah</option>
                    <option value="Allahu Akbar">Allahu Akbar</option>
                    <option value="Astaghfirullah">Astaghfirullah</option>
                  </select>
                </div>
              </div>

              <div className="bg-[#0B0B0E] border border-[#24242C] p-5 rounded-[2px] flex flex-col items-center justify-center space-y-3">
                <span className="text-[10px] font-mono text-[#71717A] uppercase tracking-[0.16em]">
                  Tasbih Counter
                </span>

                <button
                  type="button"
                  onClick={handleDhikrTap}
                  className="w-24 h-24 rounded-[2px] bg-[#08080A] border border-[#DC2626] hover:bg-[#19191F] text-[#FAFAFA] font-display text-2xl flex items-center justify-center cursor-pointer active:scale-95 transition-transform tabular-nums"
                >
                  {dhikrCount}
                </button>

                <p className="text-xs text-[#DC2626] font-mono font-semibold uppercase tracking-wider">
                  {activeDhikrWord}
                </p>
                <span className="text-[11px] font-mono text-[#71717A]">
                  Tap pad to increment count.
                </span>
              </div>

              <button
                type="submit"
                className="w-full min-h-[44px] py-2.5 bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] rounded-[2px] text-xs font-mono font-semibold uppercase tracking-wider cursor-pointer transition-colors"
              >
                Record Devotion Entry
              </button>
            </form>
          )}
        </div>

        {/* History / Reference Column */}
        <div className="space-y-3">
          <h3 className="text-[11px] font-mono text-[#71717A] uppercase tracking-[0.14em]">
            Chronological History
          </h3>

          {activeTab === 'faith' ? (
            <div className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 space-y-3">
              <span className="text-[10px] font-mono text-[#DC2626] uppercase tracking-[0.14em] font-semibold block border-b border-[#24242C] pb-2">
                Daily Reflection
              </span>
              <p className="text-xs text-[#A1A1AA] leading-relaxed italic">
                "{ISLAMIC_REMINDERS[Math.floor(Date.now() / (1000 * 60 * 60 * 24)) % ISLAMIC_REMINDERS.length]}"
              </p>
            </div>
          ) : (
            <div className="bg-[#121216] border border-[#24242C] rounded-[2px] p-4 space-y-2.5 max-h-[420px] overflow-y-auto">
              {activeTab === 'fitness' && (
                <>
                  {fitnessLogs.length === 0 ? (
                    <span className="text-xs text-[#71717A] font-mono block py-2">
                      No fitness sessions recorded yet.
                    </span>
                  ) : (
                    fitnessLogs.map((log, idx) => (
                      <div key={idx} className="bg-[#0B0B0E] p-3 rounded-[2px] border border-[#24242C] text-xs font-mono tabular-nums">
                        <div className="flex justify-between text-[#71717A] border-b border-[#24242C] pb-1.5 mb-2">
                          <span>{log.date}</span>
                          <span className="text-[#DC2626] font-semibold">-{log.calories} kcal</span>
                        </div>
                        <ul className="space-y-1 text-[#FAFAFA] text-[11px]">
                          {log.pushups > 0 && <li>Pushups: {log.pushups} reps</li>}
                          {log.pullups > 0 && <li>Pullups: {log.pullups} reps</li>}
                          {log.squats > 0 && <li>Squats: {log.squats} reps</li>}
                          {log.runKm > 0 && <li>Run: {log.runKm} km ({log.runMinutes}m)</li>}
                        </ul>
                      </div>
                    ))
                  )}
                </>
              )}

              {activeTab === 'learning' && (
                <>
                  {learningLogs.length === 0 ? (
                    <span className="text-xs text-[#71717A] font-mono block py-2">
                      No study sessions recorded yet.
                    </span>
                  ) : (
                    learningLogs.map((log, idx) => (
                      <div key={idx} className="bg-[#0B0B0E] p-3 rounded-[2px] border border-[#24242C] text-xs">
                        <div className="flex justify-between text-[#71717A] border-b border-[#24242C] pb-1.5 mb-2 font-mono text-[10px] tabular-nums">
                          <span>{log.date}</span>
                          <span className="text-[#DC2626] uppercase font-semibold">{log.type}</span>
                        </div>
                        <h4 className="font-semibold text-[#FAFAFA] text-xs mb-1 truncate">{log.title}</h4>
                        {log.notes && <p className="text-[11px] text-[#A1A1AA] leading-relaxed">{log.notes}</p>}
                        <span className="text-[10px] font-mono text-[#71717A] mt-2 block uppercase tabular-nums">
                          Duration: {log.durationMinutes} min
                        </span>
                      </div>
                    ))
                  )}
                </>
              )}

              {activeTab === 'business' && (
                <>
                  {businessLogs.length === 0 ? (
                    <span className="text-xs text-[#71717A] font-mono block py-2">
                      No output logs recorded yet.
                    </span>
                  ) : (
                    businessLogs.map((log, idx) => (
                      <div key={idx} className="bg-[#0B0B0E] p-3 rounded-[2px] border border-[#24242C] text-xs font-mono tabular-nums">
                        <div className="flex justify-between text-[#71717A] border-b border-[#24242C] pb-1.5 mb-2">
                          <span>{log.date}</span>
                          <span className="text-[#FAFAFA] font-semibold">+{log.income} Coins</span>
                        </div>
                        <h4 className="font-semibold text-[#FAFAFA] mb-1 truncate font-sans">{log.projectName}</h4>
                        <div className="space-y-0.5 text-[#A1A1AA] text-[11px]">
                          <div>Deep work: {log.deepWorkHours}h</div>
                          <div>Deliverables: {log.completedTasksCount}</div>
                        </div>
                      </div>
                    ))
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
