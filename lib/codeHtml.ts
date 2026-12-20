// コードの作品の HTML に、外への通信を止める CSP と、resize・fps の補正を入れる（ブラウザの iframe とサーバーの撮影で共通）
const CSP = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:">`;
const FPS = `<script>(function(){if(!innerWidth){var w=setInterval(function(){if(innerWidth){clearInterval(w);dispatchEvent(new Event('resize'))}},16)}})();(function(){var r=window.requestAnimationFrame;if(!r)return;var l=0;window.requestAnimationFrame=function(cb){return r(function f(ts){if(l&&ts-l<15.5){r(f);return;}l=ts;cb(ts);});};})();</script>`;

export function safeHtml(html: string): string {
  // 前置きは <!DOCTYPE html> から始まる。その直後に CSP と fps の補正を入れる
  const m = /^<!DOCTYPE html>/i.exec(html);
  return m ? m[0] + CSP + FPS + html.slice(m[0].length) : CSP + FPS + html;
}

