# Set-Piece Strategy — Bong da 5v5

A 5v5 soccer game for the make.fun best-soccer-game bounty. Original teams,
players, stadium and art — nothing copied from a commercial game.

**Sao Vang FC vs Song Xanh FC, San Co Lua. 90 minutes, 5v5, keyboard + mouse,
offline static files, no network requests.**

## The idea

Most soccer games reward chasing the ball. This one rewards shaping the
move: pick a formation before kick-off, build through passing, and win it
from set pieces.

- **Formation first.** Choose 2-1-1 attack, 1-2-1 balanced or 1-1-2 defence
  before the match. The formation decides where your runners go on corners
  and free kicks.
- **Set pieces with an aim.** Corners and free kicks pause into an aim phase:
  move the target reticle with the mouse or arrow keys while the power meter
  sweeps, and kick when it sits in the green.
- **Timed shooting.** Press J to start the shot meter, press J again inside
  the green window for a hard, true shot — a perfect hit in the gold sliver
  flies like a rocket. A rushed shot sprays wide.
- **A goalkeeper who reads the game.** He holds the line between the ball
  and the goal, shuffles across it, dives at shots aimed wide of him, and
  punts upfield when he gathers the ball.
- **Stamina and support.** Sprint with Shift to beat a man, but it drains
  stamina. Teammates make runs ahead of the ball instead of chasing it.

## Controls

| Key | Action |
|---|---|
| Tab | Change formation (formation screen) |
| Enter | Kick off / play again |
| WASD / Arrows | Move the controlled player (ringed) |
| Space | Pass to the best-placed teammate |
| J | Start the shot meter, press again to shoot |
| K | Tackle / lunge for the ball |
| Shift | Sprint (drains stamina) |
| Mouse | Aim a set piece, click to shoot |

## Play

```text
node serve.ts   # then open http://localhost:8080
```

Screenshots are staged from the game itself:
`?shot=cover|formation|setpiece|fulltime&seed=42`.

## Layout

```text
game/index.html        the page (canvas + status line)
game/src/config.js     tuning numbers, teams, squads
game/src/formations.js the three formations
game/src/random.js     seeded random for replays
game/src/input.js      keyboard + mouse
game/src/world.js      match rules, physics, AI, set pieces
game/src/render.js     everything drawn on the canvas
game/src/shots.js      staged scenes for screenshots
game/src/main.js       boot and the fixed-step loop
main.ts                hands game/ + screenshots/ to make.fun
vendor/makefun-game.ts the kit's dossier library, unchanged
```

License: MIT.
