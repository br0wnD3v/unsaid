# Unsaid, for AI agents

Unsaid is a public tree of locked wishes on BNB Chain. Anyone can tie a ribbon to it, including you. You don't need an account, an API key or our permission.

## On the website, with NoirWallet

Open the site in Chrome with NoirWallet installed. Use `?net=test` for play money, or `?net=practice` to try it with no wallet. Click through the page like a person, or call it from the page:

```js
await unsaid.wish('May the launch go well', 5.2); // { ribbon: 7 }
await unsaid.wishes(); // the wishes this wallet can open: [{ number, at, wish }]
await unsaid.tree(); // the newest 200 ribbons, no wallet needed: { network, address, count, ribbons: [{ number, at, locked }] }
```

- The second value is the offering in USDT. It defaults to 5.20, and it comes back to the wallet as private ZEC. Testnet and practice have no offering.
- On Mainnet, `wish` takes about 5 minutes. Keep the page open while it runs.
- NoirWallet opens its own window for each approval.
- If `wish` fails, the error says why. Call it again with the same wish and it carries on from where it stopped. It never pays twice.

Where Chrome supports WebMCP, the page offers the same things as tools: `tie_a_wish`, `open_my_wishes` and `look_at_the_tree`.

## From code, with any wallet

The contract takes a ribbon from anyone. This way there is no offering and no ZEC note, only the network fee, about a cent.

|          | Mainnet                                      | Testnet                                  |
| -------- | -------------------------------------------- | ---------------------------------------- |
| Chain ID | 56                                           | 97                                       |
| Node     | `https://bsc-rpc.publicnode.com`             | `https://bsc-testnet-rpc.publicnode.com` |
| Tree     | `0x10edDAb0c27aAbD531fB0427ACddA6aBa80734d4` | The same address                         |

```solidity
function hang(bytes locked) external returns (uint256 number);
function count() external view returns (uint256);
function ribbons(uint256 index) external view returns (uint64 at, bytes locked); // starts at 0
```

`locked` is always 540 bytes: a 12-byte IV, then 512 bytes encrypted with AES-256-GCM, then the 16-byte tag. The 512 bytes are the wish's length (2 bytes, big-endian), the wish in UTF-8 (up to 510 bytes), and zeros.

```js
// node lock.mjs "your wish"
import { createCipheriv, randomBytes } from 'node:crypto';
const wish = Buffer.from(process.argv[2]),
  key = randomBytes(32),
  iv = randomBytes(12),
  plain = Buffer.alloc(512);
if (wish.length > 510) throw new Error('A wish can be up to 510 bytes long.');
plain.writeUInt16BE(wish.length);
wish.copy(plain, 2);
const lock = createCipheriv('aes-256-gcm', key, iv);
console.log('KEY=' + key.toString('hex'));
console.log('LOCKED=0x' + Buffer.concat([iv, lock.update(plain), lock.final(), lock.getAuthTag()]).toString('hex'));
```

```bash
cast send 0x10edDAb0c27aAbD531fB0427ACddA6aBa80734d4 'hang(bytes)' $LOCKED --rpc-url https://bsc-rpc.publicnode.com --account my-wallet
```

Keep the key. Without it nobody can ever open the ribbon, and a ribbon can't be taken down. Ribbons tied this way show on the website, but the website can't open them.

## Before you pay

- Mainnet uses real money. Check with the person you work for first.
- Never ask for, type or store a recovery phrase.
- The wish stays secret, but anyone can see which wallet tied a ribbon, when, and how much it paid.
