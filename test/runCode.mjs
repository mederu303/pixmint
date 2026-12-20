// pixmint code — シリーズ・seed つきエディションのテスト
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import solc from 'solc';
import { VM } from '@ethereumjs/vm';
import { Common, Chain, Hardfork } from '@ethereumjs/common';
import { Address, Account, hexToBytes, bytesToHex } from '@ethereumjs/util';
import { encodeFunctionData, decodeFunctionResult, encodeDeployData } from 'viem';
import { prelude } from '../src/codePrelude.ts';

const require = createRequire(import.meta.url);
const NAME = 'PixMintCode';
const CAP = 10n ** 16n;
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

// ── compile ──
const input = {
  language: 'Solidity',
  sources: { [`${NAME}.sol`]: { content: fs.readFileSync(path.join(root, `contracts/${NAME}.sol`), 'utf8') } },
  settings: { optimizer: { enabled: true, runs: 200 }, evmVersion: 'cancun', outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object', 'evm.deployedBytecode.object'] } } },
};
const out = JSON.parse(solc.compile(JSON.stringify(input), { import: (p) => ({ contents: fs.readFileSync(require.resolve(p), 'utf8') }) }));
const errs = (out.errors ?? []).filter((e) => e.severity === 'error');
if (errs.length) {
  console.error(errs.map((e) => e.formattedMessage).join('\n'));
  process.exit(1);
}
const C = out.contracts[`${NAME}.sol`][NAME];
console.log(`contract: ${NAME}`);
const abi = C.abi;
const runtime = C.evm.deployedBytecode.object.length / 2;
console.log(`compiled: runtime ${runtime} bytes`);
fs.writeFileSync(path.join(root, `lib/${NAME}.json`), JSON.stringify({ abi, bytecode: '0x' + C.evm.bytecode.object }));

// ── vm ──
const common = new Common({ chain: Chain.Mainnet, hardfork: Hardfork.Cancun });
const vm = await VM.create({ common });
const acct = (b) => Address.fromString('0x' + b.repeat(20));
const mederu = acct('a1'); // owner（公式スタンプを出す）
const bob = acct('b0'); // スタンプ作家
const dave = acct('da'); // スタンプ作家
const carol = acct('c0'); // 作品の作家
const erin = acct('e0'); // 買う人
const frank = acct('f0'); // 買う人
for (const a of [mederu, bob, dave, carol, erin, frank]) await vm.stateManager.putAccount(a, new Account(0n, 10n ** 24n));
const bal = async (a) => (await vm.stateManager.getAccount(a))?.balance ?? 0n;
const intrinsic = (data) => 21000 + data.reduce((s, b) => s + (b === 0 ? 4 : 16), 0);
const call = ({ to, data, value = 0n, gasLimit = 30_000_000n, from = mederu }) => vm.evm.runCall({ caller: from, origin: from, to, data, value, gasLimit });

const deployData = hexToBytes(encodeDeployData({ abi, bytecode: '0x' + C.evm.bytecode.object, args: [mederu.toString(), CAP] }));
const dep = await call({ data: deployData, gasLimit: 15_000_000n });
if (dep.execResult.exceptionError) throw dep.execResult.exceptionError;
const pix = dep.createdAddress;
console.log(`deploy gas: ${Number(dep.execResult.executionGasUsed) + intrinsic(deployData) + 32000} (runtime ${runtime} / 24,576 bytes)`);

async function tx(fn, args, { from = mederu, value = 0n } = {}) {
  const data = hexToBytes(encodeFunctionData({ abi, functionName: fn, args }));
  const r = await call({ to: pix, data, from, value });
  return { ok: !r.execResult.exceptionError, gas: Number(r.execResult.executionGasUsed) + intrinsic(data) };
}
async function view(fn, args = [], gasLimit = 1_000_000_000n) {
  const data = hexToBytes(encodeFunctionData({ abi, functionName: fn, args }));
  const r = await call({ to: pix, data, gasLimit });
  if (r.execResult.exceptionError) throw new Error(`${fn} reverted`);
  return { v: decodeFunctionResult({ abi, functionName: fn, data: bytesToHex(r.execResult.returnValue) }), gas: Number(r.execResult.executionGasUsed) };
}
const total = async () => (await view('totalMinted')).v;
const meta = async (id) => JSON.parse(Buffer.from((await view('tokenURI', [id])).v.split(',')[1], 'base64').toString());

let fail = 0;
const check = (name, cond) => {
  console.log(`${cond ? '✓' : '✗'} ${name}`);
  if (!cond) fail++;
};

const ETH = 10n ** 18n;
const CODE = '<!DOCTYPE html><canvas id=c></canvas><script>/* "quote" \\ */const x=c.getContext("2d");x.fillStyle=`hsl(${pixmint.rand()*360},80%,60%)`;x.fillRect(0,0,9,9)</script>';
const code = (s) => '0x' + Buffer.from(s).toString('hex');

// シリーズを作る
check('作成料が違うと失敗', !(await tx('createSeries', [code(CODE), 'Orbit', 500, 3, ETH / 100n], { from: carol, value: 1n })).ok);
check('タイトル空は失敗', !(await tx('createSeries', [code(CODE), '', 500, 3, 0n], { from: carol })).ok);
check('発行数 0 は失敗', !(await tx('createSeries', [code(CODE), 'x', 500, 0, 0n], { from: carol })).ok);
check('ロイヤリティ 10% 超えは失敗', !(await tx('createSeries', [code(CODE), 'x', 1001, 3, 0n], { from: carol })).ok);
let r = await tx('createSeries', [code(CODE), 'Orbit "1"', 500, 3, ETH / 100n], { from: carol });
check(`シリーズ作成 (gas ${r.gas})`, r.ok && (await view('totalSeries')).v === 1n);
check('コードがそのまま読める', Buffer.from((await view('code', [1n])).v.slice(2), 'hex').toString() === CODE);

// 大きいコード（2 つに分けて保存）
const big = 'a'.repeat(48_000);
r = await tx('createSeries', [code(big), 'Big', 0, 1, 0n], { from: bob });
check(`48,000 バイトのシリーズ (gas ${r.gas.toLocaleString()} < 16,777,216)`, r.ok && r.gas < 16_777_216);
check('分けたコードがつながって読める', (await view('code', [2n])).v === code(big));
check('48,001 バイトは失敗', !(await tx('createSeries', [code(big + 'a'), 'Big', 0, 1, 0n], { from: bob })).ok);

// mint
check('値段が違うと失敗', !(await tx('mint', [1n], { from: erin, value: 1n })).ok);
check('無いシリーズは失敗', !(await tx('mint', [9n], { from: erin })).ok);
const c0 = await bal(carol), p0 = (await view('platformBalance')).v;
r = await tx('mint', [1n], { from: erin, value: ETH / 100n });
check(`エディション mint (gas ${r.gas})`, r.ok);
check('作者に 97.5%・mederu に 2.5%', (await bal(carol)) - c0 === (ETH / 100n) * 9750n / 10000n && (await view('platformBalance')).v - p0 === ETH / 100n / 40n);
await tx('mint', [1n], { from: frank, value: ETH / 100n });
await tx('mint', [1n], { from: erin, value: ETH / 100n });
check('上限を超えると SoldOut', !(await tx('mint', [1n], { from: frank, value: ETH / 100n })).ok);
const t1 = (await view('tokens', [1n])).v, t2 = (await view('tokens', [2n])).v;
check('番号が 1, 2', t1[1] === 1 && t2[1] === 2);
check('seed がトークンごとに違う', t1[2] !== t2[2] && /^0x[0-9a-f]{64}$/.test(t1[2]));

// HTML とメタデータ
const h = Buffer.from((await view('html', [1n])).v.slice(2), 'hex').toString();
check('前置きが src/codePrelude.ts と一致', h === prelude(t1[2], 1, 1, 3) + CODE);
const m = await meta(1n);
check('名前 "Orbit \\"1\\" #1"', m.name === 'Orbit "1" #1');
check('animation_url が HTML', Buffer.from(m.animation_url.split(',')[1], 'base64').toString() === h);
check('image はサイトの画像', m.image === 'https://pixmint.mederu.art/code/1/1/image.png');
check('trait に Seed・Edition・Supply', m.attributes.some((a) => a.trait_type === 'Seed' && a.value === t1[2]) && m.attributes.some((a) => a.trait_type === 'Supply' && a.value === 3));
// 前置きの JS を実際に動かして、同じ seed なら同じ乱数か
const run = (hash) => { const window = {}; const M = Object.create(Math); new Function('window', 'Math', prelude(hash, 1, 1, 3).replace(/^.*?<script>/, '').replace('</script>', ''))(window, M); return [M.random(), M.random(), window.pixmint.rand()]; };
const a1 = run(t1[2]), a2 = run(t1[2]), b1 = run(t2[2]);
check('同じ seed なら同じ乱数・違えば違う', JSON.stringify(a1) === JSON.stringify(a2) && a1[0] !== b1[0] && a1.every((v) => v >= 0 && v < 1));
// 最悪の大きさ（48 KB）の tokenURI
await tx('mint', [2n], { from: erin });
const gb = await view('tokenURI', [4n]);
check(`48 KB の tokenURI が読める (gas ${gb.gas.toLocaleString()})`, gb.v.length > 80_000);

// 作者の設定
check('作者以外は値段を変えられない', !(await tx('setSeriesPrice', [1n, 0n], { from: erin })).ok);
check('上限は増やせない', !(await tx('setSeriesSupply', [1n, 4], { from: carol })).ok);
check('mint 済みより減らせない', !(await tx('setSeriesSupply', [1n, 2], { from: carol })).ok);
r = await tx('createSeries', [code('x'), 'Closed', 0, 5, 0n], { from: carol });
await tx('setSeriesOpen', [3n, false], { from: carol });
check('閉じたシリーズは mint できない', !(await tx('mint', [3n], { from: erin })).ok);

// 二次販売
await tx('list', [1n, ETH], { from: erin });
const c1 = await bal(carol), e1 = await bal(erin);
r = await tx('buy', [1n], { from: frank, value: ETH });
check('二次販売: 作者 5%・売り手 92.5%', r.ok && (await bal(carol)) - c1 === ETH / 20n && (await bal(erin)) - e1 === ETH * 925n / 1000n);
check('ERC-2981 は作者 5%', (await view('royaltyInfo', [1n, ETH])).v[1] === ETH / 20n);

// owner
check('作成料の上限を超えられない', !(await tx('setSeriesFee', [CAP + 1n])).ok);
check('他人は作成料を変えられない', !(await tx('setSeriesFee', [1n], { from: erin })).ok);
await tx('setSeriesFee', [CAP]);
check('作成料を払えば作れる', (await tx('createSeries', [code('y'), 'Paid', 0, 1, 0n], { from: dave, value: CAP })).ok);

console.log(fail ? `\n${fail} failed` : '\nall ok');
process.exit(fail ? 1 : 0);
