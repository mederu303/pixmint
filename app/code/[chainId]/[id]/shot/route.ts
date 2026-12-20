// エディションのページを開いたブラウザが撮った作品の絵を受け取り、一覧用の静止画として保存する。
// 届くのは PNG だけ・2MB まで・実在するエディションだけ・最初の 1 枚だけ
import { codeChain } from '../../../../../lib/chains';
import { readEdition } from '../../../../../lib/codeRead';
import { hasShot, saveShot } from '../../../../../lib/codeShotStore';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PREFIX = 'data:image/png;base64,';
const SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

export async function POST(req: Request, { params }: { params: Promise<{ chainId: string; id: string }> }) {
  const { chainId: c, id } = await params;
  const chainId = Number(c);
  if (!codeChain(chainId) || !/^\d+$/.test(id)) return new Response('not found', { status: 404 });
  if (!process.env.BLOB_READ_WRITE_TOKEN) return new Response('storage off', { status: 503 });
  const text = await req.text();
  if (text.length > 3_000_000) return new Response('too large', { status: 413 });
  let u = '';
  try {
    u = String(JSON.parse(text).png ?? '');
  } catch {}
  if (!u.startsWith(PREFIX)) return new Response('bad image', { status: 400 });
  const png = Buffer.from(u.slice(PREFIX.length), 'base64');
  if (png.length < 500 || !png.subarray(0, 8).equals(SIG)) return new Response('bad image', { status: 400 });
  try {
    await readEdition(chainId, BigInt(id));
  } catch {
    return new Response('not found', { status: 404 });
  }
  if (await hasShot(chainId, id)) return new Response('exists', { status: 409 });
  try {
    await saveShot(chainId, id, png);
  } catch {
    return new Response('exists', { status: 409 });
  }
  return new Response('ok');
}
