'use client';
// pixmint code — エディションのページ。表示はコントラクトの html(id) をそのまま使う（オンチェーンのもの）
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { formatEther, parseEther } from 'viem';
import { useAccount } from 'wagmi';
import { CodeFrame } from '../../../../components/CodeFrame';
import { Wallet } from '../../../../components/Header';
import { Name } from '../../../../components/Name';
import { LABEL, NATIVE, codeChain } from '../../../../lib/chains';
import { readEdition, readHtml, readSeries, seriesPath, useCodeTx, type EditionView, type SeriesView } from '../../../../lib/code';
import { CODE_TEXT } from '../../../../lib/codeText';
import { isBlocked } from '../../../../lib/moderation';
import { useI18n } from '../../../../lib/i18n';
import { artistName } from '../../../../lib/names';
import { codeShareUrl } from '../../../../lib/codeShare';

const EXPLORER: Record<number, string> = {
  1: 'https://etherscan.io/nft',
  8453: 'https://basescan.org/nft',
  11155111: 'https://sepolia.etherscan.io/nft',
  84532: 'https://sepolia.basescan.org/nft',
  42793: 'https://explorer.etherlink.com/token',
  127823: 'https://shadownet.explorer.etherlink.com/token',
};
const nftUrl = (chainId: number, addr: string, id: bigint) =>
  [42793, 127823].includes(chainId) ? `${EXPLORER[chainId]}/${addr}/instance/${id}` : `${EXPLORER[chainId]}/${addr}/${id}`;

export default function EditionPage() {
  const { lang } = useI18n();
  const L = CODE_TEXT[lang];
  const p = useParams<{ chainId: string; id: string }>();
  const chainId = Number(p.chainId);
  const id = /^\d+$/.test(p.id) ? BigInt(p.id) : 0n;
  const { address } = useAccount();
  const tx = useCodeTx(chainId);
  const [e, setE] = useState<EditionView | null>(null);
  const [s, setS] = useState<SeriesView | null>(null);
  const [html, setHtml] = useState<string | null>(null);
  const [err, setErr] = useState(false);
  const [priceIn, setPriceIn] = useState('');
  // mint の直後（シリーズのページから ?minted=1 で来る）と購入の直後は、X でのシェアを大きく出す
  const [minted, setMinted] = useState(false);
  useEffect(() => setMinted(new URLSearchParams(location.search).get('minted') === '1'), []);
  const [bought, setBought] = useState(false);
  const [artist, setArtist] = useState('');
  useEffect(() => {
    if (s) artistName(s.creator, chainId).then(setArtist);
  }, [s?.creator, chainId]); // eslint-disable-line react-hooks/exhaustive-deps

  const load = useCallback(() => {
    if (!codeChain(chainId) || !id) return setErr(true);
    // mint 直後は公開 RPC が追いついていないことがあるので、何度か読み直す
    const tryRead = (n: number): Promise<void> =>
      readEdition(chainId, id).then(
        (ed) => {
          setE(ed);
          readSeries(chainId, ed.series).then(setS, () => {});
          readHtml(chainId, id).then(setHtml, () => {});
        },
        () => (n > 0 ? new Promise((r) => setTimeout(r, 2500)).then(() => tryRead(n - 1)) : setErr(true)),
      );
    tryRead(4);
  }, [chainId, id]);
  useEffect(load, [load]);

  if (err) return <p className="note">{L.notFound}</p>;
  if (!e || !s) return <p className="note">{L.loading}</p>;
  const unit = NATIVE(chainId);
  const mine = address?.toLowerCase() === e.owner.toLowerCase();
  return (
    <div className="code-edit">
      <div className="stack">
        {html ? <CodeFrame html={html} title={`${s.title} #${e.number}`} shot={`/code/${chainId}/${id}/shot`} /> : <div className="code-frame" />}
        <p className="note">{L.onchain}</p>
      </div>
      <div className="stack" style={{ alignContent: 'start' }}>
        <h2 style={{ margin: 0 }}>
          {s.title} #{e.number}
        </h2>
        <div className="code-form">
          <span>{L.series}</span>
          <Link href={seriesPath(chainId, e.series)}>{s.title}</Link>
          <span>{L.creator}</span>
          <Name address={s.creator} chainId={chainId} />
          <span>{L.owner}</span>
          <Name address={e.owner} chainId={chainId} />
          <span>{L.edition}</span>
          <span>{e.number} / {s.maxSupply}</span>
          <span>{L.seed}</span>
          <code style={{ wordBreak: 'break-all', fontSize: 11 }}>{e.seed}</code>
          <span>{L.chain}</span>
          <span>{LABEL[chainId]}</span>
        </div>
        {e.listing > 0n && <p className="note ok">{L.listed}: {formatEther(e.listing)} {unit}</p>}
        {!address ? <Wallet /> : mine ? (
          <div className="row">
            <input style={{ width: 120 }} placeholder="0.01" value={priceIn} onChange={(ev) => setPriceIn(ev.target.value)} />
            <span className="note">{unit}</span>
            <button className="ghost" disabled={tx.busy} onClick={async () => { try { if (await tx.send('list', [id, parseEther(priceIn)])) load(); } catch {} }}>{L.list}</button>
            {e.listing > 0n && <button className="ghost" disabled={tx.busy} onClick={async () => { if (await tx.send('unlist', [id])) load(); }}>{L.unlist}</button>}
          </div>
        ) : e.listing > 0n && !isBlocked(address) ? (
          <button disabled={tx.busy} onClick={async () => { if (await tx.send('buy', [id], e.listing)) { setBought(true); load(); } }}>{L.buy} — {formatEther(e.listing)} {unit}</button>
        ) : null}
        {tx.error && <p className="note bad">{tx.error}</p>}
        {(() => {
          const kind = bought ? 'bought' : minted && mine ? 'minted' : 'view';
          const href = codeShareUrl({ kind, title: `${s.title} #${e.number}`, artist, chain: LABEL[chainId], url: `https://pixmint.mederu.art/code/${chainId}/${id}` });
          return kind === 'view' ? (
            <a className="tool" href={href} target="_blank" rel="noopener noreferrer">{L.shareX}</a>
          ) : (
            <button onClick={() => window.open(href, '_blank', 'noopener,noreferrer')}>{kind === 'bought' ? L.boughtShare : L.mintedShare}</button>
          );
        })()}
        <a className="note" href={nftUrl(chainId, codeChain(chainId)!.address, id)} target="_blank" rel="noopener noreferrer">{L.explorer} ↗</a>
      </div>
    </div>
  );
}
