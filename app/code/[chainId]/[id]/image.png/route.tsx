// pixmint code — エディションの一覧用の静止画（tokenURI の image）。
// まずオンチェーンの HTML をヘッドレス Chrome で描いて撮る（lib/codeShot.ts。外への通信は止める）。
// 撮れなかったときは、seed から決まる 16×16 のドット模様にシリーズ名と番号を入れたカードに戻す。
// コードも seed も変わらないので、撮った絵は CDN に長くキャッシュさせる
import { ImageResponse } from 'next/og';
import { codeChain } from '../../../../../lib/chains';
import { readEdition, readHtml, readSeries } from '../../../../../lib/codeRead';
import { shoot } from '../../../../../lib/codeShot';
import { savedShot } from '../../../../../lib/codeShotStore';

export const runtime = 'nodejs';
export const maxDuration = 60;
export const dynamic = 'force-dynamic';

/** seed の 32 バイトを 16×16 のマスに（左右対称。色はシリーズの seed の先頭から） */
function cells(seed: string): string[] {
  const b = (seed.slice(2).match(/../g) ?? []).map((h) => parseInt(h, 16));
  const hue = (b[0] * 360) / 256;
  const out: string[] = [];
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const k = y * 8 + (x < 8 ? x : 15 - x); // 128 ビット分を左右に写す
      const on = (b[(k >> 3) % 32] >> (k & 7)) & 1;
      const v = b[(k * 7 + 3) % 32];
      out.push(on ? `hsl(${Math.round((hue + (v % 4) * 24) % 360)}, 90%, ${45 + (v % 3) * 10}%)` : '#05060a');
    }
  return out;
}

export async function GET(_req: Request, { params }: { params: Promise<{ chainId: string; id: string }> }) {
  const { chainId: c, id: i } = await params;
  const chainId = Number(c);
  if (!codeChain(chainId) || !/^\d+$/.test(i)) return new Response('not found', { status: 404 });
  try {
    const e = await readEdition(chainId, BigInt(i));
    // ブラウザで撮って保存した絵があれば、それを返す
    const saved = await savedShot(chainId, i);
    if (saved)
      return new Response(saved, {
        headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400, s-maxage=31536000, immutable' },
      });
    // 撮影は CODE_SHOT=1 のときだけ（Vercel ではまだ撮影が止まるので、本番は代わりのカード）
    const shot = process.env.CODE_SHOT === '1' || !process.env.VERCEL ? await readHtml(chainId, BigInt(i)).then(shoot).catch(() => null) : null;
    if (shot)
      return new Response(shot as unknown as BodyInit, {
        headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400, s-maxage=31536000, immutable' },
      });
    const s = await readSeries(chainId, e.series);
    const cs = cells(e.seed);
    // 撮れなかったときの代わりのカードは短くだけキャッシュする（次の表示で撮り直す）
    return new ImageResponse(
      (
        <div style={{ width: 800, height: 800, display: 'flex', flexDirection: 'column', background: '#05060a', color: '#e8e6f5', padding: 48 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', width: 704, height: 576, margin: '0 auto' }}>
            {cs.map((col, k) => (
              <div key={k} style={{ width: 44, height: 36, background: col }} />
            ))}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 32, fontSize: 40 }}>
            <span style={{ maxWidth: 560, overflow: 'hidden' }}>{s.title}</span>
            <span style={{ color: '#00ff41' }}>#{e.number}</span>
          </div>
          <div style={{ display: 'flex', fontSize: 22, opacity: 0.6, marginTop: 8 }}>pixmint code · on-chain generative</div>
        </div>
      ),
      { width: 800, height: 800, emoji: 'twemoji', headers: { 'Cache-Control': 'public, max-age=300, s-maxage=300' } },
    );
  } catch {
    return new Response('not found', { status: 404 });
  }
}
