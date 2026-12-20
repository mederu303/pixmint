// コードの作品の HTML に、外への通信を止める CSP と、resize・fps の補正を入れる（ブラウザの iframe とサーバーの撮影で共通）
const CSP = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:">`;
const FPS = `<script>(function(){if(!innerWidth){var w=setInterval(function(){if(innerWidth){clearInterval(w);dispatchEvent(new Event('resize'))}},16)}})();(function(){var r=window.requestAnimationFrame;if(!r)return;var l=0;window.requestAnimationFrame=function(cb){return r(function f(ts){if(l&&ts!==l&&ts-l<15.5){r(f);return;}l=ts;cb(ts);});};})();</script>`;

// 親ページから 'pixmint:shot' が来たら、いちばん大きい canvas を最大 800px の PNG にして返す（一覧用の静止画）。
// 作品の描画が済んだ直後の rAF で読むので、WebGL でも絵が残っている
const SHOT = `<script>addEventListener('message',function(e){if(e.source!==parent||!e.data||e.data.t!=='pixmint:shot')return;requestAnimationFrame(function(){var b=null,a=0;document.querySelectorAll('canvas').forEach(function(c){var s=c.width*c.height;if(s>a){a=s;b=c}});var u='';try{if(b){var m=Math.max(b.width,b.height),r=Math.min(1,800/m),k=document.createElement('canvas');k.width=Math.round(b.width*r);k.height=Math.round(b.height*r);k.getContext('2d').drawImage(b,0,0,k.width,k.height);u=k.toDataURL('image/png')}}catch(x){}parent.postMessage({t:'pixmint:shot',u:u},'*')})});</script>`;

export function safeHtml(html: string): string {
  // 前置きは <!DOCTYPE html> から始まる。その直後に CSP と fps の補正を入れる
  const m = /^<!DOCTYPE html>/i.exec(html);
  return m ? m[0] + CSP + FPS + SHOT + html.slice(m[0].length) : CSP + FPS + SHOT + html;
}

