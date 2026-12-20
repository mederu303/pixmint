// pixmint code — 作品をサーバーのヘッドレス Chrome で実際に描いて、一覧用の PNG を撮る。
// - 外への通信はすべて止める（CSP と、ページの最初の読み込み以外のリクエストを全部断る）
// - 描かせるのは数秒だけ。撮れなかったら null を返し、呼び出し側は seed の模様のカードに戻す
// 本番（Vercel）は @sparticuz/chromium、手元は Mac の Google Chrome を使う
import { safeHtml } from './codeHtml';

const LOCAL_CHROME = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const WAIT_MS = 2500;

export async function shoot(html: string, size = 800): Promise<Uint8Array | null> {
  // 全体で 40 秒を超えたら諦める（関数の上限 60 秒より前に、代わりのカードを返せるように）
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<null>((r) => { timer = setTimeout(() => { console.error('codeShot: timed out'); r(null); }, 40000); });
  try {
    return await Promise.race([shootInner(html, size), limit]);
  } finally {
    clearTimeout(timer);
  }
}

async function shootInner(html: string, size: number): Promise<Uint8Array | null> {
  const t0 = Date.now();
  const lap = (s: string) => console.log(`codeShot ${s} +${Date.now() - t0}ms`);
  const puppeteer = (await import('puppeteer-core')).default;
  let browser: Awaited<ReturnType<typeof puppeteer.launch>> | null = null;
  try {
    if (process.env.VERCEL) {
      const chromium = (await import('@sparticuz/chromium')).default;
      const exe = await chromium.executablePath();
      lap('exe');
      browser = await puppeteer.launch({ args: chromium.args, executablePath: exe, headless: 'shell', timeout: 20000 });
    } else {
      browser = await puppeteer.launch({ executablePath: LOCAL_CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
    }
    lap('launched');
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
    lap('loaded');
    await new Promise((r) => setTimeout(r, WAIT_MS));
    // 撮る前にアニメーションを止める（GPU なしの Chrome では、描き続けていると撮影が終わらない）
    await page.evaluate(() => {
      const w = window as unknown as { requestAnimationFrame: (cb: FrameRequestCallback) => number };
      w.requestAnimationFrame = () => 0;
      const hi = window.setTimeout(() => {}, 0);
      for (let k = 0; k <= hi; k++) { window.clearTimeout(k); window.clearInterval(k); }
    });
    lap('frozen');
    // いちばん大きいキャンバスが画面をほぼ覆っていれば、その中身をそのまま使う（画面の撮影より確実で速い）
    const fromCanvas = await page.evaluate((sz: number) => {
      let best: HTMLCanvasElement | null = null;
      document.querySelectorAll('canvas').forEach((c) => {
        const r = c.getBoundingClientRect();
        if (r.width * r.height >= sz * sz * 0.8 && (!best || c.width * c.height > best.width * best.height)) best = c;
      });
      if (!best) return null;
      try { return (best as HTMLCanvasElement).toDataURL('image/png'); } catch { return null; }
    }, size);
    if (fromCanvas && fromCanvas.length > 1000) {
      lap('canvas');
      return new Uint8Array(Buffer.from(fromCanvas.split(',')[1], 'base64'));
    }
    const png = await page.screenshot({ type: 'png', clip: { x: 0, y: 0, width: size, height: size }, captureBeyondViewport: false, optimizeForSpeed: true });
    lap('shot');
    return new Uint8Array(png);
  } catch (err) {
    console.error('codeShot failed:', err instanceof Error ? err.message : err);
    return null;
  } finally {
    await browser?.close().catch(() => {});
  }
}
