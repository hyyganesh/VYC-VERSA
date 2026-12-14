import assert from 'node:assert/strict';
import { COLOR_THEMES, COLOR_THEME_LIST, isValidColorTheme } from '../colorThemes';
import { isWithinQuietHours } from '../notifications';
import { isValidNotificationSound } from '../soundEffects';
import { TOOLS_REGISTRY } from '../../registry/toolsRegistry';
import { analyzeTextOffline } from '../../modules/ai/aiTextAnalyzer';
import { detectLanguageOffline, translateText } from '../../modules/ai/aiTranslator';
import { AI_ACTION_REGISTRY, detectNaturalAiAction, executeAiAction, resolveRegisteredTool, validateAiAction } from '../../modules/ai/aiActionExecutor';
import { AI_PROVIDER_MODELS, AIProviderManager, detectProviderFromApiKey } from '../../modules/ai/aiProviders';
import { SentenceSpeechStreamer } from '../../modules/ai/realtimeVoiceService';
import { APP_BUILD_CODE, APP_VERSION } from '../appInfo';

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

  // 7. Vyc Versa 3.0.2 AI Registry, File Integration & Provider Manager
  assert.equal(APP_VERSION, '3.0.2');
  assert.equal(APP_BUILD_CODE, 25);
  assert.ok(AI_ACTION_REGISTRY.length >= 6);
  assert.ok(AI_PROVIDER_MODELS.openai.length >= 2 && AI_PROVIDER_MODELS.gemini.length >= 2);
  const keyEmptyCheck = await AIProviderManager.validateApiKey('openai', '   ');
  assert.equal(keyEmptyCheck.ok, false);

  const findPdf = detectNaturalAiAction('find my latest pdf');
  assert.ok(findPdf && findPdf.kind === 'open_files_filter' && findPdf.payload.fileCategory === 'pdf');
  const dupAct = detectNaturalAiAction('find duplicate files');
  assert.ok(dupAct && dupAct.payload.toolId === 'duplicate-file-finder');
  const telAct = detectNaturalAiAction('translate this document into Telugu');
  assert.ok(telAct && telAct.kind === 'switch_ai_tab' && telAct.payload.targetLang === 'te');
  const orgAct = detectNaturalAiAction('organize my selected documents');
  assert.ok(orgAct && orgAct.requiresConfirmation === true);
  assert.equal(validateAiAction({ id: 'x', kind: 'open_tool', label: 'bad', description: '', requiresConfirmation: false, payload: {} }).valid, false);

  // 8. Dynamic Tool Registry Resolution & Navigation Commands
  const currTool = resolveRegisteredTool('open currency converter');
  assert.ok(currTool && currTool.id === 'currency-converter');
  const qrTool = resolveRegisteredTool('open QR code generator');
  assert.ok(qrTool && qrTool.id === 'qr-code-generator');
  const unitTool = resolveRegisteredTool('open unit converter');
  assert.ok(unitTool && unitTool.id === 'length-converter');

  const backAct = detectNaturalAiAction('go back');
  assert.ok(backAct && backAct.kind === 'go_back');
  const backRes = await executeAiAction(backAct);
  assert.equal(backRes.goBack, true);

  const homeAct = detectNaturalAiAction('navigate to the home screen');
  assert.ok(homeAct && homeAct.kind === 'go_home');
  const listAct = detectNaturalAiAction('show my available tools');
  assert.ok(listAct && listAct.kind === 'list_tools');
  const listRes = await executeAiAction(listAct);
  assert.ok(listRes.ok && listRes.message.includes('tools'));

  const pdfCatAct = detectNaturalAiAction('open PDF tools');
  assert.ok(pdfCatAct && pdfCatAct.kind === 'open_category' && pdfCatAct.payload.categoryId === 'pdf');
  const noteAct = detectNaturalAiAction('create a note Meeting summary');
  assert.ok(noteAct && noteAct.kind === 'create_note' && noteAct.requiresConfirmation);
  const txtAct = detectNaturalAiAction('create a text file notes');
  assert.ok(txtAct && txtAct.kind === 'create_text_file' && txtAct.payload.fileName === 'notes.txt' && txtAct.requiresConfirmation);

  // 9. Universal BYOK Provider Detection & Realtime Voice Streaming
  assert.equal(detectProviderFromApiKey('AIzaSyTestKey123456'), 'gemini');
  assert.equal(detectProviderFromApiKey('gsk_testGroqKey123456'), 'groq');
  assert.equal(detectProviderFromApiKey('sk-or-v1-testOpenRouter'), 'openrouter');
  assert.equal(detectProviderFromApiKey('sk-ant-api03-testAnthropic'), 'anthropic');
  assert.equal(detectProviderFromApiKey('sk-proj-testOpenAiKey'), 'openai');
  assert.equal(detectProviderFromApiKey('custom-endpoint-key-123'), 'custom-openai');
  assert.ok(AI_PROVIDER_MODELS.groq.length > 0);
  const speechStreamer = new SentenceSpeechStreamer({ lang: 'en-US', rate: 1.0 });
  assert.equal(typeof speechStreamer.pushPartialText, 'function');
  assert.equal(typeof speechStreamer.finish, 'function');
  assert.equal(typeof speechStreamer.cancel, 'function');

  console.log('v3Upgrades.test.ts: ALL PASSED');
}

void runV3UpgradeTests();
