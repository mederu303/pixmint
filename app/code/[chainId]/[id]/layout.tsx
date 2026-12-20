// エディションのページのタイトルとカード（X などでシェアしたとき、作品の絵が出る。画像は image.png = ブラウザで撮った作品）
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { codeChain } from '../../../../lib/chains';
import { readEdition, readSeries } from '../../../../lib/codeRead';
import { artistName } from '../../../../lib/names';

export const revalidate = 3600;
const SITE = 'https://pixmint.mederu.art';

export async function generateMetadata({ params }: { params: Promise<{ chainId: string; id: string }> }): Promise<Metadata> {
  const { chainId: c, id } = await params;
  const chainId = Number(c);
  if (!codeChain(chainId) || !/^\d+$/.test(id)) return {};
  try {
    const e = await readEdition(chainId, BigInt(id));
    const s = await readSeries(chainId, e.series);
    const title = `${s.title} #${e.number} by ${await artistName(s.creator, chainId)}`;
    const description = 'Generative code stored fully on-chain — pixmint by mederu.art';
    const image = { url: `${SITE}/code/${chainId}/${id}/image.png`, width: 800, height: 800 };
    return {
      title: `${title} — pixmint`,
      description,
      openGraph: { type: 'website', url: `${SITE}/code/${chainId}/${id}`, siteName: 'pixmint', title, description, images: [image] },
      twitter: { card: 'summary_large_image', title, description, images: [image.url] },
    };
  } catch {
    return {};
  }
}

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
