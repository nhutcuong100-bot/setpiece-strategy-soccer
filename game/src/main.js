// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between three screens: formation, play and full time.
//
// ?seed=N fixes the crowd and the bounces. ?shot=cover|formation|setpiece|
// fulltime (with &seed=N) stages that scene instead of running the loop,
// paints it twice and sets window.__shotReady for a screenshot.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, PHASE_FORMATION, PHASE_FULL_TIME, PHASE_PLAY } from './world.js';
import { ACTION_CONFIRM, createInput } from './input.js';
import { createRenderer, SCREEN_FORMATION, SCREEN_FULL_TIME, SCREEN_PLAY } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function runShot(name) {
  const scene = stageShot(name, world, createRandom(seed));
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_FORMATION;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function syncScreen() {
    if (world.state.phase === PHASE_FORMATION) screen = SCREEN_FORMATION;
    else if (world.state.phase === PHASE_FULL_TIME) screen = SCREEN_FULL_TIME;
    else screen = SCREEN_PLAY;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    while (accumulator >= STEP) {
      const before = world.state.phase;
      world.step(STEP, input);
      accumulator -= STEP;
      if (world.state.phase !== before) {
        syncScreen();
        if (world.state.phase === PHASE_FULL_TIME) {
          announce(`Het gio. Ti so ${world.state.scoreHome} - ${world.state.scoreAway}.`);
        } else if (world.state.phase === PHASE_PLAY && before === PHASE_FORMATION) {
          announce('Tran dau bat dau. Space chuyen, J sut, K xoac bong.');
        }
      }
      // Enter on the full-time screen returns to the formation screen.
      if (screen === SCREEN_FULL_TIME && world.state.phase === PHASE_FORMATION) {
        syncScreen();
      }
    }
    // A confirm press on the formation screen starts the match; the world
    // consumes the same press, so sync here too.
    syncScreen();
    renderer.draw(world, screen);
    // Keep the live region honest about the score once a second.
    if (Math.floor(now / 1000) !== Math.floor((now - 16) / 1000)) {
      announce(
        screen === SCREEN_FORMATION
          ? 'Chon doi hinh. Tab doi doi hinh, Enter ra san.'
          : `Phut ${world.state.minute}. ${world.state.scoreHome} - ${world.state.scoreAway}.`,
      );
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) accumulator = 0;
  });

  announce('Set-Piece Strategy. Chon doi hinh, Tab doi, Enter ra san.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
