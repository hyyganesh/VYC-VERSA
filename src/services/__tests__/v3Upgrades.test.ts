import assert from 'node:assert/strict';
import { COLOR_THEMES, COLOR_THEME_LIST, isValidColorTheme } from '../colorThemes';
import { isWithinQuietHours } from '../notifications';
import { isValidNotificationSound } from '../soundEffects';
import { TOOLS_REGISTRY } from '../../registry/toolsRegistry';
import { analyzeTextOffline } from '../../modules/ai/aiTextAnalyzer';
import { detectLanguageOffline, translateText } from '../../modules/ai/aiTranslator';
import { detectNaturalAiAction, executeAiAction } from '../../modules/ai/aiActionExecutor';

async function runV3UpgradeTests() {
  // 1. Themes: Ocean Mist, Dusty Rose, Amber Spatial
  assert.equal(isValidColorTheme('ocean-mist'), true);
  assert.equal(isValidColorTheme('dusty-rose'), true);
  assert.equal(isValidColorTheme('amber-spatial'), true);
  assert.ok(COLOR_THEME_LIST.some((t) => t.id === 'ocean-mist'));
  assert.ok(COLOR_THEME_LIST.some((t) => t.id === 'dusty-rose'));
  assert.ok(COLOR_THEME_LIST.some((t) => t.id === 'amber-spatial'));
  assert.equal(COLOR_THEMES['ocean-mist'].mainBg, '#2F4550');
  assert.equal(COLOR_THEMES['dusty-rose'].mainBg, '#3C2F3A');

  // 2. Registry includes new Phone & App File Manager without losing existing tools
  assert.ok(TOOLS_REGISTRY.length >= 135, `Expected >= 135 tools, got ${TOOLS_REGISTRY.length}`);
  assert.ok(TOOLS_REGISTRY.some((t) => t.id === 'phone-file-manager'));
  assert.ok(TOOLS_REGISTRY.some((t) => t.id === 'vyc-ai-assistant'));
  assert.ok(TOOLS_REGISTRY.some((t) => t.id === 'document-center'));

  // 3. Offline AI Text Analyzer
  const sample =
    'Vyc Versa helps organize tasks, notes, and PDF documents offline. Contact vycversa07@gmail.com for support on https://vycversa.vercel.app.';
  const analysis = analyzeTextOffline(sample, 'summary');
  assert.ok(analysis.offlineUsed);
  assert.ok(analysis.summary.length > 0);
  assert.ok(analysis.entities.emails.includes('vycversa07@gmail.com'));
  assert.ok(analysis.entities.urls.length >= 1);
  assert.ok(analysis.keyPoints.length > 0);

  // 4. Offline Language Detection & Honest Offline Translation Refusal
  assert.equal(detectLanguageOffline('नमस्ते दुनिया'), 'hi');
  assert.equal(detectLanguageOffline('Hello world, how are you?'), 'en');
  const offlineTrans = await translateText({
    text: 'Hello world',
    sourceLang: 'en',
    targetLang: 'es',
    isOnline: false,
  });
  assert.equal(offlineTrans.ok, false);
  assert.ok((offlineTrans.error || '').toLowerCase().includes('internet') || (offlineTrans.error || '').toLowerCase().includes('offline'));

  // 5. Smart Notification Quiet Hours & Custom Audio Sound ID
  assert.equal(isValidNotificationSound('custom'), true);
  const lateNight = new Date(2026, 11, 11, 23, 30, 0);
  const noon = new Date(2026, 11, 11, 12, 0, 0);
  assert.equal(
    isWithinQuietHours(
      { outsideAppEnabled: true, dailyReminderEnabled: false, quietHoursEnabled: true, quietHoursStart: '22:00', quietHoursEnd: '07:00' },
      lateNight
    ),
    true
  );
  assert.equal(
    isWithinQuietHours(
      { outsideAppEnabled: true, dailyReminderEnabled: false, quietHoursEnabled: true, quietHoursStart: '22:00', quietHoursEnd: '07:00' },
      noon
    ),
    false
  );

  // 6. AI Natural-Language Action System
  const calcAct = detectNaturalAiAction('open calculator');
  assert.ok(calcAct && calcAct.kind === 'open_tool' && calcAct.payload.toolId === 'standard-calculator' && !calcAct.requiresConfirmation);
  const calcRes = await executeAiAction(calcAct);
  assert.equal(calcRes.ok, true);
  assert.equal(calcRes.openToolId, 'standard-calculator');

  const pdfAct = detectNaturalAiAction('convert this pdf into images');
  assert.ok(pdfAct && pdfAct.payload.toolId === 'pdf-to-images');

  const remAct = detectNaturalAiAction('create a reminder buy milk');
  assert.ok(remAct && remAct.kind === 'create_reminder' && remAct.requiresConfirmation === true);

  const themeAct = detectNaturalAiAction('change application theme to dark');
  assert.ok(themeAct && themeAct.kind === 'change_theme' && themeAct.payload.themeMode === 'dark' && themeAct.requiresConfirmation);

  const timerAct = detectNaturalAiAction('start a 10 min timer');
  assert.ok(timerAct && timerAct.kind === 'start_timer' && timerAct.payload.timerMinutes === 10 && timerAct.requiresConfirmation);

  console.log('v3Upgrades.test.ts: ALL PASSED');
}

void runV3UpgradeTests();
