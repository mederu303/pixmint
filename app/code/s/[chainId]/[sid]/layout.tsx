// シリーズのページのタイトルとカード（画像はいちばん新しいエディションの絵。まだなければサイトの既定の画像）
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { codeChain } from '../../../../../lib/chains';
import { readSeries, seriesEditions } from '../../../../../lib/codeRead';
import { artistName } from '../../../../../lib/names';

export const revalidate = 3600;
const SITE = 'https://pixmint.mederu.art';

export async function generateMetadata({ params }: { params: Promise<{ chainId: string; sid: string }> }): Promise<Metadata> {
  const { chainId: c, sid } = await params;
  const chainId = Number(c);
  if (!codeChain(chainId) || !/^\d+$/.test(sid)) return {};
  try {
    const s = await readSeries(chainId, BigInt(sid));
    const title = `${s.title} by ${await artistName(s.creator, chainId)}`;
    const description = 'Generative code series stored fully on-chain. Every mint is a new work — pixmint by mederu.art';
    const eds = await seriesEditions(chainId, BigInt(sid)).catch(() => []);
    const last = eds.reduce<(typeof eds)[number] | null>((a, x) => (!a || x.number > a.number ? x : a), null);
    const images = last ? [{ url: `${SITE}/code/${chainId}/${last.id}/image.png`, width: 800, height: 800 }] : undefined;
    return {
      title: `${title} — pixmint`,
      description,
      openGraph: { type: 'website', url: `${SITE}/code/s/${chainId}/${sid}`, siteName: 'pixmint', title, description, ...(images && { images }) },
      twitter: { card: 'summary_large_image', title, description, ...(images && { images: images.map((i) => i.url) }) },
    };
  } catch {
    return {};
  }
}

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
