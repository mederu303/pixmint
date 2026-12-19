'use client';
// pixmint code — 新しいシリーズを作る（コードを書いて、seed を変えて見て、載せる）
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { decodeEventLog, formatEther, parseEther } from 'viem';
import { useAccount } from 'wagmi';
import { CodeFrame } from '../../../components/CodeFrame';
import { Wallet } from '../../../components/Header';
import { CODE_CHAINS, LABEL, NATIVE } from '../../../lib/chains';
import { CODE_ABI, findSameCode, readSeriesFee, seriesPath, useCodeTx } from '../../../lib/code';
import { CODE_TEXT } from '../../../lib/codeText';
import { isBlocked } from '../../../lib/moderation';
import { useI18n } from '../../../lib/i18n';
import { editionHtml, randomHash, stripDoctype } from '../../../src/codePrelude';

const MAX = 48_000;
const enc = new TextEncoder();

const TEMPLATE = `<style>html,body{margin:0;height:100%;background:#000}canvas{width:100%;height:100%;display:block}</style>
<canvas id="c"></canvas>
<script>
// pixmint.rand() は seed で決まる乱数（0〜1）。同じエディションなら毎回同じ絵になる
const R = pixmint.rand;
const c = document.getElementById('c'), x = c.getContext('2d');
const N = 6 + Math.floor(R() * 10);          // 粒の数
const hue = Math.floor(R() * 360);           // 色
const dots = Array.from({ length: N }, () => ({ a: R() * 6.28, r: 0.15 + R() * 0.3, s: (R() - 0.5) * 0.02, z: 2 + R() * 6 }));
function size() { c.width = innerWidth; c.height = innerHeight; }
addEventListener('resize', size); size();
(function draw() {
  const W = c.width, H = c.height, m = Math.min(W, H);
  x.fillStyle = 'rgba(0,0,0,.12)'; x.fillRect(0, 0, W, H);
  dots.forEach((d, i) => {
    d.a += d.s;
    x.fillStyle = \`hsl(\${(hue + i * 12) % 360},90%,60%)\`;
    const s = d.z * m / 200;
    x.fillRect(W / 2 + Math.cos(d.a) * d.r * m - s / 2, H / 2 + Math.sin(d.a * 2) * d.r * m * .6 - s / 2, s, s);
  });
  requestAnimationFrame(draw);
})();
</script>`;

