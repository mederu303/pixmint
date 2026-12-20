// コードの作品を X でシェアする URL（ツイートには作品ページの URL を付ける。カードの画像はページの OG = 作品の絵）
export function codeShareUrl(o: { kind: 'view' | 'minted' | 'bought' | 'series'; title: string; artist: string; chain: string; url: string }): string {
  const by = o.artist ? ` by ${o.artist}` : '';
  const text =
    o.kind === 'minted' ? `Minted "${o.title}"${by} on pixmint — on-chain generative code on ${o.chain}`
    : o.kind === 'bought' ? `Collected "${o.title}"${by} on pixmint — on-chain generative code on ${o.chain}`
    : o.kind === 'series' ? `"${o.title}" — on-chain generative code on pixmint (${o.chain}). Every mint is a new work.`
    : `"${o.title}"${by} — on-chain generative code on pixmint (${o.chain})`;
  return `https://x.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(o.url)}`;
}
