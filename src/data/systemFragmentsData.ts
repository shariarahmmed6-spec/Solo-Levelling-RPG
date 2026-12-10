import { SystemFragment, AppState, ThemeMode } from '../types';
import { STANDARD_FREE_THEMES } from './themesData';
import { computeBackfilledLifetimeCoinsEarned, countTotalCompletedQuests } from './achievementsData';

// The canonical 100 System Fragments of the ARISE System (#001 - #100)
export const INITIAL_SYSTEM_FRAGMENTS: SystemFragment[] = [
  // --- LEGACY & GENESIS (#001 - #010) ---
  {
    id: 'frag_001',
    number: 1,
    name: 'Genesis Seed',
    description: 'The primordial system spark that initiates your path to sovereignty.',
    hint: 'Claimed by early vanguard pioneers of the ARISE System.',
    discoveryDate: null,
    rarity: 'Mythic',
    category: 'Legacy',
    icon: 'Sparkles'
  },
  {
    id: 'frag_002',
    number: 2,
    name: 'Iron Initiation',
    description: 'Forged on the first day you challenged your physical limits.',
    hint: 'Log your very first physical workout or calisthenics session.',
    discoveryDate: null,
    rarity: 'Common',
    category: 'Strength',
    icon: 'Dumbbell'
  },
  {
    id: 'frag_003',
    number: 3,
    name: 'The First Spark',
    description: 'Awarded upon completing your first daily system quest.',
    hint: 'Complete any daily quest on your active tactical board.',
    discoveryDate: null,
    rarity: 'Common',
    category: 'Discipline',
    icon: 'CheckCircle'
  },
  {
    id: 'frag_004',
    number: 4,
    name: 'Sanctuary of Fajr',
    description: 'Awarded for greeting the dawn with devotion before the sunrise.',
    hint: 'Log your morning Fajr prayer in the Faith Tracker.',
    discoveryDate: null,
    rarity: 'Common',
    category: 'Spirit',
    icon: 'Sunrise'
  },
  {
    id: 'frag_005',
    number: 5,
    name: 'Focus Protocol α',
    description: 'The initial moment of uninterrupted cognitive deep work.',
    hint: 'Complete a timed focus session of 25 minutes or more.',
    discoveryDate: null,
    rarity: 'Common',
    category: 'Knowledge',
    icon: 'Timer'
  },
  {
    id: 'frag_006',
    number: 6,
    name: 'Century Pushups',
    description: 'One hundred repetitions etched in muscle memory and discipline.',
    hint: 'Accumulate 100 total pushups logged across your fitness journey.',
    discoveryDate: null,
    rarity: 'Rare',
    category: 'Strength',
    icon: 'Activity'
  },
  {
    id: 'frag_007',
    number: 7,
    name: 'Unbroken Orbit',
    description: 'A continuous chain of seven consecutive days of execution.',
    hint: 'Attain a 7-day completion streak on your daily quest board.',
    discoveryDate: null,
    rarity: 'Rare',
    category: 'Discipline',
    icon: 'Flame'
  },
  {
    id: 'frag_008',
    number: 8,
    name: 'Sentry Breaker',
    description: 'Extracted from the shattered core of your first Sunday Dungeon Boss.',
    hint: 'Defeat a weekly boss battle on Sunday.',
    discoveryDate: null,
    rarity: 'Rare',
    category: 'Mastery',
    icon: 'Sword'
  },
  {
    id: 'frag_009',
    number: 9,
    name: 'Five Pillars Pillar',
    description: 'A day where all five obligatory prayers were punctually preserved.',
    hint: 'Complete all 5 daily prayers (Fajr to Isha) on a single day.',
    discoveryDate: null,
    rarity: 'Rare',
    category: 'Spirit',
    icon: 'Compass'
  },
  {
    id: 'frag_010',
    number: 10,
    name: 'The First Tome',
    description: 'Immersion in written mastery and timeless wisdom.',
    hint: 'Log at least 100 pages of book reading or study revision.',
    discoveryDate: null,
    rarity: 'Common',
    category: 'Knowledge',
    icon: 'BookOpen'
  },

  // --- DISCIPLINE & ROUTINE (#011 - #025) ---
  {
    id: 'frag_011',
    number: 11,
    name: 'Midnight Solitude',
    description: 'While the weak sleep, the architect constructs reality.',
    hint: 'Complete a night focus or reflection session after 10 PM.',
    discoveryDate: null,
    rarity: 'Rare',
    category: 'Discipline',
    icon: 'Moon'
  },
  {
    id: 'frag_012',
    number: 12,
    name: 'The Scholar Matrix',
    description: 'Five hundred minutes of intellectual ascension.',
    hint: 'Accumulate 500 total minutes logged in the Learning Tracker.',
    discoveryDate: null,
    rarity: 'Rare',
    category: 'Knowledge',
    icon: 'GraduationCap'
  },
  {
    id: 'frag_013',
    number: 13,
    name: 'Commerce Engine',
    description: 'Economic vitality manifested through deliberate productivity.',
    hint: 'Amass an armory balance of 1,000 Gold Coins.',
    discoveryDate: null,
    rarity: 'Common',
    category: 'Mastery',
    icon: 'Coins'
  },
  {
    id: 'frag_014',
    number: 14,
    name: 'Fortitude of Fourteen',
    description: 'Two full weeks without a single broken link.',
    hint: 'Reach a continuous 14-day completion streak.',
    discoveryDate: null,
    rarity: 'Rare',
    category: 'Discipline',
    icon: 'Shield'
  },
  {
    id: 'frag_015',
    number: 15,
    name: 'Sprint of Ten Kilometers',
    description: 'The earth measured beneath determined footfalls.',
    hint: 'Log a cumulative distance of 10 km in running/walking.',
    discoveryDate: null,
    rarity: 'Rare',
    category: 'Strength',
    icon: 'Zap'
  },
  {
    id: 'frag_016',
    number: 16,
    name: 'The Quranic Pulse',
    description: 'Recitation that illuminates the chambers of the chest.',
    hint: 'Log 7 days of Quran study or reflection.',
    discoveryDate: null,
    rarity: 'Rare',
    category: 'Spirit',
    icon: 'Bookmark'
  },
  {
    id: 'frag_017',
    number: 17,
    name: 'Deep Work Titan',
    description: 'Four consecutive hours of uninterrupted creative execution.',
    hint: 'Log 4 or more deep work hours in a single business day.',
    discoveryDate: null,
    rarity: 'Epic',
    category: 'Knowledge',
    icon: 'Cpu'
  },
  {
    id: 'frag_018',
    number: 18,
    name: 'Dungeon Raider Rank C',
    description: 'Surpassing the initial rank boundary through sheer grit.',
    hint: 'Reach Hunter Level 10.',
    discoveryDate: null,
    rarity: 'Common',
    category: 'Mastery',
    icon: 'Award'
  },
  {
    id: 'frag_019',
    number: 19,
    name: 'Cold Shower Resolve',
    description: 'Willpower imposed over immediate bodily comfort.',
    hint: 'Log a recovery or cold therapy habit in your daily routine.',
    discoveryDate: null,
    rarity: 'Common',
    category: 'Discipline',
    icon: 'Droplets'
  },
  {
    id: 'frag_020',
    number: 20,
    name: 'Mortal Horizon',
    description: 'Looking into the finite matrix of life weeks to awaken urgency.',
    hint: 'Configure and inspect your Life Calendar.',
    discoveryDate: null,
    rarity: 'Rare',
    category: 'Legacy',
    icon: 'Calendar'
  },
  {
    id: 'frag_021',
    number: 21,
    name: 'Century Squats',
    description: 'Pillars of leg drive forged in repetition.',
    hint: 'Log 100 cumulative squats on the Fitness Tracker.',
    discoveryDate: null,
    rarity: 'Common',
    category: 'Strength',
    icon: 'TrendingUp'
  },
  {
    id: 'frag_022',
    number: 22,
    name: 'Friday Grace',
    description: 'Observing the sacred Friday prayer and community bond.',
    hint: 'Complete the Friday worship quest on any Friday.',
    discoveryDate: null,
    rarity: 'Common',
    category: 'Spirit',
    icon: 'Sun'
  },
  {
    id: 'frag_023',
    number: 23,
    name: 'Digital Scribe',
    description: 'Publishing insight into the global digital ether.',
    hint: 'Log a content creation, coding release, or video publish milestone.',
    discoveryDate: null,
    rarity: 'Rare',
    category: 'Knowledge',
    icon: 'Share2'
  },
  {
    id: 'frag_024',
    number: 24,
    name: 'Crate Infiltrator',
    description: 'Cracking open a high-tech loot container.',
    hint: 'Open any mystery crate or dungeon chest in the Vault.',
    discoveryDate: null,
    rarity: 'Common',
    category: 'Mastery',
    icon: 'Box'
  },
  {
    id: 'frag_025',
    number: 25,
    name: 'The Quarter Century',
    description: 'Twenty-five days of unrelenting momentum.',
    hint: 'Maintain a 25-day daily quest streak.',
    discoveryDate: null,
    rarity: 'Epic',
    category: 'Discipline',
    icon: 'Target'
  },

  // --- STRENGTH & METABOLIC SUPREMACY (#026 - #040) ---
  {
    id: 'frag_026',
    number: 26,
    name: 'Iron Back Pullups',
    description: 'Lifting one’s full bodyweight against gravity.',
    hint: 'Log 50 cumulative pullups in fitness logs.',
    discoveryDate: null,
    rarity: 'Rare',
    category: 'Strength',
    icon: 'ArrowUpCircle'
  },
  {
    id: 'frag_027',
    number: 27,
    name: 'HSC Sovereign α',
    description: 'Conquering the grueling syllabus block by block.',
    hint: 'Log 10 HSC subject study sessions.',
    discoveryDate: null,
    rarity: 'Rare',
    category: 'Knowledge',
    icon: 'BookMarked'
  },
  {
    id: 'frag_028',
    number: 28,
    name: 'Dawn Tahajjud Echo',
    description: 'Secret devotion in the quietest third of the night.',
    hint: 'Log night vigil worship or early reflection before dawn.',
    discoveryDate: null,
    rarity: 'Epic',
    category: 'Spirit',
    icon: 'Stars'
  },
  {
    id: 'frag_029',
    number: 29,
    name: 'Vault Investor',
    description: 'Personalizing your terminal with custom visual themes.',
    hint: 'Unlock or equip any premium visual theme in the Theme Store.',
    discoveryDate: null,
    rarity: 'Common',
    category: 'Mastery',
    icon: 'Palette'
  },
  {
    id: 'frag_030',
    number: 30,
    name: 'Infinite Fortitude',
    description: 'One full solar month of unbroken daily excellence.',
    hint: 'Attain a 30-day daily quest completion streak.',
    discoveryDate: null,
    rarity: 'Epic',
    category: 'Discipline',
    icon: 'Flame'
  },
  {
    id: 'frag_031',
    number: 31,
    name: 'Calorie Crucible',
    description: 'Burning 3,000 calories through deliberate physical output.',
    hint: 'Accumulate 3,000 total calories burned in the Fitness Tracker.',
    discoveryDate: null,
    rarity: 'Rare',
    category: 'Strength',
    icon: 'Activity'
  },
  {
    id: 'frag_032',
    number: 32,
    name: 'Fifty Workouts',
    description: 'Fifty visits to the temple of iron and transformation.',
    hint: 'Log 50 total workout sessions.',
    discoveryDate: null,
    rarity: 'Epic',
    category: 'Strength',
    icon: 'ShieldCheck'
  },
  {
    id: 'frag_033',
    number: 33,
    name: 'The 100 Hour Scholar',
    description: 'Six thousand minutes committed to intellectual superiority.',
    hint: 'Log 100 total hours (6,000 minutes) in learning logs.',
    discoveryDate: null,
    rarity: 'Epic',
    category: 'Knowledge',
    icon: 'Clock'
  },
  {
    id: 'frag_034',
    number: 34,
    name: 'Gold Vault Sovereign',
    description: 'A war-chest accumulated through consistent discipline.',
    hint: 'Accumulate 5,000 Gold Coins in your armory.',
    discoveryDate: null,
    rarity: 'Epic',
    category: 'Mastery',
    icon: 'Layers'
  },
  {
    id: 'frag_035',
    number: 35,
    name: 'Dungeon Raider Rank B',
    description: 'Level twenty attained. The system begins to notice you.',
    hint: 'Reach Hunter Level 20.',
    discoveryDate: null,
    rarity: 'Rare',
    category: 'Mastery',
    icon: 'ChevronsUp'
  },
  {
    id: 'frag_036',
    number: 36,
    name: 'Remembrance of the Heart',
    description: 'Morning and evening dhikr shielding the spiritual vessel.',
    hint: 'Log 14 days of Morning & Evening Adhkar.',
    discoveryDate: null,
    rarity: 'Rare',
    category: 'Spirit',
    icon: 'Heart'
  },
  {
    id: 'frag_037',
    number: 37,
    name: 'Marathon Cumulative',
    description: 'Forty-two kilometers traversed over time.',
    hint: 'Accumulate 42 km total distance in running/walking.',
    discoveryDate: null,
    rarity: 'Epic',
    category: 'Strength',
    icon: 'Compass'
  },
  {
    id: 'frag_038',
    number: 38,
    name: 'Zero Procrastination Code',
    description: 'Completing all daily quests before 6:00 PM.',
    hint: 'Clear every single quest on your board before evening.',
    discoveryDate: null,
    rarity: 'Rare',
    category: 'Discipline',
    icon: 'Zap'
  },
  {
    id: 'frag_039',
    number: 39,
    name: 'Profile Aegis Unlocked',
    description: 'Adorning your avatar with a customized profile frame.',
    hint: 'Equip any custom Profile Frame in the Vault & Armory.',
    discoveryDate: null,
    rarity: 'Common',
    category: 'Mastery',
    icon: 'UserCheck'
  },
  {
    id: 'frag_040',
    number: 40,
    name: 'Past The Storm',
    description: 'Completing all quests on a low-energy or difficult day.',
    hint: 'Complete daily quests when energy level was set to low or depleted.',
    discoveryDate: null,
    rarity: 'Rare',
    category: 'Discipline',
    icon: 'CloudLightning'
  },

  // --- KNOWLEDGE & INTELLECTUAL ARSENAL (#041 - #060) ---
  {
    id: 'frag_041',
    number: 41,
    name: 'HSC Mastery: Physics',
    description: 'Deconstructing the foundational mechanics of the physical universe.',
    hint: 'Complete 10 Physics revision or problem sets.',
    discoveryDate: null,
    rarity: 'Rare',
    category: 'Knowledge',
    icon: 'Atom'
  },
  {
    id: 'frag_042',
    number: 42,
    name: 'HSC Mastery: Chemistry',
    description: 'Understanding molecular bonds, equilibrium, and stoichiometry.',
    hint: 'Complete 10 Chemistry practice logs.',
    discoveryDate: null,
    rarity: 'Rare',
    category: 'Knowledge',
    icon: 'FlaskConical'
  },
  {
    id: 'frag_043',
    number: 43,
    name: 'HSC Mastery: Mathematics',
    description: 'Sharpening logic through calculus, vectors, and complex proofs.',
    hint: 'Complete 10 Mathematics problem sets.',
    discoveryDate: null,
    rarity: 'Rare',
    category: 'Knowledge',
    icon: 'Divide'
  },
  {
    id: 'frag_044',
    number: 44,
    name: 'The 500 Pushup Threshold',
    description: 'Five hundred repetitions built rep by rep.',
    hint: 'Accumulate 500 total pushups logged in Fitness.',
    discoveryDate: null,
    rarity: 'Epic',
    category: 'Strength',
    icon: 'Crosshair'
  },
  {
    id: 'frag_045',
    number: 45,
    name: 'The Golden Forty-Five',
    description: 'A month and a half of unwavering persistence.',
    hint: 'Attain a 45-day continuous quest streak.',
    discoveryDate: null,
    rarity: 'Epic',
    category: 'Discipline',
    icon: 'ShieldAlert'
  },
  {
    id: 'frag_046',
    number: 46,
    name: 'Double Boss Slayer',
    description: 'Two weekly bosses vanquished back-to-back.',
    hint: 'Defeat 2 Sunday Boss Battles.',
    discoveryDate: null,
    rarity: 'Epic',
    category: 'Mastery',
    icon: 'Swords'
  },
  {
    id: 'frag_047',
    number: 47,
    name: 'Script to Screen',
    description: 'Documenting your knowledge for thousands to witness.',
    hint: 'Log 5 completed content creation or video production tasks.',
    discoveryDate: null,
    rarity: 'Rare',
    category: 'Knowledge',
    icon: 'Video'
  },
  {
    id: 'frag_048',
    number: 48,
    name: 'Unshakable Salah Chain',
    description: 'Thirty consecutive days of every single daily prayer.',
    hint: 'Maintain 30 consecutive days of 5/5 daily Salah.',
    discoveryDate: null,
    rarity: 'Epic',
    category: 'Spirit',
    icon: 'Compass'
  },
  {
    id: 'frag_049',
    number: 49,
    name: 'Calisthenics Beast',
    description: '200 pullups conquered over your hunter career.',
    hint: 'Log 200 cumulative pullups.',
    discoveryDate: null,
    rarity: 'Epic',
    category: 'Strength',
    icon: 'TrendingUp'
  },
  {
    id: 'frag_050',
    number: 50,
    name: 'Halfway to Sovereignty',
    description: 'Fifty system fragments collected. You now command the matrix.',
    hint: 'Collect 50 total System Fragments.',
    discoveryDate: null,
    rarity: 'Legendary',
    category: 'Legacy',
    icon: 'CheckSquare'
  },
  {
    id: 'frag_051',
    number: 51,
    name: 'Dungeon Raider Rank A',
    description: 'Level 40 reached. Elite hunter status confirmed.',
    hint: 'Reach Hunter Level 40.',
    discoveryDate: null,
    rarity: 'Epic',
    category: 'Mastery',
    icon: 'Crown'
  },
  {
    id: 'frag_052',
    number: 52,
    name: 'The 60-Day Iron Line',
    description: 'Two months of daily discipline without hesitation.',
    hint: 'Reach a 60-day daily quest streak.',
    discoveryDate: null,
    rarity: 'Epic',
    category: 'Discipline',
    icon: 'Flame'
  },
  {
    id: 'frag_053',
    number: 53,
    name: 'Centurion of Workouts',
    description: 'One hundred workout sessions logged. Your body is forged.',
    hint: 'Log 100 total workout sessions.',
    discoveryDate: null,
    rarity: 'Legendary',
    category: 'Strength',
    icon: 'Dumbbell'
  },
  {
    id: 'frag_054',
    number: 54,
    name: 'The 1,000 Pushup Monument',
    description: 'A thousand pushups logged. Physical fatigue is no longer an excuse.',
    hint: 'Accumulate 1,000 total pushups.',
    discoveryDate: null,
    rarity: 'Legendary',
    category: 'Strength',
    icon: 'Activity'
  },
  {
    id: 'frag_055',
    number: 55,
    name: 'Archivist of Life',
    description: 'Recording daily reflections and life milestones.',
    hint: 'Save 10 daily reflection entries in the Life Calendar archive.',
    discoveryDate: null,
    rarity: 'Rare',
    category: 'Legacy',
    icon: 'BookOpen'
  },
  {
    id: 'frag_056',
    number: 56,
    name: 'The 100km Strider',
    description: 'One hundred kilometers logged across all terrains.',
    hint: 'Accumulate 100 total km distance in running/walking.',
    discoveryDate: null,
    rarity: 'Legendary',
    category: 'Strength',
    icon: 'Navigation'
  },
  {
    id: 'frag_057',
    number: 57,
    name: 'Monarch’s Relic Crate',
    description: 'Unlocking a Legendary S-Rank Chest in the Vault.',
    hint: 'Open an Epic or Legendary Mystery Crate.',
    discoveryDate: null,
    rarity: 'Epic',
    category: 'Mastery',
    icon: 'Gem'
  },
  {
    id: 'frag_058',
    number: 58,
    name: 'HSC Practice Exam Ace',
    description: 'Completing a full timed past exam paper simulation.',
    hint: 'Log a past exam timed practice session.',
    discoveryDate: null,
    rarity: 'Epic',
    category: 'Knowledge',
    icon: 'FileText'
  },
  {
    id: 'frag_059',
    number: 59,
    name: 'Five Boss Trophies',
    description: 'Five Sunday Dungeon Bosses conquered.',
    hint: 'Defeat 5 weekly boss battles.',
    discoveryDate: null,
    rarity: 'Legendary',
    category: 'Mastery',
    icon: 'ShieldCheck'
  },
  {
    id: 'frag_060',
    number: 60,
    name: 'The 75-Day Protocol',
    description: 'Seventy-five days of pure uncompromising daily grit.',
    hint: 'Attain a 75-day daily quest streak.',
    discoveryDate: null,
    rarity: 'Epic',
    category: 'Discipline',
    icon: 'Target'
  },

  // --- SPIRIT & INNER MASTERY (#061 - #075) ---
  {
    id: 'frag_061',
    number: 61,
    name: 'Quran Khatmah Trail',
    description: 'Reading through thirty juz of divine revelation.',
    hint: 'Log 30 days of consistent Quran reading.',
    discoveryDate: null,
    rarity: 'Legendary',
    category: 'Spirit',
    icon: 'Book'
  },
  {
    id: 'frag_062',
    number: 62,
    name: 'Ten Thousand Coins',
    description: 'An immense treasury amassed without skipping a single quest.',
    hint: 'Earn 10,000 total Gold Coins in the system.',
    discoveryDate: null,
    rarity: 'Legendary',
    category: 'Mastery',
    icon: 'Coins'
  },
  {
    id: 'frag_063',
    number: 63,
    name: 'Rank S Hunter Ascension',
    description: 'Reaching Hunter Level 50. You stand among the top percentile.',
    hint: 'Reach Hunter Level 50.',
    discoveryDate: null,
    rarity: 'Legendary',
    category: 'Mastery',
    icon: 'Crown'
  },
  {
    id: 'frag_064',
    number: 64,
    name: 'The 90-Day Century Quarter',
    description: 'Three continuous months of daily progress.',
    hint: 'Attain a 90-day daily quest streak.',
    discoveryDate: null,
    rarity: 'Legendary',
    category: 'Discipline',
    icon: 'Flame'
  },
  {
    id: 'frag_065',
    number: 65,
    name: '10,000 Calories Vaporized',
    description: 'Ten thousand calories incinerated through physical fury.',
    hint: 'Accumulate 10,000 total calories burned.',
    discoveryDate: null,
    rarity: 'Legendary',
    category: 'Strength',
    icon: 'Activity'
  },
  {
    id: 'frag_066',
    number: 66,
    name: 'The 500 Pullup Milestone',
    description: 'Half a thousand pullups. Back muscles forged of steel cables.',
    hint: 'Accumulate 500 cumulative pullups.',
    discoveryDate: null,
    rarity: 'Legendary',
    category: 'Strength',
    icon: 'ArrowUp'
  },
  {
    id: 'frag_067',
    number: 67,
    name: 'Master of Three Sciences',
    description: 'Physics, Chemistry, and Math syllabi conquered simultaneously.',
    hint: 'Log at least 20 study sessions in all 3 STEM subjects.',
    discoveryDate: null,
    rarity: 'Legendary',
    category: 'Knowledge',
    icon: 'Cpu'
  },
  {
    id: 'frag_068',
    number: 68,
    name: '1,000 Study Hours',
    description: '60,000 minutes dedicated to high-order cognitive supremacy.',
    hint: 'Accumulate 1,000 total study/focus hours logged.',
    discoveryDate: null,
    rarity: 'Mythic',
    category: 'Knowledge',
    icon: 'Clock'
  },
  {
    id: 'frag_069',
    number: 69,
    name: 'Emerald Matrix Sovereign',
    description: 'Channeling the high-density terminal cyber aesthetic.',
    hint: 'Equip the Emerald Matrix theme.',
    discoveryDate: null,
    rarity: 'Rare',
    category: 'Mastery',
    icon: 'Grid'
  },
  {
    id: 'frag_070',
    number: 70,
    name: 'Crimson Knight Sovereign',
    description: 'Walking the halls cloaked in tactical blood-red aura.',
    hint: 'Equip the Crimson Protocol theme or Crimson Knight frame.',
    discoveryDate: null,
    rarity: 'Rare',
    category: 'Mastery',
    icon: 'Shield'
  },
  {
    id: 'frag_071',
    number: 71,
    name: 'Commander of Gold',
    description: 'Adorning your terminal in regal auric gold.',
    hint: 'Equip the Gold Commander theme or Commander Aegis frame.',
    discoveryDate: null,
    rarity: 'Rare',
    category: 'Mastery',
    icon: 'Award'
  },
  {
    id: 'frag_072',
    number: 72,
    name: 'Frost Spectre',
    description: 'Sub-zero polar night aesthetic embraced.',
    hint: 'Equip the Arctic Ghost theme.',
    discoveryDate: null,
    rarity: 'Rare',
    category: 'Mastery',
    icon: 'Snowflake'
  },
  {
    id: 'frag_073',
    number: 73,
    name: 'Stealth Obsidian',
    description: 'The minimalist obsidian elite shroud activated.',
    hint: 'Equip the Obsidian Elite theme.',
    discoveryDate: null,
    rarity: 'Rare',
    category: 'Mastery',
    icon: 'EyeOff'
  },
  {
    id: 'frag_074',
    number: 74,
    name: 'The 100-Day Centurion',
    description: 'One hundred consecutive days. A lifestyle permanently altered.',
    hint: 'Attain a 100-day daily quest streak.',
    discoveryDate: null,
    rarity: 'Mythic',
    category: 'Discipline',
    icon: 'Flame'
  },
  {
    id: 'frag_075',
    number: 75,
    name: 'Ten Dungeon Raids',
    description: 'Ten Sunday Boss Battles cleared without mercy.',
    hint: 'Defeat 10 weekly boss battles.',
    discoveryDate: null,
    rarity: 'Mythic',
    category: 'Mastery',
    icon: 'Swords'
  },

  // --- MYTHIC ASCENSION (#076 - #090) ---
  {
    id: 'frag_076',
    number: 76,
    name: 'Rank SS Hunter Vanguard',
    description: 'Reaching Hunter Level 70. National hunters begin to seek your counsel.',
    hint: 'Reach Hunter Level 70.',
    discoveryDate: null,
    rarity: 'Legendary',
    category: 'Mastery',
    icon: 'Sparkles'
  },
  {
    id: 'frag_077',
    number: 77,
    name: '2,500 Pushups Conquered',
    description: 'An army of repetitions behind every punch and strike.',
    hint: 'Accumulate 2,500 total pushups.',
    discoveryDate: null,
    rarity: 'Mythic',
    category: 'Strength',
    icon: 'Activity'
  },
  {
    id: 'frag_078',
    number: 78,
    name: '250 Kilometers Strider',
    description: 'A quarter of a thousand kilometers traversed on foot.',
    hint: 'Accumulate 250 km in running/walking.',
    discoveryDate: null,
    rarity: 'Mythic',
    category: 'Strength',
    icon: 'Navigation'
  },
  {
    id: 'frag_079',
    number: 79,
    name: 'The 120-Day Discipline Core',
    description: 'Four months of absolute consistency.',
    hint: 'Attain a 120-day daily quest streak.',
    discoveryDate: null,
    rarity: 'Mythic',
    category: 'Discipline',
    icon: 'Zap'
  },
  {
    id: 'frag_080',
    number: 80,
    name: 'Eighty Fragments Synchronized',
    description: 'Eighty system fragments assembled. The origin frequency hums.',
    hint: 'Collect 80 total System Fragments.',
    discoveryDate: null,
    rarity: 'Mythic',
    category: 'Legacy',
    icon: 'CheckSquare'
  },
  {
    id: 'frag_081',
    number: 81,
    name: 'The 150-Day Awakening',
    description: 'Five months of relentless execution.',
    hint: 'Attain a 150-day daily quest streak.',
    discoveryDate: null,
    rarity: 'Mythic',
    category: 'Discipline',
    icon: 'Flame'
  },
  {
    id: 'frag_082',
    number: 82,
    name: '200 Workouts Completed',
    description: 'Two hundred workouts logged. Peak physiological transformation.',
    hint: 'Log 200 total workout sessions.',
    discoveryDate: null,
    rarity: 'Mythic',
    category: 'Strength',
    icon: 'Dumbbell'
  },
  {
    id: 'frag_083',
    number: 83,
    name: 'Rank SSS Sovereign',
    description: 'Reaching Hunter Level 85. The peak of mortal hunter power.',
    hint: 'Reach Hunter Level 85.',
    discoveryDate: null,
    rarity: 'Mythic',
    category: 'Mastery',
    icon: 'Crown'
  },
  {
    id: 'frag_084',
    number: 84,
    name: '5,000 Pushups Apex',
    description: 'Five thousand pushups logged. Your upper body is living armor.',
    hint: 'Accumulate 5,000 total pushups.',
    discoveryDate: null,
    rarity: 'Mythic',
    category: 'Strength',
    icon: 'Crosshair'
  },
  {
    id: 'frag_085',
    number: 85,
    name: '1,000 Pullups Master',
    description: 'One thousand pullups conquered against gravity.',
    hint: 'Accumulate 1,000 total pullups.',
    discoveryDate: null,
    rarity: 'Mythic',
    category: 'Strength',
    icon: 'ArrowUpCircle'
  },
  {
    id: 'frag_086',
    number: 86,
    name: '500 Kilometers Highway',
    description: 'Half a thousand kilometers running across cities and trails.',
    hint: 'Accumulate 500 total kilometers in running logs.',
    discoveryDate: null,
    rarity: 'Mythic',
    category: 'Strength',
    icon: 'Compass'
  },
  {
    id: 'frag_087',
    number: 87,
    name: 'Twenty Dungeon Bosses Fallen',
    description: 'Twenty Sunday raids conquered without a single defeat.',
    hint: 'Defeat 20 weekly boss battles.',
    discoveryDate: null,
    rarity: 'Mythic',
    category: 'Mastery',
    icon: 'Swords'
  },
  {
    id: 'frag_088',
    number: 88,
    name: 'The 180-Day Half Year',
    description: 'Half a solar year without breaking the covenant of daily growth.',
    hint: 'Attain a 180-day daily quest streak.',
    discoveryDate: null,
    rarity: 'Mythic',
    category: 'Discipline',
    icon: 'Flame'
  },
  {
    id: 'frag_089',
    number: 89,
    name: 'National Level Hunter',
    description: 'Reaching Hunter Level 100. Power capable of altering landscapes.',
    hint: 'Reach Hunter Level 100.',
    discoveryDate: null,
    rarity: 'Mythic',
    category: 'Mastery',
    icon: 'Star'
  },
  {
    id: 'frag_090',
    number: 90,
    name: 'Ninety System Fragments Assembled',
    description: 'The final seals are beginning to fracture.',
    hint: 'Collect 90 total System Fragments.',
    discoveryDate: null,
    rarity: 'Mythic',
    category: 'Legacy',
    icon: 'Cpu'
  },

  // --- THE FINAL MONARCH ASCENSION (#091 - #100) ---
  {
    id: 'frag_091',
    number: 91,
    name: 'The 200-Day Citadel',
    description: 'Two hundred continuous days of sovereign self-mastery.',
    hint: 'Attain a 200-day daily quest streak.',
    discoveryDate: null,
    rarity: 'Mythic',
    category: 'Discipline',
    icon: 'ShieldCheck'
  },
  {
    id: 'frag_092',
    number: 92,
    name: 'Thirty Boss Victories',
    description: 'Thirty weekly raid bosses shattered.',
    hint: 'Defeat 30 weekly boss battles.',
    discoveryDate: null,
    rarity: 'Mythic',
    category: 'Mastery',
    icon: 'Swords'
  },
  {
    id: 'frag_093',
    number: 93,
    name: '10,000 Pushups Godspeed',
    description: 'Ten thousand pushups logged. Physical fatigue has been deleted.',
    hint: 'Accumulate 10,000 total pushups.',
    discoveryDate: null,
    rarity: 'Mythic',
    category: 'Strength',
    icon: 'Crosshair'
  },
  {
    id: 'frag_094',
    number: 94,
    name: '1,000 Kilometers Ultra',
    description: 'One thousand kilometers conquered on foot.',
    hint: 'Accumulate 1,000 total km distance in running.',
    discoveryDate: null,
    rarity: 'Mythic',
    category: 'Strength',
    icon: 'Navigation'
  },
  {
    id: 'frag_095',
    number: 95,
    name: 'Monarch Rank Ascension',
    description: 'Reaching Hunter Level 120. A Monarch among mortals.',
    hint: 'Reach Hunter Level 120.',
    discoveryDate: null,
    rarity: 'Mythic',
    category: 'Mastery',
    icon: 'Crown'
  },
  {
    id: 'frag_096',
    number: 96,
    name: 'The 250-Day Sentinel',
    description: 'Two hundred and fifty continuous days of unbroken discipline.',
    hint: 'Attain a 250-day daily quest streak.',
    discoveryDate: null,
    rarity: 'Mythic',
    category: 'Discipline',
    icon: 'Shield'
  },
  {
    id: 'frag_097',
    number: 97,
    name: 'Shadow Monarch Ascension',
    description: 'Reaching Hunter Level 140. Absolute mastery of the shadow realm.',
    hint: 'Reach Hunter Level 140.',
    discoveryDate: null,
    rarity: 'Mythic',
    category: 'Mastery',
    icon: 'Sparkles'
  },
  {
    id: 'frag_098',
    number: 98,
    name: 'The 300-Day Horizon',
    description: 'Three hundred days of total discipline.',
    hint: 'Attain a 300-day daily quest streak.',
    discoveryDate: null,
    rarity: 'Mythic',
    category: 'Discipline',
    icon: 'Flame'
  },
  {
    id: 'frag_099',
    number: 99,
    name: 'The 365-Day Solar Monument',
    description: 'A full unbroken calendar year of daily quest completions.',
    hint: 'Attain a 365-day daily quest streak.',
    discoveryDate: null,
    rarity: 'Mythic',
    category: 'Discipline',
    icon: 'Sun'
  },
  {
    id: 'frag_100',
    number: 100,
    name: 'The Origin Key',
    description: 'The final fragment that bridges reality and the system’s infinite potential.',
    hint: 'Discovered when your total fragments collected reaches 99.',
    discoveryDate: null,
    rarity: 'Mythic',
    category: 'Legacy',
    icon: 'Key'
  }
];

