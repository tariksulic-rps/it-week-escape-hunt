# Customize

Everything you normally change is at the top of [`apps-script/Code.gs`](../apps-script/Code.gs). After a change: save, then **Deploy → Manage deployments → Edit → New version**.

## Places and riddles

`GATES` holds the 5 QR cards (layers 2, 3, 5, 7, 9):

```js
2: { code: 'BK7Q', place: 'Library (with the CIPHER KEY card)', where: 'Thousands of pages, very little noise. ...' },
```

- `place`: only shown on the organiser sheet and on the card (for you).
- `where`: the riddle the team gets when the layer is locked.
- `code`: the secret inside the QR code. If you change it, reprint that card. Use 4 letters/numbers.

## Layer 1 password

Stored only as a hash in `POSTER_HASH`. Use `makeHash` (see [SETUP.md](SETUP.md), step 2). The text the students see is in `puzzle_()`, `case 0`.

## Texts, titles and success messages

- `TITLES`, `DIFFS` (EASY / MEDIUM / HARD) and `SUCCESS` (message after each layer) are near the top.
- The story, puzzle text and hint of every layer are in the function `puzzle_()`, one `case` per layer (0 = layer 1).

## Word lists, cipher key, server log, stair cards

These live in the `DATA` line at the very bottom of Code.gs, and they are made by [`tools/build_data.py`](../tools/build_data.py):

```bash
python3 tools/build_data.py            # same result as the file in this repo
python3 tools/build_data.py --seed 7   # a new cipher key and new stair numbers
```

Copy the printed `const DATA = ...;` line over the last line of Code.gs. In `build_data.py` you can change:

- `BANK`: all words the game may use as passwords (IT words in easy English)
- `LOG`: the 14 lines of the SERVER LOG poster (must contain every letter used by the layer 3 words)
- `CARDS`: the letters on the stair cards (layer 4 words may only use these letters)
- `FINAL_C`: candidates for the master password (layer 9)

**If you change the seed, `LOG` or `CARDS`, reprint the CIPHER KEY, SERVER LOG and stair cards.** Then run the tests:

```bash
node tools/test/flow.js
```

## Timing and penalties

| Setting | Default |
|---|---|
| `HINT_PENALTY_MIN` | 5 minutes per hint |
| `WRONG_LIMIT` / `LOCK_SECONDS` | 3 wrong answers → 30 s lock |
| `TERMINAL_TRIES` | 4 guesses on the terminal, then new words + lock |

## Look and feel

The phone page is `App.html`, the TV is `Tv.html`. Colors are CSS variables at the top of each file (`--green`, `--yellow`, ...). Fonts come from Google Fonts (Press Start 2P and JetBrains Mono).
