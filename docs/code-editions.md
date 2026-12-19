# pixmint code — コードの作品とエディション（設計 2026-12-20）

masa の決定（2026-12-20）: 載せるチェーンは 3 つとも（Ethereum・Base・Etherlink）、サムネイルはサイトで作る画像、シリーズは誰でも作れる。
参考: quantum-pix（`~/antiggg/quantum-pix`）のコードモード（HTML 1 枚を data:text/html で保存・sandbox iframe で表示）。

## コントラクト `contracts/PixMintCode.sol`（新しいコレクション「pixmint code / PIXC」）
- **シリーズ** `createSeries(code, title, royaltyBps, maxSupply, price)`
  - コード（HTML、`<!DOCTYPE>` なし）は最大 48,000 バイト。24,000 バイトごとに SSTORE2 で保存し、消せず変えられない
  - 発行数は 1〜10,000。作者ができるのは、値段の変更・受付の開閉・上限を減らすことだけ
  - 作成料 `seriesFee`（荒らし対策、最初は 0）。上限は constructor の `maxSeriesFee` で決める（ETH と XTZ で同じソースを使うため）
- **エディション** `mint(seriesId)`。誰でも price を払って mint できる
  - seed = keccak(prevrandao, 直前の blockhash, コントラクト, シリーズ, 番号, mint した人)
  - 代金は mederu 手数料 2.5% を引いて作者へ。作者への送金はガスに上限をつけ、失敗したら `pending` に積む
- **表示** `html(id)` = 前置き ＋ コード
  - 前置きは `src/codePrelude.ts` と同じ文字列で、テストで一致を確かめる
  - 前置きは `window.pixmint = {hash, edition, series, supply, rand}` を作る。`Math.random` と `fxrand` / `fxhash` も seed で決まるものに差し替える（sfc32）
  - 同じトークンは、いつどこで開いても同じ絵になる
- **tokenURI**
  - `animation_url` = `data:text/html;base64,…`（オンチェーン）
  - `image` = `siteURL/<chainid>/<id>/image.png`（サイトが作る。オンチェーンではない）
  - trait: Series・Edition・Supply・Seed・Creator・Artist
- **二次販売**は v4 と同じ（手数料 2.5% ＋ 作者ロイヤリティ、ERC-2981 あり）。スタンプは対象外
- **owner ができること**: 作成料（上限まで）・手数料（上限 5%）・受付の開閉・siteURL・引き出しだけ

## テスト `npm run test:code`（ローカル EVM）
- 48,000 バイトのシリーズ作成は約 10.7M gas。1 tx の上限 16.7M に収まる
- エディションの mint は約 17.5 万 gas（初回）
- 48 KB の作品の tokenURI は約 9.5M gas（eth_call）。RPC の既定の上限には収まる

## これから（サイト）
- Pix に CODE タブを足す: エディタ、seed を変えて見るプレビュー（🎲）、容量ゲージ、シリーズ作成
- シリーズページ（mint ボタン・発行数）とエディションページ（sandbox iframe、CSP で通信なし）
- `/code/<chain>/<id>/image.png`: エディションの静止画。headless で描いて保存する方法を検討する
  - 例: Vercel 上の Chromium で 1 コマ撮ってキャッシュ。重ければ、mint 後にブラウザが撮った PNG を送る形
- コピー対策: `SeriesCreated` の codeHash が同じものを検出する。hide / block は `lib/moderation.ts` に足す
- 先に Sepolia・Base Sepolia・Etherlink Shadownet にデプロイして通しで試す