export const FRAGMENT_CATEGORIES = [
  'All',
  'Discipline',
  'Strength',
  'Knowledge',
  'Spirit',
  'Mastery',
  'Legacy'
] as const;

export type FragmentCategoryFilter = (typeof FRAGMENT_CATEGORIES)[number];
export type FragmentStatusFilter = 'all' | 'unlocked' | 'locked';

export interface SystemFragmentStats {
  fragments: SystemFragment[];
  totalCount: number;
  foundCount: number;
  lockedCount: number;
  synthesisPercent: number;
  byCategory: Record<SystemFragment['category'], { total: number; found: number; locked: number }>;
}

export interface FragmentProgressInfo {
  current: number;
  target: number;
  unit: string;
  label: string;
  percent: number;
}

const CANONICAL_BY_NUMBER = new Map<number, SystemFragment>(
  INITIAL_SYSTEM_FRAGMENTS.map((f) => [f.number, f])
);

/**
 * Single source of truth for whether a System Fragment is discovered.
 * Treats undefined, null, empty/whitespace strings, and non-strings as locked (never phantom-discovered).
 */
export function isFragmentDiscovered(
  frag: Pick<SystemFragment, 'discoveryDate'> | null | undefined
): boolean {
  return typeof frag?.discoveryDate === 'string' && frag.discoveryDate.trim().length > 0;
}

