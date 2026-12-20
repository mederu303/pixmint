// pixmint code — エディションの HTML の前置き。contracts/PixMintCode.sol の _prelude と同じ文字列を返す
// （コントラクトが html(id) で返すものと、サイトのプレビューが作るものを一致させる。test/runCode.mjs で確かめる）

export function prelude(hash: string, edition: number, series: number, supply: number): string {
  return (
    `<!DOCTYPE html><meta charset="utf-8"><script>(function(){var H="${hash}",N=${edition},S=${series},T=${supply};` +
    'function f(a,b,c,d){return function(){a|=0;b|=0;c|=0;d|=0;var t=(a+b|0)+d|0;d=d+1|0;a=b^b>>>9;b=c+(c<<3)|0;c=c<<21|c>>>11;c=c+t|0;return(t>>>0)/4294967296}}' +
    'function p(i){return parseInt(H.substr(2+i*8,8),16)}var r=f(p(0),p(1),p(2),p(3));for(var i=0;i<12;i++)r();' +
    'window.pixmint={hash:H,edition:N,series:S,supply:T,rand:r};window.fxhash=H;window.fxrand=r;Math.random=r})();</script>'
  );
}

/** コードの先頭の <!DOCTYPE …> を外す（前置きが付けるので、載せる前に外す） */
export function stripDoctype(code: string): string {
  return code.replace(/^\uFEFF?\s*<!doctype[^>]*>\s*/i, '');
}

/** プレビュー用のランダムな hash（0x + 64 桁） */
export function randomHash(): string {
  const b = new Uint8Array(32);
  crypto.getRandomValues(b);
  return '0x' + Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
}

export function editionHtml(code: string, hash: string, edition: number, series: number, supply: number): string {
  return prelude(hash, edition, series, supply) + stripDoctype(code);
}
