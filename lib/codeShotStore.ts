// ブラウザで撮ったエディションの静止画を Vercel Blob に置く（code-shots/<chain>/<id>.png）。
// 最初に届いた 1 枚だけを残す（上書きしない）
import { head, put } from '@vercel/blob';

const path = (chainId: number, id: string) => `code-shots/${chainId}/${id}.png`;
const on = () => !!process.env.BLOB_READ_WRITE_TOKEN;

export async function savedShot(chainId: number, id: string): Promise<ArrayBuffer | null> {
  if (!on()) return null;
  try {
    const h = await head(path(chainId, id));
    const r = await fetch(h.url);
    return r.ok ? await r.arrayBuffer() : null;
  } catch {
    return null;
  }
}

export async function hasShot(chainId: number, id: string): Promise<boolean> {
  if (!on()) return false;
  try {
    await head(path(chainId, id));
    return true;
  } catch {
    return false;
  }
}

export async function saveShot(chainId: number, id: string, png: Buffer): Promise<void> {
  await put(path(chainId, id), png, { access: 'public', contentType: 'image/png', addRandomSuffix: false, allowOverwrite: false });
}
