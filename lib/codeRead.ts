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

/** シリーズのエディション（トークン id）。EditionMinted のログから */
export async function seriesEditions(chainId: number, sid: bigint): Promise<{ id: bigint; number: number }[]> {
  const total = await rd<bigint>(chainId, 'totalMinted');
  const ids = Array.from({ length: Number(total) }, (_, i) => BigInt(i + 1));
  const rows = await Promise.all(ids.map((id) => rd<[number, number, Hex]>(chainId, 'tokens', [id]).then((t) => ({ id, s: t[0], number: t[1] }))));
  return rows.filter((r) => BigInt(r.s) === sid).map(({ id, number }) => ({ id, number }));
}

/** 全チェーンのシリーズ（新しい順） */
export async function allSeries(): Promise<SeriesView[]> {
  const per = await Promise.all(
    CODE_CHAINS.map(async (p) => {
      try {
        const n = await rd<bigint>(p.chain.id, 'totalSeries');
        return Promise.all(Array.from({ length: Number(n) }, (_, i) => readSeries(p.chain.id, BigInt(i + 1))));
      } catch {
        return [];
      }
    }),
  );
  return per.flat().sort((a, b) => b.createdAt - a.createdAt);
}

export const seriesPath = (chainId: number, sid: bigint | number) => `/code/s/${chainId}/${sid}`;
export const editionPath = (chainId: number, id: bigint | number) => `/code/${chainId}/${id}`;

/** 一覧の見本に使う seed（シリーズごとに固定。エディションの seed とは別） */
export const sampleHash = (sid: bigint | number) => '0x' + BigInt(sid).toString(16).padStart(8, '0').repeat(8);