function sanitizeDiscoveryDate(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function getLocalTodayDateKey(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Normalizes any persisted or partial fragment array against the canonical 100-fragment catalog (#001-#100).
 * - Preserves every valid discovered `discoveryDate` (never loses or resets discovered records).
 * - Guarantees canonical `id`, `number`, `name`, `description`, `hint`, `rarity`, `category`, `icon`.
 * - Normalizes locked fragments strictly to `discoveryDate: null` (Firestore-safe, never `undefined` or `""`).
 */
export function normalizeSystemFragments(
  rawFragments?: SystemFragment[] | null
): SystemFragment[] {
  const rawByNumber = new Map<number, SystemFragment>();
  const rawById = new Map<string, SystemFragment>();

  if (Array.isArray(rawFragments)) {
    for (const item of rawFragments) {
      if (!item || typeof item !== 'object') continue;
      const num = Number(item.number);
      const cleanDate = sanitizeDiscoveryDate(item.discoveryDate);

      if (Number.isInteger(num) && num >= 1 && num <= INITIAL_SYSTEM_FRAGMENTS.length) {
        const prev = rawByNumber.get(num);
        if (!prev || (!sanitizeDiscoveryDate(prev.discoveryDate) && cleanDate)) {
          rawByNumber.set(num, item);
        }
      }
      if (typeof item.id === 'string' && item.id.trim().length > 0) {
        const prev = rawById.get(item.id);
        if (!prev || (!sanitizeDiscoveryDate(prev.discoveryDate) && cleanDate)) {
          rawById.set(item.id, item);
        }
      }
    }
  }

  return INITIAL_SYSTEM_FRAGMENTS.map((canonical) => {
    const existing = rawByNumber.get(canonical.number) || rawById.get(canonical.id);
    const discoveryDate = sanitizeDiscoveryDate(existing?.discoveryDate);
    return {
      ...canonical,
      discoveryDate
    };
  });
}

/**
 * Monotonic union merge of two fragment lists (e.g. cloud + local for the same user).
 * An already discovered fragment NEVER re-locks; if discovered in both, keeps the earliest valid date.
 */
export function mergeSystemFragments(
  primary?: SystemFragment[] | null,
  secondary?: SystemFragment[] | null
): SystemFragment[] {
  const normA = normalizeSystemFragments(primary);
  const normB = normalizeSystemFragments(secondary);

  return normA.map((fragA, idx) => {
    const fragB = normB[idx];
    const dateA = sanitizeDiscoveryDate(fragA.discoveryDate);
    const dateB = sanitizeDiscoveryDate(fragB?.discoveryDate);

    let mergedDate: string | null = dateA || dateB || null;
    if (dateA && dateB) {
      mergedDate = dateA <= dateB ? dateA : dateB;
    }

    return {
      ...fragA,
      discoveryDate: mergedDate
    };
  });
}

/**
 * Single source of truth for all fragment counts (Vault header, tab badge, synthesis %, Found/Locked buttons, categories).
 */
export function getSystemFragmentStats(rawFragments?: SystemFragment[] | null): SystemFragmentStats {
  const fragments = normalizeSystemFragments(rawFragments);
  const totalCount = fragments.length;

  const byCategory: SystemFragmentStats['byCategory'] = {
    Discipline: { total: 0, found: 0, locked: 0 },
    Strength: { total: 0, found: 0, locked: 0 },
    Knowledge: { total: 0, found: 0, locked: 0 },
    Spirit: { total: 0, found: 0, locked: 0 },
    Mastery: { total: 0, found: 0, locked: 0 },
    Legacy: { total: 0, found: 0, locked: 0 }
  };

  let foundCount = 0;
  for (const frag of fragments) {
    const bucket = byCategory[frag.category];
    bucket.total += 1;
    if (isFragmentDiscovered(frag)) {
      foundCount += 1;
      bucket.found += 1;
    } else {
      bucket.locked += 1;
    }
  }

  const lockedCount = Math.max(0, totalCount - foundCount);
  const synthesisPercent = totalCount > 0 ? Math.round((foundCount / totalCount) * 100) : 0;

  return {
    fragments,
    totalCount,
    foundCount,
    lockedCount,
    synthesisPercent,
    byCategory
  };
}

/**
 * Unified filter function combining Status (`all` | `unlocked` | `locked`), Category, and Search query
 * (supports title, `#number` padded or unpadded like `#5` / `#05` / `#005`, `fragment 5`, keywords, hint, category, and rarity).
 */
export function filterSystemFragments(
  rawFragments: SystemFragment[] | null | undefined,
  options: {
    status: FragmentStatusFilter;
    category: string;
    searchQuery: string;
  }
): SystemFragment[] {
  const fragments = normalizeSystemFragments(rawFragments);
  const { status, category, searchQuery } = options;
  const trimmed = (searchQuery || '').trim().toLowerCase();

  // Detect explicit `#number` or `fragment #number` queries (e.g., "#5", "#05", "#005", "fragment #24", "fragment 24")
  const explicitHashMatch = trimmed.match(/^(?:fragment\s*)?#(\d{1,3})$/i);
  const explicitFragNumMatch = trimmed.match(/^fragment\s+(\d{1,3})$/i);
  const pureDigitsMatch = trimmed.match(/^(\d{1,3})$/);

  return fragments.filter((f) => {
    const unlocked = isFragmentDiscovered(f);
    if (status === 'unlocked' && !unlocked) return false;
    if (status === 'locked' && unlocked) return false;
    if (category && category !== 'All' && f.category !== category) return false;

    if (!trimmed) return true;

    const paddedNum = f.number.toString().padStart(3, '0');
    const numHashPadded = `#${paddedNum}`;
    const numHashRaw = `#${f.number}`;
    const fragLabelPadded = `fragment #${paddedNum}`;
    const fragLabelRaw = `fragment #${f.number}`;

    if (explicitHashMatch) {
      const digits = explicitHashMatch[1];
      const parsed = parseInt(digits, 10);
      // Match exact number (#5 -> #005, #05 -> #005) OR padded prefix (#05 -> #050..#059)
      return f.number === parsed || paddedNum.startsWith(digits);
    }

    if (explicitFragNumMatch) {
      const digits = explicitFragNumMatch[1];
      const parsed = parseInt(digits, 10);
      return f.number === parsed || paddedNum.startsWith(digits);
    }

    const nameLower = (f.name || '').toLowerCase();
    const descLower = (f.description || '').toLowerCase();
    const hintLower = (f.hint || '').toLowerCase();
    const categoryLower = (f.category || '').toLowerCase();
    const rarityLower = (f.rarity || '').toLowerCase();
    const statusLabel = unlocked ? 'found discovered unlocked' : 'locked encrypted';

    if (pureDigitsMatch) {
      const parsed = parseInt(pureDigitsMatch[1], 10);
      if (f.number === parsed || paddedNum.includes(pureDigitsMatch[1])) {
        return true;
      }
      // Also allow numeric keywords inside title/hint/description (e.g. "100", "500", "365")
      return (
        nameLower.includes(trimmed) ||
        hintLower.includes(trimmed) ||
        descLower.includes(trimmed)
      );
    }

    return (
      nameLower.includes(trimmed) ||
      descLower.includes(trimmed) ||
      hintLower.includes(trimmed) ||
      categoryLower.includes(trimmed) ||
      rarityLower.includes(trimmed) ||
      statusLabel.includes(trimmed) ||
      numHashPadded.includes(trimmed) ||
      numHashRaw === trimmed ||
      fragLabelPadded.includes(trimmed) ||
      fragLabelRaw.includes(trimmed)
    );
  });
}

// --- Internal Real-Data Metrics Aggregator (Shared by Evaluator & Live Progress Hints) ---

interface FragmentMetrics {
  level: number;
  coins: number;
  lifetimeCoins: number;
  maxStreak: number;
  totalWorkouts: number;
  totalPushups: number;
  totalPullups: number;
  totalSquats: number;
  totalKm: number;
  totalCalories: number;
  totalLearningMinutes: number;
  totalStudyAndFocusMinutes: number;
  totalStudyAndFocusHours: number;
  totalStudySessions: number;
  maxSingleDayDeepWorkHours: number;
  hasTimedFocus25Plus: boolean;
  hasMidnightSession: boolean;
  hasDawnSessionOrTahajjud: boolean;
  hasFajrLogged: boolean;
  hasFullFivePrayersDay: boolean;
  longestFivePrayerStreak: number;
  quranDays: number;
  adhkarDays: number;
  hasFridayWorship: boolean;
  hasCompletedQuest: boolean;
  hasClearedAllBeforeEvening: boolean;
  hasCompletedLowEnergyQuest: boolean;
  hasRecoveryHabit: boolean;
  hasContentMilestone: boolean;
  contentCompletedCount: number;
  hasPracticeExam: boolean;
  physicsSessions: number;
  chemistrySessions: number;
  mathSessions: number;
  totalBossVictories: number;
  lifeReflectionCount: number;
  hasConfiguredLifeCalendar: boolean;
  openedCratesCount: number;
  hasOpenedEpicOrLegendaryCrate: boolean;
  founderClaimed: boolean;
  equippedFrame: string | undefined;
  themeMode: ThemeMode | undefined;
  hasPremiumThemeUnlockedOrEquipped: boolean;
}

function getLocalHourFromIso(iso?: string | null): number | null {
  if (!iso || typeof iso !== 'string') return null;
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return null;
  return dt.getHours();
}

function isLateNightHour(hour: number | null): boolean {
  return hour !== null && (hour >= 22 || hour < 4);
}

function isPreDawnHour(hour: number | null): boolean {
  return hour !== null && hour >= 0 && hour < 6;
}

function computeLongestConsecutiveDateStreak(dates: string[]): number {
  const uniqueSorted = Array.from(new Set(dates.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))).sort();
  if (uniqueSorted.length === 0) return 0;

  let best = 1;
  let current = 1;
  for (let i = 1; i < uniqueSorted.length; i++) {
    const prevMs = Date.parse(`${uniqueSorted[i - 1]}T12:00:00Z`);
    const currMs = Date.parse(`${uniqueSorted[i]}T12:00:00Z`);
    const diffDays = Math.round((currMs - prevMs) / 86_400_000);
    if (diffDays === 1) {
      current += 1;
      if (current > best) best = current;
    } else if (diffDays > 1) {
      current = 1;
    }
  }
  return best;
}

function computeFragmentMetrics(state: AppState, now: Date = new Date()): FragmentMetrics {
  const todayStr = getLocalTodayDateKey(now);
  const currentHour = now.getHours();

  const level = Math.max(1, Number(state.character?.level) || 1);
  const coins = Math.max(0, Number(state.character?.coins) || 0);
  const lifetimeCoins = Math.max(coins, computeBackfilledLifetimeCoinsEarned(state));
  const currentStreak = Math.max(0, Number(state.streak?.currentStreak) || 0);
  const longestStreak = Math.max(0, Number(state.streak?.longestStreak) || 0);
  const maxStreak = Math.max(currentStreak, longestStreak);

  const fitnessLogs = Array.isArray(state.fitnessLogs) ? state.fitnessLogs : [];
  const learningLogs = Array.isArray(state.learningLogs) ? state.learningLogs : [];
  const businessLogs = Array.isArray(state.businessLogs) ? state.businessLogs : [];
  const faithLogs = Array.isArray(state.faithLogs) ? state.faithLogs : [];
  const focusSessions = (state.focusCommand?.sessions || []).filter(
    (s) => s && s.phase === 'focus' && s.status === 'completed'
  );
  const liveQuests = Array.isArray(state.quests) ? state.quests : [];
  const personalTasks = Array.isArray(state.dailyPlan?.tasks) ? state.dailyPlan.tasks : [];
  const archiveEntries = Object.entries(state.lifeHistoryArchive || {});
  const crateHistory = Array.isArray(state.crateHistory) ? state.crateHistory : [];
  const crateClaims = Array.isArray(state.crateClaims) ? state.crateClaims : [];
  const missions = Array.isArray(state.missions) ? state.missions : [];

  // Deduplicated real completed quests (live non-cancelled + historical archive)
  const completedQuestRecords: Array<{ id: string; text: string; date: string; category: string }> = [];
  const seenQuestIds = new Set<string>();
  for (const q of liveQuests) {
    if (q && q.completed && q.status !== 'cancelled') {
      seenQuestIds.add(q.id);
      completedQuestRecords.push({
        id: q.id || '',
        text: q.text || '',
        date: q.date || todayStr,
        category: String(q.category || '')
      });
    }
  }
  for (const [archDate, arch] of archiveEntries) {
    for (const q of arch?.completedQuests || []) {
      if (q && q.id && !seenQuestIds.has(q.id)) {
        seenQuestIds.add(q.id);
        completedQuestRecords.push({
          id: q.id,
          text: q.text || '',
          date: archDate,
          category: String(q.category || '')
        });
      }
    }
  }

  const totalCompletedQuests = countTotalCompletedQuests(state);
  const hasCompletedQuest = totalCompletedQuests > 0;

  // Fitness metrics
  const totalWorkouts = fitnessLogs.length;
  const totalPushups = fitnessLogs.reduce((sum, l) => sum + Math.max(0, Number(l.pushups) || 0), 0);
  const totalPullups = fitnessLogs.reduce((sum, l) => sum + Math.max(0, Number(l.pullups) || 0), 0);
  const totalSquats = fitnessLogs.reduce((sum, l) => sum + Math.max(0, Number(l.squats) || 0), 0);
  const totalKm = fitnessLogs.reduce((sum, l) => sum + Math.max(0, Number(l.runKm) || 0), 0);
  const totalCalories = fitnessLogs.reduce((sum, l) => sum + Math.max(0, Number(l.calories) || 0), 0);

  // Study & Focus metrics
  const totalLearningMinutes = learningLogs.reduce(
    (sum, l) => sum + Math.max(0, Number(l.durationMinutes) || 0),
    0
  );
  const totalFocusMinutes = focusSessions.reduce(
    (sum, s) =>
      sum +
      Math.max(
        0,
        typeof s.actualFocusedMinutes === 'number' && s.actualFocusedMinutes > 0
          ? s.actualFocusedMinutes
          : Math.round((Number(s.actualFocusedSeconds) || 0) / 60)
      ),
    0
  );
  const totalStudyAndFocusMinutes = totalLearningMinutes + totalFocusMinutes;
  const totalStudyAndFocusHours = totalStudyAndFocusMinutes / 60;

  const hasTimedFocus25Plus =
    focusSessions.some(
      (s) =>
        (Number(s.actualFocusedMinutes) || 0) >= 25 ||
        (Number(s.actualFocusedSeconds) || 0) >= 25 * 60
    ) ||
    learningLogs.some((l) => (Number(l.durationMinutes) || 0) >= 25) ||
    totalLearningMinutes >= 25;

  // Deep work hours per single day (businessLogs + completed focus sessions on same date)
  const deepWorkByDate = new Map<string, number>();
  for (const b of businessLogs) {
    const d = b.date || todayStr;
    deepWorkByDate.set(d, (deepWorkByDate.get(d) || 0) + Math.max(0, Number(b.deepWorkHours) || 0));
  }
  for (const s of focusSessions) {
    const d = s.date || todayStr;
    const hrs = Math.max(0, (Number(s.actualFocusedSeconds) || 0) / 3600);
    deepWorkByDate.set(d, (deepWorkByDate.get(d) || 0) + hrs);
  }
  let maxSingleDayDeepWorkHours = 0;
  for (const hrs of deepWorkByDate.values()) {
    if (hrs > maxSingleDayDeepWorkHours) maxSingleDayDeepWorkHours = hrs;
  }

  // Late-night (#011) & pre-dawn (#028) sessions
  const journeyReflections = Array.isArray(state.personalJourney?.reflections)
    ? state.personalJourney.reflections
    : [];
  const journeyMemories = Array.isArray(state.personalJourney?.memories)
    ? state.personalJourney.memories
    : [];

  const hasMidnightSession =
    focusSessions.some(
      (s) => isLateNightHour(getLocalHourFromIso(s.startedAt)) || isLateNightHour(getLocalHourFromIso(s.endedAt))
    ) ||
    journeyReflections.some((r) => isLateNightHour(getLocalHourFromIso(r.savedAt))) ||
    journeyMemories.some((m) => isLateNightHour(getLocalHourFromIso(m.createdAt)));

  const hasDawnSessionOrTahajjud =
    faithLogs.some(
      (l) => Boolean(l.prayers?.fajr) && ((Number(l.quranPages) || 0) > 0 || (Number(l.dhikrCount) || 0) > 0)
    ) ||
    focusSessions.some((s) => isPreDawnHour(getLocalHourFromIso(s.startedAt))) ||
    journeyReflections.some((r) => isPreDawnHour(getLocalHourFromIso(r.savedAt))) ||
    completedQuestRecords.some((q) => /tahajjud|vigil|qiyam|pre-dawn/i.test(`${q.id} ${q.text}`)) ||
    personalTasks.some((t) => t.completed && /tahajjud|vigil|qiyam|pre-dawn/i.test(t.title || ''));

  // Faith & Spirit metrics
  const hasFajrLogged = faithLogs.some((l) => Boolean(l.prayers?.fajr));
  const fullFivePrayerDates: string[] = [];
  const quranDateSet = new Set<string>();
  const adhkarDateSet = new Set<string>();
  let hasFridayWorship = false;

  for (const l of faithLogs) {
    const p = l.prayers;
    const allFive = Boolean(p?.fajr && p?.dhuhr && p?.asr && p?.maghrib && p?.isha);
    if (allFive && l.date) {
      fullFivePrayerDates.push(l.date);
    }
    if ((Number(l.quranPages) || 0) > 0 && l.date) {
      quranDateSet.add(l.date);
    }
    if ((Number(l.dhikrCount) || 0) > 0 && l.date) {
      adhkarDateSet.add(l.date);
    }
    if (l.date && /^\d{4}-\d{2}-\d{2}$/.test(l.date)) {
      const dayOfWeek = new Date(`${l.date}T12:00:00`).getDay();
      if (dayOfWeek === 5 && (p?.dhuhr || allFive)) {
        hasFridayWorship = true;
      }
    }
  }

  for (const q of completedQuestRecords) {
    const combined = `${q.id} ${q.text}`.toLowerCase();
    if (combined.includes('quran')) quranDateSet.add(q.date);
    if (combined.includes('adhkar') || combined.includes('dhikr')) adhkarDateSet.add(q.date);
    if (/friday|jummah|jumuah|kahf/.test(combined)) hasFridayWorship = true;
  }

  const worshipStreaks = state.questPlanner?.worshipStreaks || {};
  const longestFivePrayerStreak = Math.max(
    computeLongestConsecutiveDateStreak(fullFivePrayerDates),
    Math.max(0, Number(worshipStreaks['Salah']) || 0)
  );
  const quranDays = Math.max(quranDateSet.size, Math.max(0, Number(worshipStreaks['Quran']) || 0));
  const adhkarDays = Math.max(adhkarDateSet.size, Math.max(0, Number(worshipStreaks['Adhkar']) || 0));
  const hasFullFivePrayersDay = fullFivePrayerDates.length > 0;

  // Discipline special quests (#019, #038, #040)
  const recoveryRegex = /cold|shower|recovery|mobility|foam|rest day|ice bath|sleep|hydrat|stretch/i;
  const hasRecoveryHabit =
    completedQuestRecords.some(
      (q) => q.id.includes('_sleep') || q.id.includes('_nutrition') || recoveryRegex.test(q.text)
    ) ||
    personalTasks.some((t) => t.completed && recoveryRegex.test(`${t.title || ''} ${t.description || ''}`)) ||
    fitnessLogs.some((l) => recoveryRegex.test(l.notes || ''));

  const todayActiveQuests = liveQuests.filter((q) => q.date === todayStr && q.status !== 'cancelled');
  const todayCompletedCount = todayActiveQuests.filter((q) => q.completed).length;
  const hasClearedAllBeforeEvening =
    todayActiveQuests.length > 0 &&
    todayCompletedCount === todayActiveQuests.length &&
    currentHour < 18;

  const isLowEnergyState =
    state.questPlanner?.energyLevel === 'low' ||
    (typeof state.character?.energy === 'number' && state.character.energy <= 20) ||
    state.personalJourney?.dayContexts?.[todayStr]?.mode === 'difficult';
  const hasCompletedLowEnergyQuest = todayCompletedCount > 0 && isLowEnergyState;

  // Knowledge & STEM subject counts (#027, #041, #042, #043, #058, #067)
  const studyItemsText: string[] = [
    ...learningLogs.map((l) => `${l.title || ''} ${l.notes || ''} ${l.type || ''}`),
    ...focusSessions.map((s) => `${s.taskTitle || ''} ${s.category || ''}`),
    ...completedQuestRecords
      .filter(
        (q) =>
          q.id.includes('hsc') ||
          q.category === 'Knowledge' ||
          q.category === 'Intelligence' ||
          /study|physics|chem|math|exam|revision|syllabus|calculus/i.test(q.text)
      )
      .map((q) => q.text)
  ];

  const totalStudySessions =
    learningLogs.length +
    focusSessions.filter((s) => /academic|study|programming|hsc/i.test(`${s.category || ''} ${s.taskTitle || ''}`)).length +
    completedQuestRecords.filter((q) => q.id.includes('hsc')).length;

  let physicsSessions = 0;
  let chemistrySessions = 0;
  let mathSessions = 0;
  let hasPracticeExam = false;

  for (const rawText of studyItemsText) {
    const t = rawText.toLowerCase();
    if (/\bphysics\b|mechanics|kinematics|electromagnet|thermodynam|optics/.test(t)) {
      physicsSessions += 1;
    }
    if (/\bchem(?:istry)?\b|stoichiometry|organic|equilibrium|molecule/.test(t)) {
      chemistrySessions += 1;
    }
    if (/\bmath(?:ematics|s)?\b|calculus|algebra|geometry|trigonometry|vectors|integral/.test(t)) {
      mathSessions += 1;
    }
    if (/past\s*(?:exam|paper)|mock\s*(?:test|exam|paper)|practice\s*(?:exam|paper|test)|model\s*test|timed\s*exam|exam\s*paper/.test(t)) {
      hasPracticeExam = true;
    }
  }

  // Content / Creator milestones (#023, #047)
  const contentRegex = /content|video|youtube|script|code|coding|publish|blog|design|freelance|contest|release|edit/i;
  const creatorMission = missions.find((m) => m.id === 'creator');
  const creatorMissionCount =
    Math.max(0, Number(creatorMission?.stats?.videosCreated) || 0) +
    Math.max(0, Number(creatorMission?.stats?.videosPublished) || 0) +
    Math.max(0, Number(creatorMission?.stats?.scriptsWritten) || 0) +
    Math.max(0, Number(creatorMission?.stats?.contestsSubmitted) || 0);

  const businessTasksTotal = businessLogs.reduce(
    (sum, b) => sum + Math.max(0, Number(b.completedTasksCount) || 0),
    0
  );
  const contentQuestsCount = completedQuestRecords.filter(
    (q) => q.id.includes('content') || q.id.includes('creator') || q.category === 'Business' || contentRegex.test(q.text)
  ).length;
  const contentPersonalTasksCount = personalTasks.filter(
    (t) => t.completed && contentRegex.test(`${t.title || ''} ${t.category || ''}`)
  ).length;

  const contentCompletedCount = Math.max(
    creatorMissionCount,
    businessTasksTotal + contentQuestsCount + contentPersonalTasksCount
  );
  const hasContentMilestone =
    contentCompletedCount >= 1 ||
    businessLogs.some((b) => (Number(b.deepWorkHours) || 0) > 0 || (Number(b.completedTasksCount) || 0) > 0);

  // Boss victories (#008, #046, #059, #075, #087, #092)
  const bossVictoryKeys = new Set<string>();
  for (const c of crateClaims) {
    if (c && typeof c.claimKey === 'string' && c.claimKey.startsWith('legendary_boss_')) {
      bossVictoryKeys.add(c.claimKey);
    }
  }
  if (state.bossBattle?.completed) {
    const currentBossKey = `legendary_boss_${state.bossBattle.weekStartDate || todayStr.slice(0, 7)}`;
    bossVictoryKeys.add(currentBossKey);
  }
  const completedMissionBosses = missions.filter((m) => Boolean(m.bossBattle?.completed)).length;
  const totalBossVictories = bossVictoryKeys.size + completedMissionBosses;

  // Life Calendar & Reflections (#020, #055)
  const reflectionDateKeys = new Set<string>();
  for (const [d, txt] of Object.entries(state.lifeReflections || {})) {
    if (typeof txt === 'string' && txt.trim().length > 0) reflectionDateKeys.add(d);
  }
  for (const [d, arch] of archiveEntries) {
    if (typeof arch?.reflection === 'string' && arch.reflection.trim().length > 0) {
      reflectionDateKeys.add(d);
    }
  }
  for (const r of journeyReflections) {
    if (r?.date) reflectionDateKeys.add(r.date);
  }
  const lifeReflectionCount = reflectionDateKeys.size;
  const birthDate = state.lifeCalendarSettings?.birthDate || state.character?.birthDate || '';
  const hasConfiguredLifeCalendar =
    typeof birthDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(birthDate.trim());

  // Supply Caches (#024, #057)
  const openedCratesCount = crateHistory.length;
  const hasOpenedEpicOrLegendaryCrate = crateHistory.some(
    (r) => r.crateId === 'chest_epic' || r.crateId === 'chest_legendary'
  );

  // Vault Themes & Cosmetics (#029, #039, #069-#073)
  const themeMode = state.settings?.themeMode;
  const unlockedThemes = Array.isArray(state.character?.unlockedThemes)
    ? state.character.unlockedThemes
    : [];
  const hasPremiumThemeUnlockedOrEquipped =
    (Boolean(themeMode) && !STANDARD_FREE_THEMES.includes(themeMode as ThemeMode)) ||
    unlockedThemes.some((t) => Boolean(t) && !STANDARD_FREE_THEMES.includes(t as ThemeMode));

  return {
    level,
    coins,
    lifetimeCoins,
    maxStreak,
    totalWorkouts,
    totalPushups,
    totalPullups,
    totalSquats,
    totalKm,
    totalCalories,
    totalLearningMinutes,
    totalStudyAndFocusMinutes,
    totalStudyAndFocusHours,
    totalStudySessions,
    maxSingleDayDeepWorkHours,
    hasTimedFocus25Plus,
    hasMidnightSession,
    hasDawnSessionOrTahajjud,
    hasFajrLogged,
    hasFullFivePrayersDay,
    longestFivePrayerStreak,
    quranDays,
    adhkarDays,
    hasFridayWorship,
    hasCompletedQuest,
    hasClearedAllBeforeEvening,
    hasCompletedLowEnergyQuest,
    hasRecoveryHabit,
    hasContentMilestone,
    contentCompletedCount,
    hasPracticeExam,
    physicsSessions,
    chemistrySessions,
    mathSessions,
    totalBossVictories,
    lifeReflectionCount,
    hasConfiguredLifeCalendar,
    openedCratesCount,
    hasOpenedEpicOrLegendaryCrate,
    founderClaimed: Boolean(state.founderClaimed),
    equippedFrame: state.character?.equippedFrame,
    themeMode,
    hasPremiumThemeUnlockedOrEquipped
  };
}

function checkFragmentCondition(
  fragNumber: number,
  m: FragmentMetrics,
  discoveredCount: number
): boolean {
  switch (fragNumber) {
    case 1: return m.founderClaimed;
    case 2: return m.totalWorkouts >= 1;
    case 3: return m.hasCompletedQuest;
    case 4: return m.hasFajrLogged;
    case 5: return m.hasTimedFocus25Plus;
    case 6: return m.totalPushups >= 100;
    case 7: return m.maxStreak >= 7;
    case 8: return m.totalBossVictories >= 1;
    case 9: return m.hasFullFivePrayersDay;
    case 10: return m.totalStudyAndFocusMinutes >= 100;
    case 11: return m.hasMidnightSession;
    case 12: return m.totalStudyAndFocusMinutes >= 500;
    case 13: return m.lifetimeCoins >= 1000;
    case 14: return m.maxStreak >= 14;
    case 15: return m.totalKm >= 10;
    case 16: return m.quranDays >= 7;
    case 17: return m.maxSingleDayDeepWorkHours >= 4;
    case 18: return m.level >= 10;
    case 19: return m.hasRecoveryHabit;
    case 20: return m.hasConfiguredLifeCalendar;
    case 21: return m.totalSquats >= 100;
    case 22: return m.hasFridayWorship;
    case 23: return m.hasContentMilestone;
    case 24: return m.openedCratesCount >= 1;
    case 25: return m.maxStreak >= 25;
    case 26: return m.totalPullups >= 50;
    case 27: return m.totalStudySessions >= 10;
    case 28: return m.hasDawnSessionOrTahajjud;
    case 29: return m.hasPremiumThemeUnlockedOrEquipped;
    case 30: return m.maxStreak >= 30;
    case 31: return m.totalCalories >= 3000;
    case 32: return m.totalWorkouts >= 50;
    case 33: return m.totalStudyAndFocusHours >= 100;
    case 34: return m.lifetimeCoins >= 5000;
    case 35: return m.level >= 20;
    case 36: return m.adhkarDays >= 14;
    case 37: return m.totalKm >= 42;
    case 38: return m.hasClearedAllBeforeEvening;
    case 39: return Boolean(m.equippedFrame && m.equippedFrame !== 'frame_default');
    case 40: return m.hasCompletedLowEnergyQuest;
    case 41: return m.physicsSessions >= 10;
    case 42: return m.chemistrySessions >= 10;
    case 43: return m.mathSessions >= 10;
    case 44: return m.totalPushups >= 500;
    case 45: return m.maxStreak >= 45;
    case 46: return m.totalBossVictories >= 2;
    case 47: return m.contentCompletedCount >= 5;
    case 48: return m.longestFivePrayerStreak >= 30;
    case 49: return m.totalPullups >= 200;
    case 50: return discoveredCount >= 49;
    case 51: return m.level >= 40;
    case 52: return m.maxStreak >= 60;
    case 53: return m.totalWorkouts >= 100;
    case 54: return m.totalPushups >= 1000;
    case 55: return m.lifeReflectionCount >= 10;
    case 56: return m.totalKm >= 100;
    case 57: return m.hasOpenedEpicOrLegendaryCrate;
    case 58: return m.hasPracticeExam;
    case 59: return m.totalBossVictories >= 5;
    case 60: return m.maxStreak >= 75;
    case 61: return m.quranDays >= 30;
    case 62: return m.lifetimeCoins >= 10000;
    case 63: return m.level >= 50;
    case 64: return m.maxStreak >= 90;
    case 65: return m.totalCalories >= 10000;
    case 66: return m.totalPullups >= 500;
    case 67: return m.physicsSessions >= 20 && m.chemistrySessions >= 20 && m.mathSessions >= 20;
    case 68: return m.totalStudyAndFocusHours >= 1000;
    case 69: return m.themeMode === 'emerald-matrix';
    case 70: return m.themeMode === 'crimson-protocol' || m.equippedFrame === 'frame_crimson_knight';
    case 71: return m.themeMode === 'gold-commander' || m.equippedFrame === 'frame_commander';
    case 72: return m.themeMode === 'arctic-ghost';
    case 73: return m.themeMode === 'obsidian-elite';
    case 74: return m.maxStreak >= 100;
    case 75: return m.totalBossVictories >= 10;
    case 76: return m.level >= 70;
    case 77: return m.totalPushups >= 2500;
    case 78: return m.totalKm >= 250;
    case 79: return m.maxStreak >= 120;
    case 80: return discoveredCount >= 79;
    case 81: return m.maxStreak >= 150;
    case 82: return m.totalWorkouts >= 200;
    case 83: return m.level >= 85;
    case 84: return m.totalPushups >= 5000;
    case 85: return m.totalPullups >= 1000;
    case 86: return m.totalKm >= 500;
    case 87: return m.totalBossVictories >= 20;
    case 88: return m.maxStreak >= 180;
    case 89: return m.level >= 100;
    case 90: return discoveredCount >= 89;
    case 91: return m.maxStreak >= 200;
    case 92: return m.totalBossVictories >= 30;
    case 93: return m.totalPushups >= 10000;
    case 94: return m.totalKm >= 1000;
    case 95: return m.level >= 120;
    case 96: return m.maxStreak >= 250;
    case 97: return m.level >= 140;
    case 98: return m.maxStreak >= 300;
    case 99: return m.maxStreak >= 365;
    case 100: return discoveredCount >= 99;
    default: return false;
  }
}

/**
 * Returns live real-data progress toward any fragment so the "Inspect Hint" modal shows
 * concrete progress (e.g., "42 / 100 pushups") alongside the decryption clue.
 */
export function getFragmentProgressInfo(
  state: AppState | undefined,
  fragNumber: number
): FragmentProgressInfo | null {
  if (!state) return null;
  const m = computeFragmentMetrics(state);
  const stats = getSystemFragmentStats(state.systemFragments);

  const make = (current: number, target: number, unit: string): FragmentProgressInfo => {
    const safeCurrent = Math.max(0, Math.min(target, Math.round(current * 10) / 10));
    const percent = target > 0 ? Math.min(100, Math.round((safeCurrent / target) * 100)) : 0;
    return {
      current: safeCurrent,
      target,
      unit,
      percent,
      label: `${safeCurrent.toLocaleString()} / ${target.toLocaleString()} ${unit}`
    };
  };

  switch (fragNumber) {
    case 2: return make(m.totalWorkouts, 1, 'workout');
    case 5: return make(m.totalStudyAndFocusMinutes, 25, 'min');
    case 6: return make(m.totalPushups, 100, 'pushups');
    case 7: return make(m.maxStreak, 7, 'days');
    case 8: return make(m.totalBossVictories, 1, 'boss');
    case 10: return make(m.totalStudyAndFocusMinutes, 100, 'min');
    case 12: return make(m.totalStudyAndFocusMinutes, 500, 'min');
    case 13: return make(m.lifetimeCoins, 1000, 'coins');
    case 14: return make(m.maxStreak, 14, 'days');
    case 15: return make(m.totalKm, 10, 'km');
    case 16: return make(m.quranDays, 7, 'days');
    case 17: return make(m.maxSingleDayDeepWorkHours, 4, 'hrs/day');
    case 18: return make(m.level, 10, 'level');
    case 21: return make(m.totalSquats, 100, 'squats');
    case 24: return make(m.openedCratesCount, 1, 'crate');
    case 25: return make(m.maxStreak, 25, 'days');
    case 26: return make(m.totalPullups, 50, 'pullups');
    case 27: return make(m.totalStudySessions, 10, 'sessions');
    case 30: return make(m.maxStreak, 30, 'days');
    case 31: return make(m.totalCalories, 3000, 'kcal');
    case 32: return make(m.totalWorkouts, 50, 'workouts');
    case 33: return make(Math.floor(m.totalStudyAndFocusHours), 100, 'hrs');
    case 34: return make(m.lifetimeCoins, 5000, 'coins');
    case 35: return make(m.level, 20, 'level');
    case 36: return make(m.adhkarDays, 14, 'days');
    case 37: return make(m.totalKm, 42, 'km');
    case 41: return make(m.physicsSessions, 10, 'sessions');
    case 42: return make(m.chemistrySessions, 10, 'sessions');
    case 43: return make(m.mathSessions, 10, 'sessions');
    case 44: return make(m.totalPushups, 500, 'pushups');
    case 45: return make(m.maxStreak, 45, 'days');
    case 46: return make(m.totalBossVictories, 2, 'bosses');
    case 47: return make(m.contentCompletedCount, 5, 'tasks');
    case 48: return make(m.longestFivePrayerStreak, 30, 'days');
    case 49: return make(m.totalPullups, 200, 'pullups');
    case 50: return make(stats.foundCount, 50, 'fragments');
    case 51: return make(m.level, 40, 'level');
    case 52: return make(m.maxStreak, 60, 'days');
    case 53: return make(m.totalWorkouts, 100, 'workouts');
    case 54: return make(m.totalPushups, 1000, 'pushups');
    case 55: return make(m.lifeReflectionCount, 10, 'reflections');
    case 56: return make(m.totalKm, 100, 'km');
    case 59: return make(m.totalBossVictories, 5, 'bosses');
    case 60: return make(m.maxStreak, 75, 'days');
    case 61: return make(m.quranDays, 30, 'days');
    case 62: return make(m.lifetimeCoins, 10000, 'coins');
    case 63: return make(m.level, 50, 'level');
    case 64: return make(m.maxStreak, 90, 'days');
    case 65: return make(m.totalCalories, 10000, 'kcal');
    case 66: return make(m.totalPullups, 500, 'pullups');
    case 67: {
      const done = Math.min(20, m.physicsSessions) + Math.min(20, m.chemistrySessions) + Math.min(20, m.mathSessions);
      return make(done, 60, 'STEM sessions');
    }
    case 68: return make(Math.floor(m.totalStudyAndFocusHours), 1000, 'hrs');
    case 74: return make(m.maxStreak, 100, 'days');
    case 75: return make(m.totalBossVictories, 10, 'bosses');
    case 76: return make(m.level, 70, 'level');
    case 77: return make(m.totalPushups, 2500, 'pushups');
    case 78: return make(m.totalKm, 250, 'km');
    case 79: return make(m.maxStreak, 120, 'days');
    case 80: return make(stats.foundCount, 80, 'fragments');
    case 81: return make(m.maxStreak, 150, 'days');
    case 82: return make(m.totalWorkouts, 200, 'workouts');
    case 83: return make(m.level, 85, 'level');
    case 84: return make(m.totalPushups, 5000, 'pushups');
    case 85: return make(m.totalPullups, 1000, 'pullups');
    case 86: return make(m.totalKm, 500, 'km');
    case 87: return make(m.totalBossVictories, 20, 'bosses');
    case 88: return make(m.maxStreak, 180, 'days');
    case 89: return make(m.level, 100, 'level');
    case 90: return make(stats.foundCount, 90, 'fragments');
    case 91: return make(m.maxStreak, 200, 'days');
    case 92: return make(m.totalBossVictories, 30, 'bosses');
    case 93: return make(m.totalPushups, 10000, 'pushups');
    case 94: return make(m.totalKm, 1000, 'km');
    case 95: return make(m.level, 120, 'level');
    case 96: return make(m.maxStreak, 250, 'days');
    case 97: return make(m.level, 140, 'level');
    case 98: return make(m.maxStreak, 300, 'days');
    case 99: return make(m.maxStreak, 365, 'days');
    case 100: return make(stats.foundCount, 99, 'fragments');
    default: return null;
  }
}

export function getCanonicalFragmentByNumber(num: number): SystemFragment | undefined {
  return CANONICAL_BY_NUMBER.get(num);
}

/**
 * Evaluates all 100 System Fragments against real user state.
 * - Preserves every already-discovered fragment monotonically (never re-locks).
 * - Unlocks each newly satisfied fragment once with the user's local date (YYYY-MM-DD).
 * - Runs a follow-up pass for collection milestones (#50, #80, #90, #100) so crossing thresholds unlocks immediately.
 */
export function evaluateSystemFragments(
  state: AppState,
  now: Date = new Date()
): {
  newlyDiscovered: SystemFragment[];
  updatedFragments: SystemFragment[];
} {
  const currentFragments = normalizeSystemFragments(state.systemFragments);
  const todayStr = getLocalTodayDateKey(now);
  const metrics = computeFragmentMetrics(state, now);
  const newlyDiscovered: SystemFragment[] = [];

  const metaNumbers = new Set([50, 80, 90, 100]);

  // Pass 1: evaluate all non-meta fragments
  let working = currentFragments.map((frag) => {
    if (isFragmentDiscovered(frag)) return frag;
    if (metaNumbers.has(frag.number)) return frag;

    if (checkFragmentCondition(frag.number, metrics, 0)) {
      const unlockedFrag: SystemFragment = {
        ...frag,
        discoveryDate: todayStr
      };
      newlyDiscovered.push(unlockedFrag);
      return unlockedFrag;
    }

    return frag;
  });

  // Pass 2+: evaluate collection-count meta fragments (#50, #80, #90, #100) until fixed point
  let changed = true;
  while (changed) {
    changed = false;
    const discoveredCount = working.filter((f) => isFragmentDiscovered(f)).length;
    working = working.map((frag) => {
      if (isFragmentDiscovered(frag) || !metaNumbers.has(frag.number)) return frag;
      if (checkFragmentCondition(frag.number, metrics, discoveredCount)) {
        const unlockedFrag: SystemFragment = {
          ...frag,
          discoveryDate: todayStr
        };
        newlyDiscovered.push(unlockedFrag);
        changed = true;
        return unlockedFrag;
      }
      return frag;
    });
  }

  return {
    newlyDiscovered,
    updatedFragments: working
  };
}
