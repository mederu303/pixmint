'use client';
// pixmint code — シリーズの一覧
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { formatEther } from 'viem';
import { CodeFrame } from '../../components/CodeFrame';
import { Name } from '../../components/Name';
import { LABEL, NATIVE } from '../../lib/chains';
import { allSeries, readCode, sampleHash, seriesPath, type SeriesView } from '../../lib/code';
import { CODE_TEXT } from '../../lib/codeText';
import { isBlocked } from '../../lib/moderation';
import { useI18n } from '../../lib/i18n';
import { editionHtml } from '../../src/codePrelude';


function SeriesCard({ s }: { s: SeriesView }) {
  const { lang } = useI18n();
  const L = CODE_TEXT[lang];
  const [html, setHtml] = useState<string | null>(null);
  useEffect(() => {
    readCode(s.chainId, s.id).then((c) => setHtml(editionHtml(c, sampleHash(s.id), 0, Number(s.id), s.maxSupply)), () => {});
  }, [s.chainId, s.id, s.maxSupply]);
  return (
    <Link className="code-card" href={seriesPath(s.chainId, s.id)}>
      {html ? <CodeFrame html={html} title={s.title} /> : <div className="code-frame" />}
      <div className="code-meta">
        <b>{s.title}</b>
        <span>{LABEL[s.chainId]}</span>
      </div>
      <div className="code-meta">
        <span>
          {s.minted} / {s.maxSupply} {L.minted}
        </span>
        <span>{s.price === 0n ? L.free : `${formatEther(s.price)} ${NATIVE(s.chainId)}`}</span>
      </div>
    </Link>
  );
}

export default function CodeIndex() {
  const { lang } = useI18n();
  const L = CODE_TEXT[lang];
  const [list, setList] = useState<SeriesView[] | null>(null);
  useEffect(() => {
    allSeries().then((l) => setList(l.filter((s) => !isBlocked(s.creator))));
  }, []);
  return (
    <div className="stack">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <p className="note" style={{ maxWidth: 560 }}>{L.lead}</p>
        <Link href="/code/new">
          <button>{L.newSeries}</button>
        </Link>
      </div>
      {!list ? <p className="note">{L.loading}</p> : list.length === 0 ? <p className="note">{L.empty}</p> : (
        <div className="code-grid">
          {list.map((s) => (
            <div key={`${s.chainId}:${s.id}`}>
              <SeriesCard s={s} />
              <div className="code-meta">
                <Name address={s.creator} chainId={s.chainId} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
