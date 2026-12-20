// pixmint code — 読み出し（lib/codeRead.ts）と送信のフック
'use client';
import { useState } from 'react';
import { useAccount, useSwitchChain, useWriteContract } from 'wagmi';
import { codeChain } from './chains';
import { CODE_ABI, codeClient } from './codeRead';

export * from './codeRead';

/** 送信（チェーン切り替え → 送信 → 確定待ち）。確定した receipt を返す */
export function useCodeTx(chainId: number) {
  const { chainId: walletChain } = useAccount();
  const { switchChainAsync } = useSwitchChain();
  const { writeContractAsync } = useWriteContract();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function send(functionName: string, args: unknown[], value?: bigint) {
    setBusy(true);
    setError(null);
    try {
      if (walletChain !== chainId) await switchChainAsync({ chainId });
      const hash = await writeContractAsync({ chainId, address: codeChain(chainId)!.address, abi: CODE_ABI, functionName, args, value });
      const r = await codeClient(chainId).waitForTransactionReceipt({ hash });
      if (r.status !== 'success') throw new Error('Transaction failed');
      return r;
    } catch (e) {
      const msg = (e as { shortMessage?: string }).shortMessage ?? (e as Error).message;
      setError(msg.split('\n')[0]);
      return null;
    } finally {
      setBusy(false);
    }
  }
  return { send, busy, error };
}

