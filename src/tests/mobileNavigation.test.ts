import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  MOBILE_PRIMARY_TABS,
  NAV_GROUPS,
  VALID_NAV_TAB_IDS,
  resolveRestoredActiveTab
} from '../App';

function runTests() {
  // 1. Mobile bottom navigation order: Overview, Guilds, Quests, Focus Command (+ Commands 5th button)
  assert.deepEqual(
    MOBILE_PRIMARY_TABS.map((t) => ({ id: t.id, label: t.label })),
    [
      { id: 'dashboard', label: 'Overview' },
      { id: 'guilds', label: 'Guilds' },
      { id: 'quests', label: 'Quests' },
      { id: 'focus', label: 'Focus Command' }
    ],
    'MOBILE_PRIMARY_TABS must match the restructured order: Overview, Guilds, Quests, Focus Command'
  );

  // Ensure every mobile tab has a valid Lucide icon component and points to an existing route
  for (const tab of MOBILE_PRIMARY_TABS) {
    assert.ok(tab.icon, `Mobile tab ${tab.label} must have an icon`);
    assert.equal(VALID_NAV_TAB_IDS.has(tab.id), true, `Mobile tab ${tab.id} must map to an existing route`);
  }

  // 2. Desktop sidebar navigation (NAV_GROUPS) must remain unchanged
  assert.deepEqual(
    NAV_GROUPS.map((g) => ({
      section: g.section,
      items: g.items.map((i) => ({ id: i.id, label: i.label }))
    })),
    [
      {
        section: 'Command',
        items: [
          { id: 'dashboard', label: 'Overview' },
          { id: 'journey', label: 'My Journey' },
          { id: 'goals', label: 'Manage Goals' },
          { id: 'quests', label: 'Daily Quests' },
          { id: 'focus', label: 'Focus Command' }
        ]
      },
      {
        section: 'Progression',
        items: [
          { id: 'stats', label: 'Attributes' },
          { id: 'legacy-tree', label: 'Legacy Tree' },
          { id: 'achievements', label: 'Achievements' },
          { id: 'analytics', label: 'Analytics' }
        ]
      },
      {
        section: 'Chronicle',
        items: [
          { id: 'life-calendar', label: 'Life Calendar' },
          { id: 'calendar', label: 'Consistency Map' },
          { id: 'trackers', label: 'Activity Logs' }
        ]
      },
      {
        section: 'Network & Vault',
        items: [
          { id: 'guilds', label: 'Guilds' },
          { id: 'inventory', label: 'Vault & Armory' }
        ]
      },
      {
        section: 'System',
        items: [
          { id: 'settings', label: 'Settings' }
        ]
      }
    ],
    'Desktop sidebar NAV_GROUPS must remain completely unchanged and retain My Journey and Vault & Armory'
  );

  // 3. Browser refresh tab restoration preserves Guilds, Focus Command, and all existing tabs safely
  assert.equal(resolveRestoredActiveTab('guilds'), 'guilds');
  assert.equal(resolveRestoredActiveTab('focus'), 'focus');
  assert.equal(resolveRestoredActiveTab('quests'), 'quests');
  assert.equal(resolveRestoredActiveTab('dashboard'), 'dashboard');
  assert.equal(resolveRestoredActiveTab('journey'), 'journey');
  assert.equal(resolveRestoredActiveTab('inventory'), 'inventory');
  assert.equal(resolveRestoredActiveTab('non-existent-tab'), 'dashboard');
  assert.equal(resolveRestoredActiveTab(null), 'dashboard');
  assert.equal(resolveRestoredActiveTab(undefined), 'dashboard');

  // 4. Verify App.tsx mounts existing GuildHubView & FocusMode directly without duplicate routes
  const appSource = fs.readFileSync('src/App.tsx', 'utf8');
  assert.equal(appSource.includes("activeTab === 'guilds'"), true, 'Guilds route must stay wired');
  assert.equal(appSource.includes('<GuildHubView'), true, 'Guilds route must render existing GuildHubView');
  assert.equal(appSource.includes("activeTab === 'focus'"), true, 'Focus Command route must stay wired');
  assert.equal(appSource.includes('<FocusMode'), true, 'Focus Command route must render existing FocusMode');
  assert.equal(appSource.includes("activeTab === 'journey'"), true, 'Journey route must remain intact');
  assert.equal(appSource.includes("activeTab === 'inventory'"), true, 'Vault & Armory route must remain intact');
  assert.equal(appSource.includes('aria-label="Mobile navigation"'), true, 'Mobile bottom navigation dock present');
  assert.equal(appSource.includes('Commands'), true, '5th mobile navigation item Commands present');

  console.log('ALL MOBILE NAVIGATION TESTS PASSED');
}

runTests();
