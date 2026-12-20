// pixmint — ヘルプページの中身（EN / JP）。数値はコントラクトの値と揃えること
//   mederu 手数料 2.5%（上限 5%・コントラクトに固定）/ ロイヤリティ 0〜10% / ラン上限 2,048 / タイトル 96 bytes / 表示名 48 bytes

export interface HelpItem {
  q: string;
  a: string[]; // 段落。先頭が "- " の行は箇条書き、"| " で始まる行は表の行（| で区切る）
}
export interface HelpSection {
  id: string;
  title: string;
  lead?: string;
  items: HelpItem[];
}

export const HELP: Record<'en' | 'ja', HelpSection[]> = {
  en: [
    {
      id: 'onchain',
      title: 'Truly fully on-chain',
      lead: 'Your pixels live inside the blockchain itself — not on IPFS, not on our server.',
      items: [
        {
          q: 'What does "fully on-chain" mean here?',
          a: [
            'When you mint, the pixel data is written into the chain\'s state (the same place balances live). The image itself is never stored anywhere: every time a wallet or marketplace asks for it, the pixmint contract rebuilds the SVG from that data on the spot.',
            '- No IPFS, no pinning service, no image server.',
            '- Even if pixmint.mederu.art disappears, the work can be read and rendered straight from the contract (data(id) / svg(id) / tokenURI(id)).',
            '- Nobody — including mederu — can change or delete a work after it is minted. There is no function for it in the contract.',
          ],
        },
        {
          q: 'Isn\'t most "on-chain" NFT art already like this?',
          a: [
            'Often not. Many "on-chain" works only store a short IPFS link on-chain; the actual image (or the JSON that holds it) sits on IPFS and disappears if nobody keeps pinning it.',
            'pixmint stores the pixels themselves. Storing raw SVG would be expensive, so pixmint uses a compact format: a small palette plus runs of same-colored pixels. A typical 32×32 piece is about 300 bytes instead of ~1,500 bytes of SVG.',
          ],
        },
        {
          q: 'How permanent is it — Ethereum vs Base?',
          a: [
            '| Chain | Lasts as long as… | Cost |',
            '| Ethereum | Ethereum exists. Contract state is kept by every full node. | Higher gas |',
            '| Base | Base and its nodes keep running. Base is an L2; its data posted to Ethereum is not kept forever. | Much cheaper |',
            'Choose Ethereum for the pieces you want to last the longest; choose Base to mint freely and often.',
          ],
        },
        {
          q: 'Why does it say "Too detailed to render on-chain"?',
          a: [
            'A work can have up to 2,048 runs (a run = consecutive pixels of the same color in a row). Beyond that, rendering the image would cost more gas than a single transaction allows, so other contracts could not read it.',
            'Normal pixel art uses a few hundred runs. If you hit the limit, press "Fit on-chain" in the mint panel: it merges tiny specks into the colors around them until it fits (undo with ⌘Z). By hand: fewer overlapping stamps, larger flat areas, or merging similar shades all help.',
          ],
        },
      ],
    },
    {
      id: 'money',
      title: 'Royalties & where the money goes',
      items: [
        {
          q: 'How much does minting cost?',
          a: ['Minting is free — you only pay the network gas. The panel on the Pix page shows the cost on each chain before you mint.', 'Minting a stamp adds a 0.001 ETH registration fee (to keep spam out; the contract caps it at 0.01 ETH).'],
        },
        {
          q: 'How are sales on pixmint split?',
          a: [
            'When a work is sold through pixmint (a work page → Buy), the contract splits the payment automatically:',
            '| Sale | mederu fee | Artist royalty | Seller receives |',
            '| First sale (artist sells) | 2.5% | — | 97.5% |',
            '| Resale (collector sells) | 2.5% | 0–10% (set at mint) | the rest |',
            'Example: a resale at 1 ETH with a 5% royalty → 0.025 ETH to mederu, 0.05 ETH to the artist, 0.925 ETH to the seller.',
            'The mederu fee can never exceed 5% — that cap is fixed in the contract.',
          ],
        },
        {
          q: 'Stamp royalties — how do stamp artists get paid?',
          a: [
            'When a work that uses community stamps sells on pixmint, 8% of the price is split equally among the artists of the stamps it uses (the same model as materials on mederu.ART). This comes before the seller\'s share, on first sales and every resale.',
            '| Sale (1 ETH, stamps by A and B) | mederu fee | Artist royalty | Stamp artists | Seller receives |',
            '| First sale (artist sells) | 2.5% | — | A 4% · B 4% | 89.5% |',
            '| Resale (5% royalty) | 2.5% | 5% | A 4% · B 4% | 84.5% |',
            '- Official stamps (by mederu) pay no one, so mederu is never paid twice.',
            '- You are not paid for your own stamps in your own work, and a seller who is also a stamp artist is left out of that sale\'s split.',
            '- Stamps are recorded automatically when you stamp them in Pix, up to 16 per work, and only stamps from the chain you mint on count.',
            '- Like the artist royalty, the stamp split is guaranteed only on pixmint. Outside marketplaces only see the artist royalty.',
            '- The 8% is fixed in the contract and cannot be changed.',
          ],
        },
        {
          q: 'What about OpenSea and other marketplaces?',
          a: [
            'pixmint works are standard ERC-721 tokens, so they can be shown and traded elsewhere. The artist royalty is declared to marketplaces (ERC-2981), but most marketplaces now leave paying it up to the buyer.',
            'Royalties are only guaranteed when the work is sold on pixmint. mederu takes no fee on sales elsewhere.',
          ],
        },
        {
          q: 'Can I change my royalty or title later?',
          a: ['No. Title and royalty are written at mint and are permanent, like the image itself. Your display name, however, can be changed any time.'],
        },
      ],
    },
    {
      id: 'mint',
      title: 'How to mint',
      items: [
        {
          q: 'Steps',
          a: [
            '- Connect a wallet (top right). Browser extensions such as MetaMask, Rabby or Phantom work.',
            '- Draw your piece on the Pix page. The "On-chain image" preview shows exactly what will be stored.',
            '- Add a title (optional, up to 96 bytes — about 32 Japanese characters). Untitled works are named "pixmint #id".',
            '- Choose the resale royalty (0 / 2.5 / 5 / 7.5 / 10%).',
            '- Choose the chain (Ethereum or Base) and press Mint. Confirm in your wallet.',
            '- When it finishes, open the work page. From there you can list it for sale.',
          ],
        },
        {
          q: 'How do I sell or cancel a listing?',
          a: [
            'Open your work page, enter a price in ETH and press List. To stop selling, press Cancel listing. If the work is transferred, its listing is cancelled automatically.',
          ],
        },
        {
          q: 'How do I set my display name?',
          a: [
            'Wallet menu (top right) → Display name. It replaces your address on works and lists, and appears as "Artist" on marketplaces. Without one, pixmint shows your .eth name, then your Basename, then your address. Names are saved per chain.',
          ],
        },
      ],
    },
    {
      id: 'draw',
      title: 'Using Pix (the drawing page)',
      items: [
        {
          q: 'Tools',
          a: [
            '| Tool | What it does |',
            '| Pen | Paints the current color. Dragging fills the gaps between cells. ⌘+click (Ctrl+click) draws a straight line from the last point; hold Option (Alt) to paint mirrored left-right. |',
            '| Eraser | Clears cells to the background color. |',
            '| Fill | Fills the connected area of the same color. |',
            '| Picker | Picks a color from the canvas, then switches back to Pen. |',
            '| Select | Drag a box to select. Drag inside it to move; copy, cut and paste with ⌘C / ⌘X / ⌘V. |',
            '| Stamp | Stamps a pixel-art picture. See "Stamps" below. |',
            '| Box / Oval | Drag corner to corner. Shift makes a square or circle. Choose outline or filled in the left column. |',
            '| Undo / Redo | Steps back and forward (up to 50 steps). |',
            '| Image | Turns a PNG, JPEG or SVG into pixels (you can also drop or paste one onto the canvas). |',
            '| Clear | Clears the whole canvas with a bang (can be undone). |',
          ],
        },
        {
          q: 'Colors & palettes',
          a: [
            '- Click a swatch to use it. The big chip and hex field show the current color.',
            '- Change the color (chip or hex) while a swatch is selected, and the swatch changes too — build your own palette. ↺ resets that palette.',
            '- BG sets the background color. Erased and unpainted cells use it.',
            '- 7 palettes of 30 colors: neon, earth, gameboy, kawaii, kidcore, holo, vaporwave.',
          ],
        },
        {
          q: 'Grid size',
          a: [
            '- 8, 16, 32, 48, 64, 96 or 128 cells square. Changing the size clears the canvas (you will be asked first).',
            '- ODD adds one cell (9×9 up to 129×129) so there is a true center pixel, shown by a faint cross. Your drawing stays when you switch.',
            '- For detailed illustrations, 96×96 is often the sweet spot.',
          ],
        },
        {
          q: 'Stamps',
          a: [
            '- Choose Stamp (T), pick one of the 12 original pixel stamps, and click the canvas. Drag to stamp a trail like a brush. A faint preview shows where it lands.',
            '- R rotates 90°, F flips left-right, and 1× / 2× sets the size.',
            '- Hold Ctrl while clicking to flip just that stamp, and Shift to make it 2×.',
            '- Stamp-heavy pieces fit best on 64×64 to 96×96. On 128×128, many overlapping stamps (their outlines especially) can go over the on-chain limit; 2× stamps or "Fit on-chain" in the mint panel help.',
            '- Parts of each stamp take your current color, so you can tint them. Outlines and small details keep their own colors.',
          ],
        },
        {
          q: 'Community stamps',
          a: [
            '- Below the official stamps, Community lists stamps minted by artists on the chain you mint on (choose it in the mint panel or the wallet menu). They keep their artist\'s colors.',
            '- Stamps you place are recorded with your work when you mint, so their artists share 8% when it sells (see "Stamp royalties"). Switching chains after using stamps asks first, since they would no longer be recorded.',
            '- Clear, or changing the canvas size, empties the list of recorded stamps.',
          ],
        },
        {
          q: 'Mint your own stamp',
          a: [
            '- Draw at 8×8 or 16×16, tick "Mint as a stamp" in the mint panel, and give it a name (up to 32 bytes).',
            '- Empty cells (the background color) become transparent when the stamp is used, so draw anything you want to keep in other colors.',
            '- A stamp is a normal pixmint NFT you can sell; its royalty works like any other work. The stamp share always goes to you, the artist, even after you sell the stamp itself.',
          ],
        },
        {
          q: 'Sound',
          a: ['Stamps, fill, undo, redo and clear make little sounds. Turn them on or off with the Sound button at the bottom of the left column; the choice is remembered in this browser.'],
        },
        {
          q: 'Download PNG',
          a: [
            'The button at the bottom of the left column (or the S key) saves a PNG scaled to about 2048px with crisp pixels (no blur) — ready to post on X and other social media. It is just a picture of your drawing; it does not mint anything.',
          ],
        },
        {
          q: 'Is my drawing saved?',
          a: ['Your work in progress and edited palettes are kept in this browser. Clearing site data or using another browser starts fresh. Only minting stores it permanently.'],
        },
      ],
    },
    {
      id: 'code',
      title: 'Code editions',
      lead: 'Generative code art, fully on-chain: one series of code, a different seed for every edition.',
      items: [
        {
          q: 'How does a code series work?',
          a: [
            'Open Code → "+ New series", write HTML / JavaScript (Canvas or WebGL), and preview it with different seeds (🎲). Creating the series stores the code on-chain once; it can never be changed or deleted.',
            'Anyone can then mint an edition. Each mint gets its own seed, fixed forever, so every edition is a different picture made by the same code — and the same edition always looks the same.',
            '- Use pixmint.rand() (0–1) for randomness. Math.random is replaced by the same seeded generator, and fxrand / fxhash also work.',
            '- pixmint.hash (the seed), pixmint.edition, pixmint.supply are available too.',
            '- Up to 48,000 bytes of code and 10,000 editions per series. No external files: the work runs offline, from the chain only.',
          ],
        },
        {
          q: 'Prices, fees and royalties',
          a: [
            'The artist sets the edition price (can be free) and can change it or pause minting at any time. The number of editions can only be lowered, never raised.',
            '| Sale | mederu fee | Artist royalty | Seller / artist receives |',
            '| Edition mint | 2.5% | — | 97.5% to the artist |',
            '| Resale on pixmint | 2.5% | 0–10% | the rest to the seller |',
            'Creating a series is free for now (a small anti-spam fee can be set; the contract caps it at 0.01 ETH / 10 XTZ). You pay network gas: about 1.1M gas per 5 KB of code to create, about 0.15M gas per mint.',
          ],
        },
        {
          q: 'What is on-chain, and what is not?',
          a: [
            'The code, the seed of every edition and the HTML that runs it are on-chain: html(id) and the animation_url in tokenURI(id) come straight from the contract.',
            'The still image used in lists (image) is made by pixmint.mederu.art from the seed, because the code cannot be run on a server safely. Marketplaces that play animation_url show the real work.',
            'On this site the work runs in a sandbox with no network access, so it cannot touch your wallet or the page.',
          ],
        },
      ],
    },
    {
      id: 'keys',
      title: 'Keyboard shortcuts',
      items: [
        {
          q: 'Shortcuts',
          a: [
            '| Key | Action |',
            '| B | Pen |',
            '| E | Eraser |',
            '| G | Fill |',
            '| I | Picker |',
            '| M | Select (drag a box; drag inside it to move) |',
            '| ⌘C / ⌘X / ⌘V | Copy / cut / paste the selection |',
            '| ⌘A | Select all |',
            '| Arrow keys | Move the selection by one cell |',
            '| Enter / Esc | Place / cancel the moved or pasted pixels |',
            '| Delete | Erase the selection |',
            '| T | Stamp (R rotate · F flip) |',
            '| U / O | Box / Oval (Shift for square / circle) |',
            '| ⌘+click | Straight line from the last point (Pen, Eraser) |',
            '| Option (hold) | Mirror left-right (Pen, Eraser, Stamp) |',
            '| S | Save PNG |',
            '| ⌘Z / Ctrl+Z | Undo |',
            '| ⇧⌘Z / Ctrl+Y | Redo |',
            'Shortcuts are ignored while typing in a text field.',
          ],
        },
        {
          q: 'Turning an image into pixels',
          a: [
            'Drop an image (PNG, JPEG, GIF, WebP or SVG) onto the canvas, paste one with ⌘V, or use the Image button. It is fitted to the current grid size.',
            'Choose the number of colors, dithering, or "use current palette", then Place. It floats so you can move it before pressing Enter.',
            'Enlarged pixel art (such as a pixmint PNG) is detected and read cell by cell, so it stays sharp. The background color becomes transparent.',
            'If the result would be too detailed to render on-chain (over 2,048 runs), pixmint fixes it for you. "Balanced" (the default) tries several color counts and picks the one that looks closest to the original; "Keep colors" merges tiny specks into the colors around them; "Keep detail" uses fewer colors instead. For detailed illustrations, 96×96 is often the sweet spot.',
          ],
        },
      ],
    },
  ],

  ja: [
    {
      id: 'onchain',
      title: '本当のフルオンチェーン',
      lead: 'ドット絵はブロックチェーンそのものの中にあります。IPFS にも、私たちのサーバーにも置いていません。',
      items: [
        {
          q: '「フルオンチェーン」とはどういう意味？',
          a: [
            'mint すると、ピクセルのデータがチェーンの「状態（state）」——残高などと同じ場所——に書き込まれます。画像そのものはどこにも保存しません。ウォレットやマーケットが作品を表示しようとするたびに、pixmint のコントラクトがそのデータから SVG をその場で組み立てます。',
            '- IPFS もピン留めサービスも画像サーバーも使いません。',
            '- pixmint.mederu.art が無くなっても、作品はコントラクトから直接読み出して描けます（data(id) / svg(id) / tokenURI(id)）。',
            '- mint した作品は、mederu を含め誰も変更・削除できません。そのための関数がコントラクトにありません。',
          ],
        },
        {
          q: '「オンチェーン」をうたう NFT はみんなこうでは？',
          a: [
            '多くはそうではありません。チェーン上には IPFS への短いリンクしか無く、実際の画像（や画像を含む JSON）は IPFS 上にあって、誰もピン留めしなくなれば消えてしまう作りがよくあります。',
            'pixmint はピクセルそのものを置きます。SVG をそのまま置くと高くつくので、小さなパレット＋「同じ色が横に続く区間（ラン）」という詰めた形式で保存しています。ふつうの 32×32 の作品なら、SVG で約 1,500 bytes のところ約 300 bytes です。',
          ],
        },
        {
          q: 'どれくらい永く残る？ Ethereum と Base の違い',
          a: [
            '| チェーン | 残る条件 | 手数料 |',
            '| Ethereum | Ethereum が続く限り。コントラクトの状態は全ノードが保持します。 | 高め |',
            '| Base | Base とそのノードが動き続ける限り。Base は L2 で、Ethereum に送るデータは永久には保存されません。 | ずっと安い |',
            'いちばん永く残したい作品は Ethereum、気軽にたくさん mint するなら Base がおすすめです。',
          ],
        },
        {
          q: '「細かすぎてチェーン上で描けません」と出る',
          a: [
            '1作品のランは 2,048 までです（ラン＝横に同じ色が続く区間）。それを超えると画像を組み立てる計算が1トランザクションの gas 上限を超え、ほかのコントラクトから読めなくなります。',
            'ふつうのドット絵は数百ランです。上限に当たったら、色数を減らすか近い色をまとめてください。',
            'その場合は、mint の欄の「チェーンに収める」を押すと、小さな点を周りの色にまとめて上限に収めます（⌘Z で戻せます）。手で直すなら、スタンプの重ねすぎを減らす・同じ色の面を広くする・似た色をまとめる、が効きます。',
          ],
        },
      ],
    },
    {
      id: 'money',
      title: 'ロイヤリティとお金の流れ',
      items: [
        {
          q: 'mint にいくらかかる？',
          a: ['mint は無料です。かかるのはネットワークのガス代だけ。PIX（描くページ）の右の欄に、チェーンごとの費用が mint 前に出ます。', 'スタンプとして出すときだけ、登録の手数料 0.001 ETH がかかります（荒らし対策。上限 0.01 ETH はコントラクトで決まっています）。'],
        },
        {
          q: 'pixmint での売上はどう分けられる？',
          a: [
            'pixmint で売れたとき（作品ページ →「購入する」）、コントラクトが自動で分配します。',
            '| 販売 | mederu 手数料 | 作者ロイヤリティ | 売り手の受け取り |',
            '| 一次販売（作者が売る） | 2.5% | — | 97.5% |',
            '| 二次販売（コレクターが売る） | 2.5% | 0〜10%（mint 時に設定） | 残り |',
            '例: ロイヤリティ 5% の作品が 1 ETH で二次販売 → mederu 0.025 ETH・作者 0.05 ETH・売り手 0.925 ETH。',
            'mederu の手数料は 5% を超えられません。この上限はコントラクトに固定されています。',
          ],
        },
        {
          q: 'スタンプのロイヤリティ（スタンプの作者へ）',
          a: [
            'みんなのスタンプを使った作品が pixmint で売れると、売値の 8% を、使ったスタンプの作者の人数で等分して払います（mederu.ART の素材と同じ考え方）。一次販売でも、転売のたびにも払われます。',
            '| 販売（1 ETH・A と B のスタンプ） | mederu 手数料 | 作者ロイヤリティ | スタンプの作者 | 売り手の受け取り |',
            '| 一次販売（作者が売る） | 2.5% | — | A 4%・B 4% | 89.5% |',
            '| 二次販売（ロイヤリティ 5%） | 2.5% | 5% | A 4%・B 4% | 84.5% |',
            '- 公式スタンプ（mederu が出したもの）は、使っても誰にも払われません（手数料と二重にならないように）。',
            '- 自分のスタンプを自分の作品に使った分は、自分には払われません。売り手がスタンプの作者のときも、その人は外れます。',
            '- PIX でスタンプを押すと自動で記録されます。1 作品 16 個まで、ミントするチェーンのスタンプだけが数えられます。',
            '- 作者ロイヤリティと同じく、確実に払われるのは pixmint で売れたときだけです。外のマーケットでは作者ロイヤリティだけが申告されます。',
            '- 8% はコントラクトで決まっていて、変えられません。',
          ],
        },
        {
          q: 'OpenSea などでは？',
          a: [
            'pixmint の作品は標準の ERC-721 なので、他のマーケットでも表示・売買できます。作者ロイヤリティはマーケットに申告していますが（ERC-2981）、いまは多くのマーケットで支払いが買い手任せになっています。',
            'ロイヤリティが確実に支払われるのは pixmint で売れたときだけです。他のマーケットでの売買から mederu は手数料を取りません。',
          ],
        },
        {
          q: 'ロイヤリティやタイトルはあとで変えられる？',
          a: ['変えられません。タイトルとロイヤリティは mint 時に書き込まれ、絵と同じく永久です。表示名はいつでも変えられます。'],
        },
      ],
    },
    {
      id: 'mint',
      title: 'mint の仕方',
      items: [
        {
          q: '手順',
          a: [
            '- 右上でウォレットを接続します。MetaMask・Rabby・Phantom などのブラウザ拡張が使えます。',
            '- PIX（描くページ）で絵を描きます。右の「チェーンに載る絵」が、実際に保存される絵そのものです。',
            '- タイトルを入れます（任意・96 bytes まで＝日本語で約32文字）。無題なら「pixmint #番号」になります。',
            '- 二次販売のロイヤリティを選びます（0 / 2.5 / 5 / 7.5 / 10%）。',
            '- チェーン（Ethereum か Base）を選んで mint を押し、ウォレットで確認します。',
            '- 終わったら作品ページへ。そこから出品できます。',
          ],
        },
        {
          q: '出品するには？ やめるには？',
          a: ['作品ページで価格（ETH）を入れて「出品」。やめるときは「出品をやめる」。作品を譲渡すると出品は自動で取り消されます。'],
        },
        {
          q: '表示名を設定するには？',
          a: [
            '右上のウォレットメニュー →「表示名を設定」。作品や一覧でアドレスの代わりに表示され、マーケットでも「Artist」として出ます。設定していなければ .eth → Basename → アドレスの順で表示します。表示名はチェーンごとに保存されます。',
          ],
        },
      ],
    },
    {
      id: 'draw',
      title: 'PIX（描くページ）の使い方',
      items: [
        {
          q: '道具',
          a: [
            '| 道具 | できること |',
            '| ペン | いまの色で塗ります。ドラッグしてもマスが途切れません。⌘+クリック（Ctrl+クリック）で前に塗った位置から直線、Option（Alt）を押しながらで左右対称に塗れます。 |',
            '| 消しゴム | マスを消して背景色に戻します。 |',
            '| 塗りつぶし | つながった同じ色の範囲を塗ります。 |',
            '| スポイト | キャンバスの色を拾って、ペンに戻ります。 |',
            '| 選択 | 四角くドラッグして選びます。中をドラッグすると動かせます。⌘C / ⌘X / ⌘V でコピー・切り取り・貼り付け。 |',
            '| スタンプ | ドット絵のスタンプを押します（下の「スタンプ」）。 |',
            '| 四角 / 丸 | 角から角へドラッグ。Shift で正方形・正円。線か塗りかは左の列で選びます。 |',
            '| 戻す / やり直す | 1つ前に戻る・戻したものをやり直す（50回まで）。 |',
            '| 画像 | PNG・JPEG・SVG をドット絵にします（キャンバスへのドロップ・貼り付けでも）。 |',
            '| 全消し | キャンバスを全部消します。どかーん（戻せます）。 |',
          ],
        },
        {
          q: '色とパレット',
          a: [
            '- パレットの色をクリックで選択。大きなチップと16進コードがいまの色です。',
            '- パレットの色を選んだまま色（チップか16進コード）を変えると、その枠の色も変わります。自分のパレットが作れます。↺ でそのパレットを元に戻せます。',
            '- 「背景」で背景色を設定。消したマスや塗っていないマスはこの色になります。',
            '- パレットは30色×7種類: neon / earth / gameboy / kawaii / kidcore / holo / vaporwave。',
          ],
        },
        {
          q: 'グリッドサイズ',
          a: [
            '- 8・16・32・48・64・96・128 マス。サイズを変えるとキャンバスは消えます（先に確認が出ます）。',
            '- ODD を押すと1マス足して（9×9〜129×129）、ちょうど真ん中のマスができます。真ん中はうっすらした十字で示します。切り替えても絵は残ります。',
            '- 細かいイラストは 96×96 がちょうどよいことが多いです。',
          ],
        },
        {
          q: 'スタンプ',
          a: [
            '- 「スタンプ」（T）を選び、12種類のオリジナルのドット絵から1つ選んで、キャンバスをクリックします。ドラッグするとブラシのように続けて押せます。押す位置に薄く下見が出ます。',
            '- R で 90° 回す、F で左右反転、1× / 2× で大きさを変えます。',
            '- Ctrl を押しながらクリックするとその1回だけ左右反転、Shift を押しながらだと 2 倍になります。',
            '- スタンプをたくさん使う絵は、64×64〜96×96 がおすすめです。128×128 でスタンプを重ねすぎると、とくに輪郭の分だけランが増えて、チェーン上の上限を超えやすくなります。2× のスタンプや、mint の欄の「チェーンに収める」も役に立ちます。',
            '- スタンプの一部は今の色に染まります。輪郭や細かい部分は、もとの色のままです。',
          ],
        },
        {
          q: 'みんなのスタンプ',
          a: [
            '- 公式の下の「みんなのスタンプ」に、作家が出したスタンプが並びます。ミントするチェーン（ミントの欄かウォレットのメニューで選ぶ）のスタンプだけが出ます。色は作者が描いたままです。',
            '- 押したスタンプは mint のときに作品と一緒に記録され、売れると作者に 8% が分けられます（「スタンプのロイヤリティ」）。スタンプを使ったあとでチェーンを変えると、記録されなくなるので確認が出ます。',
            '- 全消し、またはキャンバスの大きさを変えると、記録するスタンプも空になります。',
          ],
        },
        {
          q: '自分のスタンプを出す',
          a: [
            '- 8×8 か 16×16 で描き、ミントの欄の「スタンプとして出す」にチェックを入れて、名前（32 バイトまで）を付けます。',
            '- 何も描いていないマス（背景の色）は、押したときに透明になります。残したい部分は背景と別の色で描いてください。',
            '- スタンプもふつうの pixmint の NFT で、売り買いできます。スタンプの分配は、スタンプを売ったあとも作者のあなたに届きます。',
          ],
        },
        {
          q: '音',
          a: ['スタンプ・塗りつぶし・戻す・やり直す・全消しで小さな音が鳴ります。左の列の一番下にある「音」のボタンでオン・オフでき、このブラウザに覚えておきます。'],
        },
        {
          q: 'PNG を保存',
          a: [
            '左の列の一番下のボタン（または S キー）で、約2048pxに拡大した PNG を保存します。ドットはぼけません。X などにそのまま投稿できます。ただの画像の保存で、mint はされません。',
          ],
        },
        {
          q: '描きかけは保存される？',
          a: ['描きかけの絵と編集したパレットは、このブラウザに残ります。サイトのデータを消したり別のブラウザで開いたりすると最初からです。永久に残すのは mint だけです。'],
        },
      ],
    },
    {
      id: 'code',
      title: 'コードのエディション',
      lead: 'コードの作品を、まるごとオンチェーンに。コードは 1 つのシリーズに、エディションごとに違う seed。',
      items: [
        {
          q: 'コードのシリーズのしくみ',
          a: [
            'Code →「+ 新しいシリーズ」で HTML / JavaScript（Canvas や WebGL）を書き、seed を変えながら（🎲）見られます。シリーズを作るとコードがオンチェーンに 1 回だけ保存され、あとから変えることも消すこともできません。',
            'そのあと誰でもエディションを mint できます。mint ごとに seed が決まって変わらないので、同じコードから 1 枚ずつ違う絵ができ、同じエディションはいつ開いても同じ絵です。',
            '- 乱数は pixmint.rand()（0〜1）。Math.random も同じ seed の乱数に置き換わり、fxrand / fxhash も使えます。',
            '- pixmint.hash（seed）・pixmint.edition・pixmint.supply も使えます。',
            '- コードは 48,000 バイトまで、発行数は 1 シリーズ 10,000 まで。外部ファイルは読めません（チェーンの中だけで動きます）。',
          ],
        },
        {
          q: '値段・手数料・ロイヤリティ',
          a: [
            'エディションの値段はアーティストが決めます（無料も可）。値段の変更と受付の停止はいつでもでき、発行数は減らすことだけできます。',
            '| 売れたとき | mederu 手数料 | 作者ロイヤリティ | 受け取り |',
            '| エディションの mint | 2.5% | — | 97.5% がアーティストへ |',
            '| pixmint での転売 | 2.5% | 0〜10% | 残りが売り手へ |',
            'シリーズの作成は今は無料です（荒らし対策の作成料を設定できます。上限は 0.01 ETH / 10 XTZ でコントラクトに固定）。ほかにネットワークのガス代がかかります: 作成はコード 5 KB で約 110 万 gas、mint は約 15 万 gas。',
          ],
        },
        {
          q: 'どこまでがオンチェーン？',
          a: [
            'コード、エディションごとの seed、それを動かす HTML はオンチェーンです。html(id) と tokenURI(id) の animation_url はコントラクトがそのまま返します。',
            '一覧に使う静止画（image）は、コードをサーバーで安全に動かせないため、pixmint.mederu.art が seed から作っています。animation_url を再生するマーケットでは本物の作品が見られます。',
            'このサイトでは作品を通信できない sandbox の中で動かすので、ウォレットやページには触れられません。',
          ],
        },
      ],
    },
    {
      id: 'keys',
      title: 'ショートカット',
      items: [
        {
          q: 'キー一覧',
          a: [
            '| キー | 操作 |',
            '| B | ペン |',
            '| E | 消しゴム |',
            '| G | 塗りつぶし |',
            '| I | スポイト |',
            '| M | 選択（四角くドラッグ。中をドラッグすると動かせる） |',
            '| ⌘C / ⌘X / ⌘V | 選んだ範囲のコピー / 切り取り / 貼り付け |',
            '| ⌘A | すべて選択 |',
            '| 矢印キー | 選んだ範囲を1マス動かす |',
            '| Enter / Esc | 動かした・貼り付けた絵を確定 / 取り消し |',
            '| Delete | 選んだ範囲を消す |',
            '| T | スタンプ（R 回す · F 反転） |',
            '| U / O | 四角 / 丸（Shift で正方形・正円） |',
            '| ⌘+クリック | 前に塗った位置から直線（ペン・消しゴム） |',
            '| Option（押しながら） | 左右対称（ペン・消しゴム・スタンプ） |',
            '| S | PNG を保存 |',
            '| ⌘Z / Ctrl+Z | 戻す |',
            '| ⇧⌘Z / Ctrl+Y | やり直す |',
            '文字を入力している間は効きません。',
          ],
        },
        {
          q: '画像をドット絵にする',
          a: [
            'キャンバスに画像（PNG・JPEG・GIF・WebP・SVG）をドロップするか、⌘V で貼り付けるか、「画像」ボタンで選びます。今のグリッドのサイズに合わせます。',
            '色数・ディザ・「今のパレットに寄せる」を選んで「置く」を押します。浮いた状態で置かれるので、動かしてから Enter で確定します。',
            '拡大したドット絵（pixmint の PNG など）は自動で見分けて、1マスずつ読み取るのでにじみません。背景と同じ色は透明にします。',
            '細かすぎてチェーン上で描けない（ラン 2,048 超え）ときは、自動で収めます。「バランス」（既定）は色数をいくつか試して元にいちばん近いものを選び、「色数を優先」は小さな点を周りの色にまとめ、「細部を優先」は代わりに色数を減らします。細かいイラストは 96×96 がちょうどよいことが多いです。',
          ],
        },
      ],
    },
  ],
};
