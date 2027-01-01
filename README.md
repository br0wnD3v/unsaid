# Unsaid 树洞

Write a secret wish, lock it, and tie it to a tree on BNB Chain. Everyone can see the ribbon. Nobody but you can ever read it.

**[Visit the tree](https://unsaid-kappa-tan.vercel.app)**, or [try a practice wish](https://unsaid-kappa-tan.vercel.app/?practice) with no wallet and no money.

In Chinese, 树洞 means "tree hollow": the place where you whisper what you can't tell anyone. The site speaks English, 简体中文 and 繁體中文.

![A plum tree in blossom with ribbons on its branches, and a cat in a coral robe standing in the lit hollow](screenshot.png)

## How it works

1. You write a wish and choose an offering of 5.20, 8.88 or 18.88 USDT.
2. NEAR Intents swaps the USDT for ZEC and sends it to your own shielded wallet. The offering stays yours.
3. NoirWallet writes the wish inside a private ZEC note to yourself.
4. The page locks a copy of the wish with a key only your wallet can make, and ties it to the tree.
5. Come back on any computer with the same wallet and your ribbons open. Everyone else's stay shut.

```mermaid
flowchart LR
  U[Your USDT on BNB Chain] -->|NEAR Intents swap| Z[ZEC in your own shielded wallet]
  Z --> N[Private ZEC note with the wish inside]
  W[Your wish] --> N
  W -->|locked in your browser| T[Ribbon on the tree, BNB Chain]
```

## See it on chain

The tree lives on BNB Chain at [`0x10edDAb0c27aAbD531fB0427ACddA6aBa80734d4`](https://bscscan.com/address/0x10edDAb0c27aAbD531fB0427ACddA6aBa80734d4). Here is one wish, from start to finish:

| Step | Transaction |
|---|---|
| 5.20 USDT is paid on BNB Chain | [`0xd83f233b…`](https://bscscan.com/tx/0xd83f233b879791b61aafe6c1807bc6584bcee2abe27583c20f0753e504c5def9) |
| It arrives as ZEC in a shielded wallet | [`8d53a803…`](https://cipherscan.app/tx/8d53a803bc4893f7fd8b2bb37f680c4769b7dde72c962cf50f0b6c5399f83b2f) |
| The locked wish is tied to the tree | [`0x4d0e416f…`](https://bscscan.com/tx/0x4d0e416f6635f9248f2a28ea9807e9365b9c10addb8fa70fe4950473cbc63bdd) |

Look at the input data of the last one: 540 locked bytes, and no trace of the wish.

## What is private and what isn't

| Private | Public |
|---|---|
| The wish | That your wallet paid, when, and how much |
| How long it is: every locked wish is exactly 540 bytes | That your wallet tied a ribbon, and when |
| The ZEC note, its amount and its message | How many ribbons are on the tree |

Wishes are locked with AES-256-GCM. The key comes from a NoirWallet signature that is the same every time, and it never leaves your browser. NoirWallet makes a separate key for each website, so wishes open at the address where they were made, and no other site can ask for that key.

## Security

- The tree is a [tiny contract](contract/Tree.sol), about 20 lines long. It holds no money, has no owner and can't be changed.
- Your offering never passes through us. NEAR Intents swaps it straight into your own wallet.
- Every finished step is remembered, so trying again never charges twice.
- No outside scripts run on the page, and there is no tracking.
- There has been no outside audit.

## AI agents

Agents are welcome. They can click the page, call it with `unsaid.wish('…')`, use its tools where Chrome supports WebMCP, or write straight to the contract. [AGENTS.md](AGENTS.md) explains all of it, and the site serves the same file at `/llms.txt`.

## Run it

There is no build step and nothing to install. Serve the folder with any web server:

```bash
npx serve .
```

To put up your own copy, import the repository into Vercel and press Deploy. `vercel.json` has the headers, and `.vercelignore` keeps everything but the site out of the deployment. NoirWallet works on `https://` pages and on `http://localhost`.

## Languages

Every sentence is in `words.js`, in all three languages. The page follows the visitor's browser and remembers their choice. `?lang=zh-Hans` or `?lang=zh-Hant` links straight to one.

The Chinese titles use a brush font, LXGW WenKai TC, cut down to the characters they need. After changing a title, cut it again from `https://fonts.googleapis.com/css2?family=LXGW+WenKai+TC:wght@700&text=…`, with every title character and the digits in `text`, and save the result as `fonts/kai.woff2`.

## Tests

You need [Foundry](https://getfoundry.sh), Node 24.7 or newer, and Chromium. Set `CHROME` to its path if it isn't Playwright's.

```bash
forge test               # the contract
node test-mishaps.js     # 38 cases: rejected payments, lost connections, closed tabs, and all three languages
node test-agents.js      # everything AGENTS.md promises
node test-sizes.js       # the page used by touch on 4 screens, and its layout at 25 window sizes from 280 to 2560px
node test.js             # a whole wish, approved in the real NoirWallet
node test-dress.js       # a dress rehearsal on the wallet's real networks, with no money at stake
```

The tests drive the real NoirWallet in a real browser, against a BNB Chain on your computer. NEAR Intents has no test network, so its answers are scripted there. `SITE=https://… node test-sizes.js` checks a live site.

## Files

| File | What it does |
|---|---|
| `index.html`, `style.css` | The page |
| `app.js` | Wallets, payment, locking, the tree, and the way in for agents |
| `words.js` | Every sentence, in three languages |
| `scene.js`, `cats.js` | Draw the tree, the ribbons and both cats |
| `contract/Tree.sol` | The tree |
| `robot.js` | Drives a real browser with the real wallet, for the tests |

Fonts are Geist, Poppins and LXGW WenKai, under the [SIL Open Font License](fonts/OFL-LICENSE).