export default function NewSeries() {
  const { lang } = useI18n();
  const L = CODE_TEXT[lang];
  const router = useRouter();
  const { address } = useAccount();
  const [code, setCode] = useState(TEMPLATE);
  const [hash, setHash] = useState('0x' + '0'.repeat(64));
  const [shown, setShown] = useState(TEMPLATE); // プレビューは打ち終わってから（打つたびに iframe を作り直さない）
  const [title, setTitle] = useState('');
  const [chainId, setChainId] = useState(CODE_CHAINS.find((p) => [8453, 84532].includes(p.chain.id))?.chain.id ?? CODE_CHAINS[0]?.chain.id ?? 0);
  const [supply, setSupply] = useState('100');
  const [price, setPrice] = useState('0');
  const [royalty, setRoyalty] = useState(500);
  const [edition, setEdition] = useState(1);
  const [fee, setFee] = useState<bigint>(0n);
  const tx = useCodeTx(chainId);

  useEffect(() => setHash(randomHash()), []);
  useEffect(() => {
    const t = setTimeout(() => setShown(code), 500);
    return () => clearTimeout(t);
  }, [code]);
  useEffect(() => {
    if (chainId) readSeriesFee(chainId).then(setFee, () => setFee(0n));
  }, [chainId]);

  const body = useMemo(() => stripDoctype(code), [code]);
  const bytes = enc.encode(body).length;
  const supplyN = Math.max(1, Math.min(10_000, Number(supply) || 1));
  const html = useMemo(() => editionHtml(shown, hash, edition, 1, supplyN), [shown, hash, edition, supplyN]);
  let priceWei: bigint | null = null;
  try {
    priceWei = parseEther(price || '0');
  } catch {}
  // 同じコードがすでにシリーズにあるか（打ち終わったコードで調べる）。別の作家のものなら作れない
  const [same, setSame] = useState<{ chainId: number; id: bigint; creator: string }[]>([]);
  useEffect(() => {
    let live = true;
    findSameCode(stripDoctype(shown)).then((l) => live && setSame(l), () => {});
    return () => {
      live = false;
    };
  }, [shown]);
  const copy = same.find((x) => x.creator.toLowerCase() !== address?.toLowerCase());
  const problem = copy ? L.copyWarn : bytes > MAX ? L.tooBig : !title.trim() ? L.needTitle : priceWei === null ? '—' : null;

  async function create() {
    if (problem || priceWei === null) return;
    if ((await findSameCode(body)).some((x) => x.creator.toLowerCase() !== address?.toLowerCase())) return setSame(await findSameCode(body));
    const r = await tx.send('createSeries', [`0x${Array.from(enc.encode(body), (b) => b.toString(16).padStart(2, '0')).join('')}`, title.trim(), royalty, supplyN, priceWei], fee);
    if (!r) return;
    for (const log of r.logs) {
      try {
        const ev = decodeEventLog({ abi: CODE_ABI, data: log.data, topics: log.topics });
        if (ev.eventName === 'SeriesCreated') {
          router.push(seriesPath(chainId, (ev.args as unknown as { seriesId: bigint }).seriesId));
          return;
        }
      } catch {}
    }
  }

  if (CODE_CHAINS.length === 0) return <p className="note">{L.notFound}</p>;
  return (
    <div className="code-edit">
      <div className="stack">
        <span className="note">{L.editor}</span>
        <textarea value={code} onChange={(e) => setCode(e.target.value)} spellCheck={false} />
        <div className="code-gauge" title={`${bytes} / ${MAX}`}>
          <i style={{ width: `${Math.min(100, (bytes / MAX) * 100)}%`, color: bytes > MAX ? 'var(--bad)' : undefined }} />
        </div>
        <p className={`note ${bytes > MAX ? 'bad' : ''}`}>
          {L.size}: {bytes.toLocaleString()} / {MAX.toLocaleString()} bytes
        </p>
        <p className="note">{L.apiHint}</p>
      </div>
      <div className="stack">
        <CodeFrame html={html} title={L.preview} />
        <div className="row">
          <button className="tool" onClick={() => setHash(randomHash())}>{L.reroll}</button>
          <span className="note">#{edition}</span>
          <button className="tool" onClick={() => setEdition((n) => Math.max(1, n - 1))}>−</button>
          <button className="tool" onClick={() => setEdition((n) => Math.min(supplyN, n + 1))}>+</button>
        </div>
        <p className="note" style={{ wordBreak: 'break-all' }}>seed {hash}</p>
        <div className="code-form">
          <span>{L.seriesTitle}</span>
          <input value={title} maxLength={96} onChange={(e) => setTitle(e.target.value)} />
          <span>{L.chain}</span>
          <select value={chainId} onChange={(e) => setChainId(Number(e.target.value))}>
            {CODE_CHAINS.map((p) => (
              <option key={p.chain.id} value={p.chain.id}>{LABEL[p.chain.id]}</option>
            ))}
          </select>
          <span>{L.supply}</span>
          <input type="number" min={1} max={10000} value={supply} onChange={(e) => setSupply(e.target.value)} />
          <span>{L.price} ({NATIVE(chainId)})</span>
          <input value={price} inputMode="decimal" onChange={(e) => setPrice(e.target.value)} />
          <span>{L.royalty}</span>
          <div className="row">
            {[0, 250, 500, 750, 1000].map((b) => (
              <button key={b} className={`tool ${royalty === b ? 'on' : ''}`} onClick={() => setRoyalty(b)}>{b / 100}%</button>
            ))}
          </div>
        </div>
        {fee > 0n && <p className="note">{L.fee}: {formatEther(fee)} {NATIVE(chainId)}</p>}
        {!address ? <Wallet /> : isBlocked(address) ? <p className="note bad">{L.blocked}</p> : (
          <button onClick={create} disabled={!!problem || tx.busy}>{tx.busy ? L.creating : L.create}</button>
        )}
        {problem && problem !== '—' && <p className="note warn">{problem}</p>}
        {copy && (
          <a className="note" href={seriesPath(copy.chainId, copy.id)}>
            → {LABEL[copy.chainId]} #{String(copy.id)}
          </a>
        )}
        {tx.error && <p className="note bad">{tx.error}</p>}
      </div>
    </div>
  );
}
