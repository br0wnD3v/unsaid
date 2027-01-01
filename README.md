# Unsaid 树洞

Write a secret wish, lock it, and tie it to a tree on BNB Chain. Everyone can see the ribbon. Nobody but you can ever read it.

In Chinese, 树洞 means "tree hollow": the place where you whisper what you can't tell anyone. The site speaks English, 简体中文 and 繁體中文, and explains everything a first-time visitor needs.

![A plum tree in blossom with ribbons on its branches, and a cat in a coral robe standing in the lit hollow](screenshot.png)

## How it works

1. You write a wish and choose an offering of 5.20, 8.88 or 18.88 USDT.
2. NEAR Intents swaps the USDT for ZEC and sends it to your own shielded wallet. The offering stays yours.
3. NoirWallet writes the wish inside a private ZEC note to yourself.
4. The page locks a copy of the wish with a key only your wallet can make, and ties it to the tree contract.
5. Come back on any computer with the same wallet and your ribbons open. Everyone else's stay shut.

```mermaid
flowchart LR
  U[Your USDT on BNB Chain] -->|NEAR Intents swap| Z[ZEC in your own shielded wallet]
  Z --> N[Private ZEC note with the wish inside]
  W[Your wish] --> N
  W -->|locked in your browser| T[Ribbon on the tree, BNB Chain]
```

## What is private and what isn't

| Private | Public |
|---|---|
| The wish | That your wallet paid, when, and how much |
| How long it is: every locked wish is exactly 540 bytes | That your wallet tied a ribbon, and when |
| The ZEC note, its amount and its message | How many ribbons are on the tree |

Wishes are locked with AES-256-GCM. The key comes from a NoirWallet signature that is the same every time, and it never leaves your browser.

**Wishes only open at the web address where they were made,** because NoirWallet makes a different key for each site.

## Mainnet and Testnet

The switch at the top of the page picks the network. Each one loads as its own page, so they can't mix, and the page stops if the wallet is on the other network.

| | Mainnet | Testnet |
|---|---|---|
| BNB Chain | Chain 56 | Chain 97 |
| Tree contract | [`0x10edDAb0c27aAbD531fB0427ACddA6aBa80734d4`](https://bscscan.com/address/0x10edDAb0c27aAbD531fB0427ACddA6aBa80734d4) | [The same address](https://testnet.bscscan.com/address/0x10edDAb0c27aAbD531fB0427ACddA6aBa80734d4) |
| Offering | Real USDT, swapped by NEAR | None. NEAR Intents has no testnet |
| Private note | Real ZEC | Free test ZEC |
| You need | NoirWallet, USDT and a little BNB | NoirWallet in Testnet Mode, [test ZEC](https://zcash-faucet.vercel.app) and [test BNB](https://www.bnbchain.org/en/testnet-faucet) |

No wallet? Add `?net=practice` to the address. Practice needs no wallet or money, and contacts nobody.

## AI agents

Agents are welcome. They can click the page, call it with `unsaid.wish('…')`, use its tools where Chrome supports WebMCP, or skip the website and write to the contract. [AGENTS.md](AGENTS.md) explains all of it, and the site serves the same file at `/llms.txt`.

## Run it

There is no build step and nothing to install. Serve the folder with any web server:

```bash
npx serve .
```

NoirWallet only talks to `https://` pages and `http://localhost`.

## Put it on Vercel

Import the repository and deploy. The defaults are right: no framework, no build command. `vercel.json` has one security rule, that no outside scripts can run on the page, and `.vercelignore` keeps everything but the site out of the deployment.

Pick the web address you'll keep before people make wishes. NoirWallet makes a different key for each site, so a wish made at one address can't be opened at another.

## Languages

Every sentence is in `words.js`, in all three languages. The page follows the visitor's browser and remembers their choice. `?lang=zh-Hans` or `?lang=zh-Hant` links straight to one.

The Chinese titles use a brush font, LXGW WenKai TC, cut down to the characters they need. After changing a title, cut it again from `https://fonts.googleapis.com/css2?family=LXGW+WenKai+TC:wght@700&text=…`, with every title character and the digits in `text`, and save the result as `fonts/kai.woff2`. A missing character falls back to the reader's own font.

## Test it

You need [Foundry](https://getfoundry.sh), Node 24.7 or newer, and Chromium. Set `CHROME` to its path if it isn't Playwright's.

```bash
forge test               # the contract
node test-mishaps.js     # 46 cases: everything that can go wrong, both networks, all three languages
node test-agents.js      # everything AGENTS.md promises, tried for real
node test-sizes.js       # the page used by touch on 4 screens, and its layout at 25 window sizes from 280 to 2560px
SITE=https://unsaid-kappa-tan.vercel.app/ node test-sizes.js   # the same, on the live site
node test.js             # the whole loop, approved in the real NoirWallet, on a BNB Chain on your computer
NET=test node test.js    # the same for the Testnet side
node test-dress.js       # the wallet in real-network mode with the page's real settings, and no real money
```

The tests download NoirWallet 2.3.2, check its checksum, and make throwaway wallets in `.cache/`. They serve the page with the same headers as Vercel. NEAR's swap can't be tested without real money, so its answers are scripted here.

## Files

| File | What it does |
|---|---|
| `index.html`, `style.css` | The page |
| `app.js` | Wallets, payment, locking, the tree, both networks, and the way in for agents |
| `words.js` | Every sentence, in three languages |
| `scene.js`, `cats.js` | Draw the tree, the ribbons and both cats |
| `contract/Tree.sol` | The tree. It holds no money, has no owner and can't be changed |
| `robot.js` | Drives a real browser with the real wallet, for the tests |

## Status

The full loop has been run once with real money on Mainnet: [the ribbon being tied](https://bscscan.com/tx/0x4d0e416f6635f9248f2a28ea9807e9365b9c10addb8fa70fe4950473cbc63bdd). The code and contract have not been audited. Desktop Chrome with NoirWallet is the only supported setup.

Fonts are Geist, Poppins and LXGW WenKai, under the [SIL Open Font License](fonts/OFL-LICENSE).
