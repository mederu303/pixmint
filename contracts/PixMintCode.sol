// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {Base64} from "@openzeppelin/contracts/utils/Base64.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";

/// @title pixmint code — コードの作品をシリーズで出し、mint ごとに seed の違うエディションを発行する
/// @notice
///  - アーティストはコード（HTML）を 1 回だけ載せてシリーズを作る（SSTORE2・消せない・変えられない）
///  - 誰でも price を払ってエディションを mint できる。mint ごとに seed（bytes32）が決まり、トークンに残る
///  - tokenURI の animation_url は、seed を入れた小さな前置き（pixmint.rand・Math.random の差し替え）＋ コードの HTML。
///    同じトークンはいつどこで開いても同じ絵になる
///  - image（一覧用の静止画）は pixmint のサイトが seed ごとに作る画像の URL（オンチェーンではない）
///  - Ethereum・Base・Etherlink で同じソース。シリーズ作成料の上限だけ constructor で決める（ETH と XTZ の違い）
///  - owner ができるのは、シリーズ作成料（上限まで）・販売手数料（上限 5%）・受付の開閉・サイト URL・手数料の引き出しだけ
contract PixMintCode is ERC721, Ownable2Step, ReentrancyGuard {
    using Strings for uint256;

    error BadCode();
    error BadTitle();
    error BadName();
    error BadRoyalty();
    error BadFee();
    error BadSupply();
    error WrongPrice();
    error MintClosed();
    error SoldOut();
    error NotCreator();
    error NotTokenOwner();
    error NotListed();
    error NoSeries();

    event SeriesCreated(uint256 indexed seriesId, address indexed creator, bytes32 codeHash, uint256 maxSupply, uint256 price);
    event SeriesUpdated(uint256 indexed seriesId, uint256 price, bool open, uint256 maxSupply);
    event EditionMinted(uint256 indexed id, uint256 indexed seriesId, uint256 number, address indexed minter, bytes32 seed);
    event Listed(uint256 indexed id, address indexed seller, uint256 price);
    event Unlisted(uint256 indexed id);
    event Sold(uint256 indexed id, address indexed seller, address indexed buyer, uint256 price);
    event NameSet(address indexed account, string name);

    string public constant PLATFORM = "pixmint by mederu.art";
    /// @notice コードの上限（バイト）。1 回の tx のガス上限（約 16.7M）に収まる大きさ
    uint256 public constant MAX_CODE = 48_000;
    /// @dev SSTORE2 の 1 個あたり（コントラクトの大きさの上限 24,576 から先頭の 0x00 を引いた範囲）
    uint256 private constant CHUNK = 24_000;
    uint256 public constant MAX_SUPPLY = 10_000;
    uint256 public constant MAX_TITLE = 96;
    uint256 public constant MAX_NAME = 48;
    uint256 public constant MAX_ROYALTY_BPS = 1000; // 作者ロイヤリティの上限 10%
    uint256 public constant MAX_FEE_BPS = 500; // mederu 手数料の上限 5%
    /// @notice シリーズ作成料の上限（荒らし対策）。チェーンの通貨に合わせて deploy 時に決める
    uint256 public immutable MAX_SERIES_FEE;

    struct Series {
        address creator;
        uint40 createdAt;
        uint16 royaltyBps;
        uint32 maxSupply;
        uint32 minted;
        bool open;
        uint256 price;
    }

    struct Token {
        uint32 series;
        uint32 number; // シリーズ内の番号（1 から）
        bytes32 seed;
    }

    uint256 public totalSeries;
    uint256 public totalMinted;
    uint256 public seriesFee;
    bool public mintOpen = true;
    uint16 public feeBps = 250; // mederu 手数料 2.5%（一次販売・二次販売とも）
    uint256 public platformBalance;
    mapping(address => uint256) public pending;
    /// @notice 作品ページの URL の頭。external_url = siteURL/<chainid>/<id>、image = siteURL/<chainid>/<id>/image.png
    string public siteURL = "https://pixmint.mederu.art/code";

    mapping(uint256 => Series) public series;
    mapping(uint256 => string) private _titles;
    mapping(uint256 => address[]) private _chunks;
    mapping(uint256 => Token) public tokens;
    mapping(address => string) public displayName;
    mapping(uint256 => uint256) public listings;

    constructor(address owner_, uint256 maxSeriesFee) ERC721("pixmint code", "PIXC") Ownable(owner_) {
        MAX_SERIES_FEE = maxSeriesFee;
    }

    // ───────────────────────── シリーズ ─────────────────────────

    /// @param code HTML（先頭の <!DOCTYPE> は付けない。前置きが付ける）。1〜MAX_CODE バイト
    /// @param title シリーズ名（UTF-8 96 bytes・制御文字不可・変更不可）
    /// @param maxSupply 発行数の上限（1〜10,000。あとから減らすことだけできる）
    /// @param price 1 枚の値段（あとから変えられる）
    function createSeries(bytes calldata code, string calldata title, uint16 royaltyBps, uint32 maxSupply, uint256 price)
        external
        payable
        returns (uint256 sid)
    {
        if (!mintOpen) revert MintClosed();
        if (msg.value != seriesFee) revert WrongPrice();
        if (code.length == 0 || code.length > MAX_CODE) revert BadCode();
        if (bytes(title).length == 0 || bytes(title).length > MAX_TITLE || !_validText(bytes(title))) revert BadTitle();
        if (royaltyBps > MAX_ROYALTY_BPS) revert BadRoyalty();
        if (maxSupply == 0 || maxSupply > MAX_SUPPLY) revert BadSupply();

        sid = ++totalSeries;
        address[] storage ch = _chunks[sid];
        for (uint256 o; o < code.length; o += CHUNK) {
            uint256 e = o + CHUNK < code.length ? o + CHUNK : code.length;
            ch.push(_write(code[o:e]));
        }
        series[sid] = Series(msg.sender, uint40(block.timestamp), royaltyBps, maxSupply, 0, true, price);
        _titles[sid] = title;
        platformBalance += msg.value;
        emit SeriesCreated(sid, msg.sender, keccak256(code), maxSupply, price);
    }

    function setSeriesPrice(uint256 sid, uint256 price) external {
        Series storage s = _own(sid);
        s.price = price;
        emit SeriesUpdated(sid, price, s.open, s.maxSupply);
    }

    function setSeriesOpen(uint256 sid, bool open) external {
        Series storage s = _own(sid);
        s.open = open;
        emit SeriesUpdated(sid, s.price, open, s.maxSupply);
    }

    /// @notice 発行数の上限を減らす（増やせない。持っている人のために）
    function setSeriesSupply(uint256 sid, uint32 maxSupply) external {
        Series storage s = _own(sid);
        if (maxSupply > s.maxSupply || maxSupply < s.minted || maxSupply == 0) revert BadSupply();
        s.maxSupply = maxSupply;
        emit SeriesUpdated(sid, s.price, s.open, maxSupply);
    }

    function _own(uint256 sid) private view returns (Series storage s) {
        s = series[sid];
        if (s.creator != msg.sender) revert NotCreator();
    }

    // ───────────────────────── エディションの mint ─────────────────────────

    /// @notice エディションを 1 枚 mint する。代金は mederu 手数料を引いてシリーズの作者へ
    function mint(uint256 sid) external payable nonReentrant returns (uint256 id) {
        Series storage s = series[sid];
        if (s.creator == address(0)) revert NoSeries();
        if (!mintOpen || !s.open) revert MintClosed();
        if (s.minted >= s.maxSupply) revert SoldOut();
        if (msg.value != s.price) revert WrongPrice();

        uint32 number = ++s.minted;
        id = ++totalMinted;
        // seed: 直前のブロックと乱数ビーコン・シリーズ・番号・mint した人から。作者にも狙った結果は出せない
        bytes32 seed = keccak256(
            abi.encodePacked(block.prevrandao, blockhash(block.number == 0 ? 0 : block.number - 1), address(this), sid, number, msg.sender)
        );
        tokens[id] = Token(uint32(sid), number, seed);
        _mint(msg.sender, id);
        emit EditionMinted(id, sid, number, msg.sender, seed);

        uint256 fee = (msg.value * feeBps) / 10_000;
        platformBalance += fee;
        if (msg.value > fee) _payCapped(s.creator, msg.value - fee);
    }

    // ───────────────────────── 読み出し ─────────────────────────

    /// @notice シリーズのコード（載せたときのまま）
    function code(uint256 sid) public view returns (bytes memory out) {
        address[] storage ch = _chunks[sid];
        if (ch.length == 0) revert NoSeries();
        uint256 len;
        for (uint256 i; i < ch.length; ++i) len += ch[i].code.length - 1;
        out = new bytes(len);
        uint256 o;
        for (uint256 i; i < ch.length; ++i) {
            address p = ch[i];
            uint256 l = p.code.length - 1;
            assembly {
                extcodecopy(p, add(add(out, 32), o), 1, l)
            }
            o += l;
        }
    }

    function seriesTitle(uint256 sid) public view returns (string memory) {
        if (series[sid].creator == address(0)) revert NoSeries();
        return _titles[sid];
    }

    /// @notice トークンの HTML（前置き ＋ コード）。サイトも marketplace もこれを表示する
    function html(uint256 id) public view returns (bytes memory) {
        _requireOwned(id);
        Token memory t = tokens[id];
        return abi.encodePacked(_prelude(t, series[t.series].maxSupply), code(t.series));
    }

    /// @dev seed から決まる乱数（sfc32）を pixmint.rand / Math.random / fxrand に入れる。
    ///      src/codePrelude.ts の prelude() と同じ文字列（テストで確かめる）
    function _prelude(Token memory t, uint256 supply) private pure returns (bytes memory) {
        return abi.encodePacked(
            '<!DOCTYPE html><meta charset="utf-8"><script>(function(){var H="',
            Strings.toHexString(uint256(t.seed), 32),
            '",N=',
            uint256(t.number).toString(),
            ",S=",
            uint256(t.series).toString(),
            ",T=",
            supply.toString(),
            ";function f(a,b,c,d){return function(){a|=0;b|=0;c|=0;d|=0;var t=(a+b|0)+d|0;d=d+1|0;a=b^b>>>9;b=c+(c<<3)|0;c=c<<21|c>>>11;c=c+t|0;return(t>>>0)/4294967296}}"
            "function p(i){return parseInt(H.substr(2+i*8,8),16)}var r=f(p(0),p(1),p(2),p(3));for(var i=0;i<12;i++)r();"
            "window.pixmint={hash:H,edition:N,series:S,supply:T,rand:r};window.fxhash=H;window.fxrand=r;Math.random=r})();</script>"
        );
    }

    function tokenURI(uint256 id) public view override returns (string memory) {
        bytes memory h = html(id);
        Token memory t = tokens[id];
        Series memory s = series[t.series];
        string memory base = string.concat(siteURL, "/", block.chainid.toString(), "/", id.toString());
        bytes memory json = abi.encodePacked(
            '{"name":"',
            _escape(bytes(_titles[t.series])),
            " #",
            uint256(t.number).toString(),
            '","description":"Fully on-chain generative code art made with ',
            PLATFORM,
            '. The code is stored in the contract; each edition runs it with its own seed.","external_url":"',
            base,
            '","image":"',
            base,
            '/image.png","animation_url":"data:text/html;base64,',
            Base64.encode(h)
        );
        json = abi.encodePacked(
            json,
            '","attributes":[{"trait_type":"Series","value":"',
            _escape(bytes(_titles[t.series])),
            '"},{"trait_type":"Edition","value":',
            uint256(t.number).toString(),
            '},{"trait_type":"Supply","value":',
            uint256(s.maxSupply).toString(),
            '},{"trait_type":"Seed","value":"',
            Strings.toHexString(uint256(t.seed), 32),
            '"},{"trait_type":"Creator","value":"',
            Strings.toHexString(s.creator),
            '"},',
            _artistAttr(s.creator),
            '{"trait_type":"Storage","value":"Fully On-Chain Code"},{"trait_type":"Platform","value":"',
            PLATFORM,
            '"}]}'
        );
        return string.concat("data:application/json;base64,", Base64.encode(json));
    }

    function contractURI() external view returns (string memory) {
        bytes memory json = abi.encodePacked(
            '{"name":"pixmint code","description":"Fully on-chain generative code art, made with ',
            PLATFORM,
            '. The code lives in the contract; every edition runs it with its own seed.","external_link":"',
            siteURL,
            '"}'
        );
        return string.concat("data:application/json;base64,", Base64.encode(json));
    }

    function _artistAttr(address creator) private view returns (bytes memory) {
        bytes memory n = bytes(displayName[creator]);
        if (n.length == 0) return "";
        return abi.encodePacked('{"trait_type":"Artist","value":"', _escape(n), '"},');
    }

    function _escape(bytes memory s) private pure returns (bytes memory out) {
        uint256 extra;
        for (uint256 i; i < s.length; ++i) if (s[i] == '"' || s[i] == "\\") ++extra;
        if (extra == 0) return s;
        out = new bytes(s.length + extra);
        uint256 j;
        for (uint256 i; i < s.length; ++i) {
            if (s[i] == '"' || s[i] == "\\") out[j++] = "\\";
            out[j++] = s[i];
        }
    }

    // ───────────────────────── 表示名 ─────────────────────────

    function setName(string calldata name) external {
        bytes calldata n = bytes(name);
        if (n.length > MAX_NAME) revert BadName();
        if (n.length >= 2 && n[0] == "0" && (n[1] == "x" || n[1] == "X")) revert BadName();
        for (uint256 i; i < n.length; ++i) if (n[i] == ".") revert BadName();
        if (!_validText(n)) revert BadName();
        displayName[msg.sender] = name;
        emit NameSet(msg.sender, name);
    }

    /// @dev 正しい UTF-8 で制御文字が無いこと（PixMint4 と同じ）
    function _validText(bytes calldata t) internal pure returns (bool) {
        uint256 n = t.length;
        uint256 i;
        while (i < n) {
            uint8 c = uint8(t[i]);
            if (c < 0x80) {
                if (c < 0x20 || c == 0x7f) return false;
                ++i;
                continue;
            }
            uint256 len;
            uint8 lo = 0x80;
            uint8 hi = 0xbf;
            if (c >= 0xc2 && c <= 0xdf) {
                len = 2;
            } else if (c >= 0xe0 && c <= 0xef) {
                len = 3;
                if (c == 0xe0) lo = 0xa0;
                else if (c == 0xed) hi = 0x9f;
            } else if (c >= 0xf0 && c <= 0xf4) {
                len = 4;
                if (c == 0xf0) lo = 0x90;
                else if (c == 0xf4) hi = 0x8f;
            } else {
                return false;
            }
            if (i + len > n) return false;
            uint8 c1 = uint8(t[i + 1]);
            if (c1 < lo || c1 > hi) return false;
            for (uint256 k = 2; k < len; ++k) {
                uint8 ck = uint8(t[i + k]);
                if (ck < 0x80 || ck > 0xbf) return false;
            }
            i += len;
        }
        return true;
    }

    // ───────────────────────── ロイヤリティ（ERC-2981） ─────────────────────────

    function royaltyInfo(uint256 id, uint256 salePrice) external view returns (address, uint256) {
        Series memory s = series[tokens[id].series];
        return (s.creator, (salePrice * s.royaltyBps) / 10_000);
    }

    function supportsInterface(bytes4 iid) public view override returns (bool) {
        return iid == 0x2a55205a || super.supportsInterface(iid);
    }

    // ───────────────────────── 二次販売（pixmint 内） ─────────────────────────
    // 内訳: mederu 手数料 feeBps ＋ 作者ロイヤリティ（作者自身が売るときは無し）＋ 残りが売り手

    function list(uint256 id, uint256 price) external {
        if (ownerOf(id) != msg.sender) revert NotTokenOwner();
        if (price == 0) revert WrongPrice();
        listings[id] = price;
        emit Listed(id, msg.sender, price);
    }

    function unlist(uint256 id) external {
        if (ownerOf(id) != msg.sender) revert NotTokenOwner();
        delete listings[id];
        emit Unlisted(id);
    }

    function buy(uint256 id) external payable nonReentrant {
        uint256 price = listings[id];
        if (price == 0) revert NotListed();
        if (msg.value != price) revert WrongPrice();
        address seller = ownerOf(id);
        Series memory s = series[tokens[id].series];

        uint256 fee = (price * feeBps) / 10_000;
        uint256 royalty = seller == s.creator ? 0 : (price * s.royaltyBps) / 10_000;

        _transfer(seller, msg.sender, id);
        platformBalance += fee;
        if (royalty != 0) _payCapped(s.creator, royalty);
        _pay(seller, price - fee - royalty);
        emit Sold(id, seller, msg.sender, price);
    }

    /// @dev 作者は売買の当事者ではないので、ガスに上限をつけて返り値も写さない。失敗したら pending へ
    function _payCapped(address to, uint256 amt) private {
        bool ok;
        assembly {
            ok := call(30000, to, amt, 0, 0, 0, 0)
        }
        if (!ok) pending[to] += amt;
    }

    function _pay(address to, uint256 amt) private {
        (bool ok, ) = to.call{value: amt}("");
        if (!ok) pending[to] += amt;
    }

    function claim() external nonReentrant {
        uint256 amt = pending[msg.sender];
        pending[msg.sender] = 0;
        (bool ok, ) = msg.sender.call{value: amt}("");
        require(ok);
    }

    function _update(address to, uint256 id, address auth) internal override returns (address from) {
        from = super._update(to, id, auth);
        if (from != address(0) && listings[id] != 0) {
            delete listings[id];
            emit Unlisted(id);
        }
    }

    // ───────────────────────── owner ─────────────────────────

    function setSeriesFee(uint256 fee) external onlyOwner {
        if (fee > MAX_SERIES_FEE) revert WrongPrice();
        seriesFee = fee;
    }

    function setFeeBps(uint16 bps) external onlyOwner {
        if (bps > MAX_FEE_BPS) revert BadFee();
        feeBps = bps;
    }

    function setMintOpen(bool open) external onlyOwner {
        mintOpen = open;
    }

    function setSiteURL(string calldata url) external onlyOwner {
        siteURL = url;
    }

    function withdraw(address payable to) external onlyOwner nonReentrant {
        uint256 amt = platformBalance;
        platformBalance = 0;
        (bool ok, ) = to.call{value: amt}("");
        require(ok);
    }

    // ───────────────────────── SSTORE2 ─────────────────────────

    function _write(bytes calldata d) private returns (address p) {
        bytes memory c = abi.encodePacked(hex"61", uint16(d.length + 1), hex"80600a3d393df300", d);
        assembly {
            p := create(0, add(c, 32), mload(c))
        }
        if (p == address(0)) revert BadCode();
    }
}
