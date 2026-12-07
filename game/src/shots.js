// Staged scenes for screenshots: each one sets the world to a readable
// moment (a live match, the formation screen, a corner with the aim, the
// final whistle) and says which screen to paint. `?shot=cover|formation|
// setpiece|fulltime&seed=N` stages the scene, paints it twice and sets
// window.__shotReady so a headless browser can capture it.
import { PITCH, TEAMS } from './config.js';
import { FORMATIONS } from './formations.js';
import { PHASE_FULL_TIME, PHASE_PLAY, PHASE_SET_PIECE, SET_CORNER } from './world.js';
import { SCREEN_FORMATION, SCREEN_FULL_TIME, SCREEN_PLAY } from './render.js';

function scatterMatch(world, random) {
  const { state, ball, players } = world;
  state.phase = PHASE_PLAY;
  state.elapsed = 67;
  state.minute = 67;
  state.scoreHome = 1;
  state.scoreAway = 0;
  state.shotsHome = 6;
  state.shotsAway = 4;
  state.setPiecesHome = 3;
  state.setPiecesAway = 2;
  state.saves = 2;
  state.crowd = 0.55;
  state.message = 'Sao Vang dan truoc — phan cong ben canh phai!';
  // Spread the outfield players across the pitch like a real attack.
  const homeSpots = [
    [0.30, 0.50],
    [0.48, 0.22],
    [0.52, 0.78],
    [0.66, 0.42],
    [0.74, 0.62],
  ];
  const awaySpots = [
    [0.24, 0.50],
    [0.42, 0.68],
    [0.55, 0.30],
    [0.62, 0.55],
    [0.70, 0.82],
  ];
  for (const teamKey of ['home', 'away']) {
    const squad = world.teamPlayers(teamKey);
    const spots = teamKey === 'home' ? homeSpots : awaySpots;
    squad.forEach((player, i) => {
      if (player.goalkeeper) {
        const gx = TEAMS[teamKey].attackRight ? PITCH.x + 26 : PITCH.x + PITCH.width - 26;
        player.x = gx;
        player.y = PITCH.y + PITCH.height / 2;
        return;
      }
      const spot = spots[i];
      player.x = PITCH.x + spot[0] * PITCH.width + (random() - 0.5) * 30;
      player.y = PITCH.y + spot[1] * PITCH.height + (random() - 0.5) * 30;
    });
  }
  // The ball is mid-pass from the home winger toward the striker.
  const winger = world.teamPlayers('home')[3];
  const striker = world.teamPlayers('home')[4];
  ball.x = (winger.x + striker.x) / 2;
  ball.y = (winger.y + striker.y) / 2;
  ball.vx = 260;
  ball.vy = 60;
  ball.z = 0;
  state.controlledIndex = 3;
  winger.hasBall = false;
  striker.hasBall = false;
}

export function stageShot(name, world, random) {
  const { state, ball } = world;
  if (name === 'formation') {
    state.formationIndex = 0;
    state.phase = 'formation';
    return { screen: SCREEN_FORMATION };
  }
  if (name === 'setpiece') {
    scatterMatch(world, random);
    state.scoreHome = 1;
    state.scoreAway = 1;
    state.minute = 78;
    state.elapsed = 78;
    const spot = world.cornerSpot('home', true);
    world.startSetPiece(SET_CORNER, 'home', spot);
    state.setPiece.aimX = PITCH.x + PITCH.width - 90;
    state.setPiece.aimY = PITCH.y + PITCH.height / 2 - 40;
    state.setPiece.power = 74;
    state.message = 'Phat goc! Ngam vao diem roi, bam Space khi thanh luc vao vung xanh.';
    return { screen: SCREEN_PLAY };
  }
  if (name === 'fulltime') {
    scatterMatch(world, random);
    state.phase = PHASE_FULL_TIME;
    state.elapsed = 90;
    state.minute = 90;
    state.scoreHome = 2;
    state.scoreAway = 1;
    state.shotsHome = 9;
    state.shotsAway = 7;
    state.setPiecesHome = 5;
    state.setPiecesAway = 3;
    state.saves = 4;
    state.message = 'Het gio! Tran dau ket thuc.';
    ball.x = PITCH.x + PITCH.width / 2;
    ball.y = PITCH.y + PITCH.height / 2;
    ball.vx = 0;
    ball.vy = 0;
    return { screen: SCREEN_FULL_TIME };
  }
  // Default: the cover — a live match in full flow.
  scatterMatch(world, random);
  return { screen: SCREEN_PLAY };
}

export { FORMATIONS };
