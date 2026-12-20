// pixmint code — 作品をサーバーのヘッドレス Chrome で実際に描いて、一覧用の PNG を撮る。
// - 外への通信はすべて止める（CSP と、ページの最初の読み込み以外のリクエストを全部断る）
// - 描かせるのは数秒だけ。撮れなかったら null を返し、呼び出し側は seed の模様のカードに戻す
// 本番（Vercel）は @sparticuz/chromium、手元は Mac の Google Chrome を使う
import { safeHtml } from './codeHtml';

const LOCAL_CHROME = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const WAIT_MS = 2500;

export async function shoot(html: string, size = 800): Promise<Uint8Array | null> {
  const puppeteer = (await import('puppeteer-core')).default;
  let browser: Awaited<ReturnType<typeof puppeteer.launch>> | null = null;
  try {
    if (process.env.VERCEL) {
      const chromium = (await import('@sparticuz/chromium')).default;
      browser = await puppeteer.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true });
    } else {
      browser = await puppeteer.launch({ executablePath: LOCAL_CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
    }
    const page = await browser.newPage();
    await page.setViewport({ width: size, height: size, deviceScaleFactor: 1 });
    await page.setJavaScriptEnabled(true);
    await page.setRequestInterception(true);
    page.on('request', (r) => {
      const u = r.url();
      if (u.startsWith('data:') || u.startsWith('blob:') || u === 'about:blank') r.continue();
      else r.abort();
    });
    await page.setContent(safeHtml(html), { waitUntil: 'load', timeout: 8000 });
    await new Promise((r) => setTimeout(r, WAIT_MS));
    const png = await page.screenshot({ type: 'png', clip: { x: 0, y: 0, width: size, height: size } });
    return new Uint8Array(png);
  } catch (err) {
    console.error('codeShot failed:', err instanceof Error ? err.message : err);
    return null;
  } finally {
    await browser?.close().catch(() => {});
  }
}
