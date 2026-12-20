'use client';
// コードの作品を見せる iframe。
// - sandbox="allow-scripts" だけ（親ページ・Cookie・localStorage・フォーム・ポップアップに触れない。origin は null）
// - 先頭に CSP の meta を入れて、外への通信（fetch・画像・script の読み込み）を止める。作品はオンチェーンのものだけで動く
// - 枠の幅が 0 のうちに作品が走っても、幅がついたら resize を必ず送る（来ないブラウザがある）
// - rAF を 60fps に揃える（120Hz の画面でも同じ速さ。quantum-pix と同じ）
import { useEffect, useMemo, useState } from 'react';
import { safeHtml } from '../lib/codeHtml';

export { safeHtml };

export function CodeFrame({ html, title, className }: { html: string; title: string; className?: string }) {
  const doc = useMemo(() => safeHtml(html), [html]);
  // 枠の大きさが決まる前に作品が走ると innerWidth が 0 のまま描いてしまう。
  // レイアウトが済んでから中身を入れる
  const [ready, setReady] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setReady(doc), 30);
    return () => clearTimeout(t);
  }, [doc]);
  return <iframe className={className ?? 'code-frame'} title={title} sandbox="allow-scripts" srcDoc={ready === doc ? doc : ''} referrerPolicy="no-referrer" />;
}
