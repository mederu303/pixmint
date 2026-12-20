'use client';
// コードの作品を見せる iframe。
// - sandbox="allow-scripts" だけ（親ページ・Cookie・localStorage・フォーム・ポップアップに触れない。origin は null）
// - 先頭に CSP の meta を入れて、外への通信（fetch・画像・script の読み込み）を止める。作品はオンチェーンのものだけで動く
// - 枠の幅が 0 のうちに作品が走っても、幅がついたら resize を必ず送る（来ないブラウザがある）
// - rAF を 60fps に揃える（120Hz の画面でも同じ速さ。quantum-pix と同じ）
import { useEffect, useMemo, useRef, useState } from 'react';
import { safeHtml } from '../lib/codeHtml';

export { safeHtml };

/** shot を渡すと、描き始めて少ししてから作品の canvas を撮り、そのエディションの静止画としてサーバーへ送る（1 ブラウザで 1 回） */
export function CodeFrame({ html, title, className, shot }: { html: string; title: string; className?: string; shot?: string }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const doc = useMemo(() => safeHtml(html), [html]);
  // 枠の大きさが決まる前に作品が走ると innerWidth が 0 のまま描いてしまう。
  // レイアウトが済んでから中身を入れる
  const [ready, setReady] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setReady(doc), 30);
    return () => clearTimeout(t);
  }, [doc]);
  useEffect(() => {
    if (!shot || ready !== doc) return;
    const key = 'pixmint:shot:' + shot;
    try {
      if (localStorage.getItem(key)) return;
    } catch {}
    const onMsg = (ev: MessageEvent) => {
      if (ev.source !== ref.current?.contentWindow || ev.data?.t !== 'pixmint:shot') return;
      window.removeEventListener('message', onMsg);
      const u = String(ev.data.u ?? '');
      if (u.length < 1000) return; // canvas がない・真っ白など
      fetch(shot, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ png: u }) })
        .then((r) => {
          if (r.ok || r.status === 409) localStorage.setItem(key, '1');
        })
        .catch(() => {});
    };
    window.addEventListener('message', onMsg);
    const t = setTimeout(() => ref.current?.contentWindow?.postMessage({ t: 'pixmint:shot' }, '*'), 3000);
    return () => {
      clearTimeout(t);
      window.removeEventListener('message', onMsg);
    };
  }, [shot, ready, doc]);
  return <iframe ref={ref} className={className ?? 'code-frame'} title={title} sandbox="allow-scripts" srcDoc={ready === doc ? doc : ''} referrerPolicy="no-referrer" />;
}
