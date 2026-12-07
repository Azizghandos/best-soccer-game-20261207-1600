# Senja Cup

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Azizghandos/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Azizghandos/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

Street soccer at dusk in a harbour town. **Senja FC** (amber) take on **Teluk FC** (teal), five a side, two minutes on the clock — first to three goals wins the Senja Cup. Built as an entry for the [best soccer game bounty on make.fun](https://make.fun/bounty/best-soccer-game-20261207-1600).

## How to play

Open `game/index.html` in a desktop browser (or run `node serve.ts` and open http://localhost:8080). No network, no build step — the whole game is static files under `game/`, with all sounds synthesised in the browser.

You play Senja FC. The ring marks the player you control; control passes to the Senja player nearest the ball whenever possession changes.

| Input | Action |
| --- | --- |
| WASD / arrow keys | Move the controlled player |
| Shift | Sprint (drains stamina; it recovers when you stop) |
| Space / left-click | Pass — toward the mouse, or to the most forward open teammate |
| J / right-click | Shoot — aim with the mouse, or at the far corner |
| Q | Switch to the teammate nearest the ball |
| Enter / click | Kick off |
| R | Play again after full time |

## What is in the game

- A full match: kickoff countdown, a two-minute clock, first to three goals, and a full-time screen with the result.
- Passing, pressing, shooting and stamina — sprinting wins the ball back faster but leaves a player blown, so patient build-up beats chasing.
- Shots rise off the turf (the ball's shadow stays behind), passes travel along the ground, and the crowd jumps and roars when a goal goes in, with confetti over the goal.
- Teammate and opponent AI: goalkeepers hold their line and dive at shots, defenders press and mark goal-side, forwards shoot when close and lay the ball off when pressed.
- Synthesised sounds only — kick thumps, the referee's whistle, and the crowd — no audio files.

## Screenshots

Staged deterministically with `?shot=` so they are reproducible:

- `1-cover.jpg` — `?shot=cover`: a forward about to shoot, 1–1, 01:12 left
- `2-play.jpg` — `?shot=play`: a passing build-up in midfield, 0–0
- `3-goal.jpg` — `?shot=goal`: the GOAL! banner, confetti and a jumping crowd, 2–1
- `4-end.jpg` — `?shot=end`: full time, Senja Cup won 3–2

## Credits

An original game: code, art, names and sounds written for this entry. No libraries, no copied assets, no commercial game copied.
