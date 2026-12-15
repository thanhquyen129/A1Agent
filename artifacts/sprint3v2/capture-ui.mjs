import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const require = createRequire(join(__dirname, 'package.json'));
const { chromium } = require('playwright');

const OUT = __dirname;
mkdirSync(OUT, { recursive: true });
const BASE = process.env.PORTAL_URL ?? 'http://127.0.0.1:4173/';

async function shot(page, name) {
  const path = join(OUT, name);
  await page.screenshot({ path, fullPage: false });
  console.log('saved', path);
}

async function setViewport(page, w, h) {
  await page.setViewportSize({ width: w, height: h });
  await page.waitForTimeout(300);
}

async function ensureLoggedIn(page) {
  const logout = page.getByRole('button', { name: 'Đăng xuất' });
  if (await logout.count()) return;
  await page.getByRole('button', { name: /Đăng nhập bằng Google/i }).click();
  await page.getByRole('button', { name: 'Đăng xuất' }).waitFor({ timeout: 10_000 });
}

async function ensureLoggedOut(page) {
  const logout = page.getByRole('button', { name: 'Đăng xuất' });
  if (await logout.count()) {
    await logout.click();
    await page.getByRole('button', { name: /Đăng nhập bằng Google/i }).waitFor({ timeout: 10_000 });
  }
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  await page.goto(BASE, { waitUntil: 'networkidle' });

  // LOGIN @ both resolutions
  await ensureLoggedOut(page);
  await setViewport(page, 1366, 768);
  await shot(page, 'ui-login-1366x768.png');
  await setViewport(page, 1920, 1080);
  await shot(page, 'ui-login-1920x1080.png');

  // DASHBOARD
  await ensureLoggedIn(page);
  await setViewport(page, 1366, 768);
  await shot(page, 'ui-dashboard-1366x768.png');
  await setViewport(page, 1920, 1080);
  await shot(page, 'ui-dashboard-1920x1080.png');

  // EDIT MODAL
  await setViewport(page, 1366, 768);
  await page.getByRole('button', { name: 'Sửa' }).first().click();
  await page.getByRole('heading', { name: /Sửa vận đơn/i }).waitFor({ timeout: 5000 });
  await page.waitForTimeout(400);
  await shot(page, 'ui-modal-edit-1366x768.png');
  await setViewport(page, 1920, 1080);
  await shot(page, 'ui-modal-edit-1920x1080.png');
  await page.getByRole('button', { name: 'Đóng' }).click();
  await page.waitForTimeout(300);

  // RAW MESSAGE MODAL
  await setViewport(page, 1366, 768);
  await page.getByRole('button', { name: 'Xem tin gốc' }).first().click();
  await page.waitForTimeout(400);
  await shot(page, 'ui-modal-raw-1366x768.png');
  await setViewport(page, 1920, 1080);
  await shot(page, 'ui-modal-raw-1920x1080.png');
  await page.getByRole('button', { name: 'Đóng' }).click();
  await page.waitForTimeout(300);

  // ADMIN + CR-02
  await page.getByRole('button', { name: 'Quản trị bot' }).click();
  await page.waitForTimeout(500);
  await setViewport(page, 1366, 768);
  await shot(page, 'ui-admin-1366x768.png');
  await setViewport(page, 1920, 1080);
  await shot(page, 'ui-admin-1920x1080.png');

  // CR-01 Template wizard
  await page.getByRole('button', { name: 'Thêm mẫu mới' }).click();
  await page.getByRole('heading', { name: /Thêm mẫu — bước 1\/3/i }).waitFor({ timeout: 5000 });
  await page.waitForTimeout(400);
  await setViewport(page, 1366, 768);
  await shot(page, 'ui-cr01-step1-1366x768.png');
  await setViewport(page, 1920, 1080);
  await shot(page, 'ui-cr01-step1-1920x1080.png');

  await page.getByRole('button', { name: 'Tiếp' }).click();
  await page.waitForTimeout(400);
  await setViewport(page, 1366, 768);
  await shot(page, 'ui-cr01-step2-1366x768.png');
  await setViewport(page, 1920, 1080);
  await shot(page, 'ui-cr01-step2-1920x1080.png');

  await page.getByRole('button', { name: 'Tiếp' }).click();
  await page.waitForTimeout(400);
  await setViewport(page, 1366, 768);
  await shot(page, 'ui-cr01-step3-1366x768.png');
  await setViewport(page, 1920, 1080);
  await shot(page, 'ui-cr01-step3-1920x1080.png');
  // Combined wizard evidence name expected by DoD
  await shot(page, 'ui-cr01-wizard-1366x768.png');
  await setViewport(page, 1920, 1080);
  await shot(page, 'ui-cr01-wizard-1920x1080.png');
  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
