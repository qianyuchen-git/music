import { _electron as electron, expect } from '@playwright/test';
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const profile = await mkdtemp(join(tmpdir(), 'eml-desktop-'));
const env = { ...process.env, EML_TEST_USER_DATA: profile };
delete env.ELECTRON_RUN_AS_NODE;
let app;
const errors = [];
async function launch() {
  console.log('Launching isolated Electron desktop…');
  app = await electron.launch({ executablePath: process.env.EML_EXECUTABLE, args: process.env.EML_EXECUTABLE ? [] : [root], env, timeout: 60000 });
  await app.context().setOffline(true);
  app.process().stderr?.on('data', data => console.error('Electron:', data.toString().trim()));
  app.process().on('exit', (code, signal) => console.log('Electron exited:', code, signal));
  const page = await app.firstWindow();
  page.setDefaultTimeout(15000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', entry => { if (entry.type() === 'error') console.error('Renderer:', entry.text()); });
  await page.waitForURL('**/index.html', { waitUntil: 'domcontentloaded' });
  // Inspect the real Web Audio output, not a mock or a "playing" label.
  await page.addInitScript(() => {
    window.__audioPeak = 0;
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (...args) {
      const result = connect.apply(this, args);
      if (args[0] instanceof AudioDestinationNode) {
        const analyser = this.context.createAnalyser(); analyser.fftSize = 2048;
        connect.call(this, analyser);
        const data = new Float32Array(analyser.fftSize);
        setInterval(() => { analyser.getFloatTimeDomainData(data); for (const value of data) window.__audioPeak = Math.max(window.__audioPeak, Math.abs(value)); }, 20);
      }
      return result;
    };
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: '找到你的节拍', level: 1, exact: true })).toBeVisible();
  expect(await page.locator('html').getAttribute('lang')).toBe('zh-CN');
  await expect(page).toHaveTitle('电子音乐实验室 · Electronic Music Lab');
  expect(await app.evaluate(({ Menu }) => Menu.getApplicationMenu().items.map(item => item.label))).toEqual(['文件', '编辑', '视图', '窗口']);
  console.log('Desktop renderer loaded.');
  return page;
}
async function listenAndCheck(page) {
  await page.getByRole('button', { name: /聆听示范/ }).click();
  await expect(page.getByText('✓ 已听完示范', { exact: true })).toBeVisible({ timeout: 10000 });
}
async function playAndCheck(page) {
  console.log('Playing edited loop…');
  await page.getByRole('button', { name: '播放循环', exact: true }).click();
  await expect(page.getByText('你的循环已播放完整一小节', { exact: false })).toBeVisible({ timeout: 10000 });
  console.log('Edited loop completed a bar; stopping…');
  await page.getByRole('button', { name: '停止播放', exact: true }).click();
  await page.getByRole('button', { name: '检查挑战', exact: true }).click();
  await expect(page.getByText('太棒了，这是你的律动！', { exact: true })).toBeVisible();
}
try {
  let page = await launch();
  await mkdir(join(root, 'test-results'), { recursive: true });
  await page.screenshot({ path: join(root, 'test-results', 'course.png') });
  const security = await app.evaluate(({ BrowserWindow }) => {
    const prefs = BrowserWindow.getAllWindows()[0].webContents.getLastWebPreferences();
    return { isolation: prefs.contextIsolation, node: prefs.nodeIntegration, sandbox: prefs.sandbox };
  });
  expect(security).toEqual({ isolation: true, node: false, sandbox: true });
  expect(await page.evaluate(() => typeof window.require)).toBe('undefined');
  expect(await page.evaluate(() => Object.keys(window.lab).sort())).toEqual(['deleteProject', 'load', 'renameProject', 'saveDraft', 'saveProgress', 'saveProject', 'saveSettings'].sort());
  await expect(page.getByRole('button', { name: '2. 打好节奏基础，未解锁', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: '设置', exact: true }).click();
  await expect(page.getByRole('heading', { name: '键盘快捷键', exact: true })).toBeVisible();
  await expect(page.getByRole('slider', { name: '主音量', exact: true })).toHaveValue('-6');
  await page.getByRole('button', { name: '学习', exact: true }).click();
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(900, 680));
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: join(root, 'test-results', 'course-zh-small.png') });
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(1380, 900));
  await page.getByRole('button', { name: /开始第一节课/ }).click();
  await page.screenshot({ path: join(root, 'test-results', 'lesson-zh.png'), fullPage: true });
  await page.getByRole('button', { name: '检查挑战', exact: true }).click();
  await expect(page.getByText('请先完整听完示范。', { exact: true })).toBeVisible();
  for (let id = 1; id <= 5; id++) {
    console.log(`Exercising lesson ${id}…`);
    await listenAndCheck(page);
    if (id === 1 || id === 2) {
      await page.getByRole('spinbutton', { name: '速度 BPM', exact: true }).fill(id === 1 ? '100' : '120');
      for (const step of [1, 5, 9, 13]) await page.getByRole('button', { name: `底鼓第 ${step} 步`, exact: true }).click();
    }
    if (id === 3) for (const step of [5, 13]) await page.getByRole('button', { name: `拍手第 ${step} 步`, exact: true }).click();
    if (id === 4) for (const step of [3, 7, 11, 15]) await page.getByRole('button', { name: `闭合踩镲第 ${step} 步`, exact: true }).click();
    if (id === 5) for (const step of [7, 15]) { await page.getByRole('button', { name: `闭合踩镲第 ${step} 步`, exact: true }).click(); await page.getByRole('button', { name: `开放踩镲第 ${step} 步`, exact: true }).click(); }
    await playAndCheck(page);
    await expect.poll(async () => JSON.parse(await readFile(join(profile, 'library.json'), 'utf8')).progress.completed.length).toBe(id);
    if (id < 5) await page.getByRole('button', { name: /下一课/ }).click();
  }
  expect(await page.evaluate(() => window.__audioPeak)).toBeGreaterThan(0.001);
  await page.getByRole('button', { name: /在创作乐园继续/ }).click();
  await page.getByRole('combobox', { name: '贝斯第 1 步', exact: true }).selectOption('C2');
  await page.getByRole('combobox', { name: '贝斯第 7 步', exact: true }).selectOption('G2');
  await page.screenshot({ path: join(root, 'test-results', 'playground.png') });
  await page.getByRole('button', { name: '播放循环', exact: true }).click();
  await expect(page.getByText('循环正在播放', { exact: false })).toBeVisible();
  await page.waitForTimeout(1000);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: '保存项目', exact: true }).click();
  await page.getByRole('textbox', { name: '项目名称', exact: true }).fill('我的浩室循环');
  await page.getByRole('button', { name: '确认', exact: true }).click();
  await expect(page.getByText('项目已保存在本机。', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: '我的项目', exact: true }).click();
  await page.getByRole('button', { name: '重命名', exact: true }).click();
  await page.getByRole('textbox', { name: '项目名称', exact: true }).fill('重命名后的律动');
  await page.getByRole('button', { name: '确认', exact: true }).click();
  await expect(page.getByRole('heading', { name: '重命名后的律动', exact: true })).toBeVisible();
  await page.getByRole('button', { name: '删除', exact: true }).click();
  await page.getByRole('button', { name: '取消', exact: true }).click();
  await expect(page.getByRole('heading', { name: '重命名后的律动', exact: true })).toBeVisible();
  await app.close(); app = undefined;
  page = await launch();
  await expect(page.getByText('已完成 5 / 5', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: '我的项目', exact: true }).click();
  await expect(page.getByRole('heading', { name: '重命名后的律动', exact: true })).toBeVisible();
  await page.getByRole('button', { name: '创作乐园', exact: true }).click();
  await expect(page.getByRole('combobox', { name: '贝斯第 1 步', exact: true })).toHaveValue('C2');
  await expect(page.getByRole('button', { name: '开放踩镲第 15 步', exact: true })).toHaveAttribute('aria-pressed', 'true');
  for (const track of ['底鼓', '拍手', '闭合踩镲', '开放踩镲', '贝斯']) await page.getByRole('button', { name: `${track}静音`, exact: true }).click();
  await page.waitForTimeout(500);
  await page.evaluate(() => { window.__audioPeak = 0; });
  await page.getByRole('button', { name: '播放循环', exact: true }).click();
  await page.waitForTimeout(1000);
  expect(await page.evaluate(() => window.__audioPeak)).toBeLessThan(0.001);
  await page.getByRole('button', { name: '停止播放', exact: true }).click();
  await page.getByRole('button', { name: '贝斯静音', exact: true }).click();
  await page.evaluate(() => { window.__audioPeak = 0; });
  await page.getByRole('button', { name: '播放循环', exact: true }).click();
  await expect.poll(() => page.evaluate(() => window.__audioPeak), { timeout: 5000 }).toBeGreaterThan(0.001);
  await expect.poll(() => page.locator('.step.playhead').count()).toBe(4);
  await page.getByRole('button', { name: '停止播放', exact: true }).click();
  for (const track of ['底鼓', '拍手', '闭合踩镲', '开放踩镲']) await page.getByRole('button', { name: `${track}静音`, exact: true }).click();
  await page.getByRole('button', { name: '我的项目', exact: true }).click();
  await page.getByRole('button', { name: '打开', exact: true }).click();
  await expect(page.getByRole('heading', { name: '替换当前草稿？', exact: true })).toBeVisible();
  await page.getByRole('button', { name: '确认', exact: true }).click();
  await expect(page.getByRole('combobox', { name: '贝斯第 1 步', exact: true })).toHaveValue('C2');
  await expect(page.getByRole('combobox', { name: '贝斯第 7 步', exact: true })).toHaveValue('G2');
  await expect(page.getByRole('button', { name: '开放踩镲第 15 步', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(900, 680));
  await expect(page.getByRole('button', { name: '保存项目', exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.keyboard.press('Control+s');
  await page.screenshot({ path: join(root, 'test-results', 'playground-zh-small.png') });
  await expect(page.getByText('项目已保存在本机。', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: '我的项目', exact: true }).click();
  await page.getByRole('button', { name: '删除', exact: true }).click();
  await page.getByRole('button', { name: '删除项目', exact: true }).click();
  await expect(page.getByRole('heading', { name: '下一个灵感，就在这里。', exact: true })).toBeVisible();
  await page.getByRole('button', { name: '创作乐园', exact: true }).click();
  await page.getByRole('combobox', { name: '贝斯第 16 步', exact: true }).selectOption('Bb2');
  await app.close(); app = undefined;
  page = await launch();
  await page.getByRole('button', { name: '创作乐园', exact: true }).click();
  await expect(page.getByRole('combobox', { name: '贝斯第 16 步', exact: true })).toHaveValue('Bb2');
  expect(errors).toEqual([]);
  console.log('PASS: Windows Electron launch, isolation, actual nonzero audio, five lessons, drum/bass editing, project CRUD, deletion confirmation and restart persistence.');
} catch (error) {
  console.error('Desktop smoke failed:', error);
  if (app) { const page = app.windows()[0]; if (page) await page.screenshot({ path: join(root, 'test-results', 'failure.png'), timeout: 5000 }).catch(screenshotError => console.error(screenshotError.message)); }
  throw error;
} finally {
  if (app) await app.close();
  await rm(profile, { recursive: true, force: true });
}
