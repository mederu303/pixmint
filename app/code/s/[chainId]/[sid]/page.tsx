'use client';
// pixmint code — シリーズのページ（見本・mint・エディションの一覧。作者は値段と受付を変えられる）
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { decodeEventLog, formatEther, parseEther } from 'viem';
import { useAccount } from 'wagmi';
import { codeShareUrl } from '../../../../../lib/codeShare';
import { CodeFrame } from '../../../../../components/CodeFrame';
import { Wallet } from '../../../../../components/Header';
import { Name } from '../../../../../components/Name';
import { LABEL, NATIVE, codeChain } from '../../../../../lib/chains';
import { CODE_ABI, allSeries, editionPath, readCode, readSeries, seriesPath, seriesEditions, useCodeTx, type SeriesView } from '../../../../../lib/code';
import { CODE_TEXT } from '../../../../../lib/codeText';
import { isBlocked } from '../../../../../lib/moderation';
import { useI18n } from '../../../../../lib/i18n';
import { editionHtml, randomHash } from '../../../../../src/codePrelude';

export default function SeriesPage() {
  const { lang } = useI18n();
  const L = CODE_TEXT[lang];
  const p = useParams<{ chainId: string; sid: string }>();
  const chainId = Number(p.chainId);
  const sid = /^\d+$/.test(p.sid) ? BigInt(p.sid) : 0n;
  const router = useRouter();
  const { address } = useAccount();
  const tx = useCodeTx(chainId);
  const [s, setS] = useState<SeriesView | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [err, setErr] = useState(false);
  const [hash, setHash] = useState('0x' + '0'.repeat(64));
  const [eds, setEds] = useState<{ id: bigint; number: number; seed: string }[]>([]);
  const [newPrice, setNewPrice] = useState('');
  const [copyOf, setCopyOf] = useState<{ chainId: number; id: bigint } | null>(null);

  const load = useCallback(() => {
    if (!codeChain(chainId) || !sid) return setErr(true);
    readSeries(chainId, sid).then(setS, () => setErr(true));
    readCode(chainId, sid).then((c) => {
      setCode(c);
      // 先に別の作家が同じコードを出していたら、これはコピー。mint させない
      allSeries().then((l) => {
        const me = l.find((x) => x.chainId === chainId && x.id === sid);
        setCopyOf(me?.copyOf ?? null);
      }, () => {});
    }, () => {});
    seriesEditions(chainId, sid).then(setEds, () => {});
  }, [chainId, sid]);
  useEffect(load, [load]);
  useEffect(() => setHash(randomHash()), []);

  const preview = useMemo(() => (code && s ? editionHtml(code, hash, s.minted + 1, Number(sid), s.maxSupply) : null), [code, s, hash, sid]);

  async function mint() {
    if (!s) return;
    const r = await tx.send('mint', [sid], s.price);
    if (!r) return;
    for (const log of r.logs) {
      try {
        const ev = decodeEventLog({ abi: CODE_ABI, data: log.data, topics: log.topics });
        if (ev.eventName === 'EditionMinted') return router.push(editionPath(chainId, (ev.args as unknown as { id: bigint }).id) + '?minted=1');
      } catch {}
    }
    load();
  }

  if (err) return <p className="note">{L.notFound}</p>;
  if (!s) return <p className="note">{L.loading}</p>;
  const mine = address?.toLowerCase() === s.creator.toLowerCase();
  const soldOut = s.minted >= s.maxSupply;
  const unit = NATIVE(chainId);
  return (
    <div className="stack">
      <div className="code-edit">
        <div className="stack">
          {preview ? <CodeFrame html={preview} title={s.title} /> : <div className="code-frame" />}
          <div className="row">
            <button className="tool" onClick={() => setHash(randomHash())}>{L.reroll}</button>
            <span className="note">{L.preview}</span>
          </div>
        </div>
        <div className="stack" style={{ alignContent: 'start' }}>
          <h2 style={{ margin: 0 }}>{s.title}</h2>
          <a className="tool" style={{ justifySelf: 'start' }} href={codeShareUrl({ kind: 'series', title: s.title, artist: '', chain: LABEL[chainId], url: `https://pixmint.mederu.art/code/s/${chainId}/${sid}` })} target="_blank" rel="noopener noreferrer">{L.shareX}</a>
          <div className="code-form">
            <span>{L.creator}</span>
            <Name address={s.creator} chainId={chainId} />
            <span>{L.chain}</span>
            <span>{LABEL[chainId]}</span>
            <span>{L.editions}</span>
            <span>{s.minted} / {s.maxSupply}</span>
            <span>{L.price}</span>
            <span>{s.price === 0n ? L.free : `${formatEther(s.price)} ${unit}`}</span>
            <span>{L.royalty}</span>
            <span>{s.royaltyBps / 100}%</span>
          </div>
          {copyOf ? (
            <p className="note bad">
              {L.copyOf} <Link href={seriesPath(copyOf.chainId, copyOf.id)}>{LABEL[copyOf.chainId]} #{String(copyOf.id)}</Link>
            </p>
          ) : isBlocked(s.creator) ? <p className="note bad">{L.blocked}</p> : soldOut ? <p className="note">{L.soldOut}</p> : !s.open ? <p className="note">{L.closed}</p> : !address ? <Wallet /> : isBlocked(address) ? <p className="note bad">{L.blocked}</p> : (
            <button onClick={mint} disabled={tx.busy}>
              {tx.busy ? L.minting : `${L.mint}${s.price ? ` — ${formatEther(s.price)} ${unit}` : ''}`}
            </button>
          )}
          {mine && (
            <div className="stack" style={{ gap: 8 }}>
              <div className="row">
                <input style={{ width: 120 }} placeholder={formatEther(s.price)} value={newPrice} onChange={(e) => setNewPrice(e.target.value)} />
                <span className="note">{unit}</span>
                <button className="ghost" disabled={tx.busy} onClick={async () => { try { if (await tx.send('setSeriesPrice', [sid, parseEther(newPrice || '0')])) load(); } catch {} }}>{L.setPrice}</button>
              </div>
              <button className="ghost" disabled={tx.busy} onClick={async () => { if (await tx.send('setSeriesOpen', [sid, !s.open])) load(); }}>{s.open ? L.close : L.open}</button>
            </div>
          )}
          {tx.error && <p className="note bad">{tx.error}</p>}
          <p className="note">{L.apiHint}</p>
        </div>
      </div>
      {eds.length > 0 && code && (
        <>
          <h3 style={{ margin: '12px 0 0' }}>{L.editions}</h3>
          <div className="code-grid">
            {eds.map((e) => (
              <Link key={String(e.id)} className="code-card" href={editionPath(chainId, e.id)}>
                <CodeFrame html={editionHtml(code, e.seed, e.number, Number(sid), s.maxSupply)} title={`#${e.number}`} shot={`/code/${chainId}/${e.id}/shot`} />
                <div className="code-meta"><b>#{e.number}</b></div>
              </Link>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
