// pixmint code — コードのシリーズとエディションの読み出し（サーバーでも使える。送信は lib/code.ts）（contracts/PixMintCode.sol）
import { createPublicClient, type Abi, type PublicClient } from 'viem';
import art from './PixMintCode.json';
import { CODE_CHAINS, codeChain, rpcTransport } from './chains';

export const CODE_ABI = art.abi as Abi;
type Hex = `0x${string}`;

const clients = new Map<number, PublicClient>();
export function codeClient(chainId: number): PublicClient {
  let c = clients.get(chainId);
  if (!c) {
    const p = codeChain(chainId);
    if (!p) throw new Error(`code: chain ${chainId} is not configured`);
    c = createPublicClient({ chain: p.chain, transport: rpcTransport(chainId, { batch: true }) }) as PublicClient;
    clients.set(chainId, c);
  }
  return c;
}
const rd = <T,>(chainId: number, functionName: string, args: unknown[] = []) =>
  codeClient(chainId).readContract({ address: codeChain(chainId)!.address, abi: CODE_ABI, functionName, args }) as Promise<T>;

export interface SeriesView {
  chainId: number;
  id: bigint;
  creator: Hex;
  createdAt: number;
  royaltyBps: number;
  maxSupply: number;
  minted: number;
  open: boolean;
  price: bigint;
  title: string;
}

export interface EditionView {
  chainId: number;
  id: bigint;
  series: bigint;
  number: number;
  seed: Hex;
  owner: Hex;
  listing: bigint;
}

const hexToUtf8 = (h: Hex) => new TextDecoder().decode(Uint8Array.from((h.slice(2).match(/../g) ?? []).map((b) => parseInt(b, 16))));

export async function readSeries(chainId: number, id: bigint): Promise<SeriesView> {
  const [s, title] = await Promise.all([
    rd<[Hex, number, number, number, number, boolean, bigint]>(chainId, 'series', [id]),
    rd<string>(chainId, 'seriesTitle', [id]),
  ]);
  return { chainId, id, creator: s[0], createdAt: Number(s[1]), royaltyBps: s[2], maxSupply: s[3], minted: s[4], open: s[5], price: s[6], title };
}

export const readCode = async (chainId: number, sid: bigint) => hexToUtf8(await rd<Hex>(chainId, 'code', [sid]));
/** トークンの HTML（コントラクトが前置きを付けたもの。表示はいつもこれ） */
export const readHtml = async (chainId: number, id: bigint) => hexToUtf8(await rd<Hex>(chainId, 'html', [id]));

export async function readEdition(chainId: number, id: bigint): Promise<EditionView> {
  const [t, owner, listing] = await Promise.all([
    rd<[number, number, Hex]>(chainId, 'tokens', [id]),
    rd<Hex>(chainId, 'ownerOf', [id]),
    rd<bigint>(chainId, 'listings', [id]),
  ]);
  return { chainId, id, series: BigInt(t[0]), number: t[1], seed: t[2], owner, listing };
}

export const readTotals = async (chainId: number) => ({
  series: await rd<bigint>(chainId, 'totalSeries'),
  minted: await rd<bigint>(chainId, 'totalMinted'),
});
export const readSeriesFee = (chainId: number) => rd<bigint>(chainId, 'seriesFee');

/** シリーズのエディション（新しい順に最大 limit 件）。新しいトークンから順に見て、scan 件まで探す */
export async function seriesEditions(chainId: number, sid: bigint, limit = 24, scan = 400): Promise<{ id: bigint; number: number; seed: Hex }[]> {
  const total = Number(await rd<bigint>(chainId, 'totalMinted'));
  const out: { id: bigint; number: number; seed: Hex }[] = [];
  for (let hi = total; hi >= 1 && out.length < limit && total - hi < scan; hi -= 50) {
    const ids = Array.from({ length: Math.min(50, hi) }, (_, i) => BigInt(hi - i));
    const rows = await Promise.all(ids.map((id) => rd<[number, number, Hex]>(chainId, 'tokens', [id]).then((t) => ({ id, s: t[0], number: t[1], seed: t[2] }))));
    for (const r of rows) if (BigInt(r.s) === sid && out.length < limit) out.push({ id: r.id, number: r.number, seed: r.seed });
  }
  return out;
}

/** 全チェーンのシリーズ（新しい順）。code も読み、先に別の作家が出した同じコードなら copyOf にその場所を入れる */
export async function allSeries(): Promise<(SeriesView & { code: string; copyOf?: { chainId: number; id: bigint } })[]> {
  const per = await Promise.all(
    CODE_CHAINS.map(async (p) => {
      try {
        const n = await rd<bigint>(p.chain.id, 'totalSeries');
        return Promise.all(
          Array.from({ length: Number(n) }, async (_, i) => {
            const id = BigInt(i + 1);
            const [s, code] = await Promise.all([readSeries(p.chain.id, id), readCode(p.chain.id, id)]);
            return { ...s, code };
          }),
        );
      } catch {
        return [];
      }
    }),
  );
  const all = per.flat().sort((a, b) => a.createdAt - b.createdAt);
  const first = new Map<string, (typeof all)[number]>();
  const out = all.map((s) => {
    const f = first.get(s.code);
    if (!f) {
      first.set(s.code, s);
      return s;
    }
    return f.creator.toLowerCase() === s.creator.toLowerCase() ? s : { ...s, copyOf: { chainId: f.chainId, id: f.id } };
  });
  return out.reverse();
}

/** 同じコードのシリーズ（全チェーン）。作成前のコピー確認に使う */
export async function findSameCode(code: string): Promise<{ chainId: number; id: bigint; creator: Hex }[]> {
  return (await allSeries()).filter((s) => s.code === code).map(({ chainId, id, creator }) => ({ chainId, id, creator }));
}

export const seriesPath = (chainId: number, sid: bigint | number) => `/code/s/${chainId}/${sid}`;
export const editionPath = (chainId: number, id: bigint | number) => `/code/${chainId}/${id}`;

/** 一覧の見本に使う seed（シリーズごとに固定。エディションの seed とは別） */
export const sampleHash = (sid: bigint | number) => '0x' + BigInt(sid).toString(16).padStart(8, '0').repeat(8);
