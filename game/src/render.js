// Everything the eye sees, and nothing else: the stands and crowd, the
// marked pitch, the two goals, the players and the ball, the scoreboard and
// clock, the timing-shot meter, the set-piece aim, and the three screens
// (formation, goal banner, full time). The world owns the rules; this file
// only paints the world's state.
import {
  BALL,
  CANVAS,
  GOAL,
  MATCH_MINUTES,
  PITCH,
  PLAYER,
  SHOT_METER,
  STADIUM,
  TEAMS,
} from './config.js';
import { FORMATIONS } from './formations.js';
import {
  PHASE_FORMATION,
  PHASE_FULL_TIME,
  PHASE_GOAL,
  PHASE_SET_PIECE,
  SET_CORNER,
} from './world.js';

export const SCREEN_FORMATION = 'formation';
export const SCREEN_PLAY = 'play';
export const SCREEN_FULL_TIME = 'fulltime';

const CROWD_ROWS = 3;

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

function drawCrowd(ctx, state, randomValue) {
  // The crowd is a field of dots whose excitement follows the match: a
  // goal makes them leap, a shot makes them rise.
  const excitement = state.crowd + state.crowdJump;
  ctx.save();
  for (let side = 0; side < 2; side += 1) {
    const top = side === 0 ? 18 : PITCH.y + PITCH.height + 14;
    for (let row = 0; row < CROWD_ROWS; row += 1) {
      for (let x = 26; x < CANVAS.width - 20; x += 16) {
        const wobble = Math.sin(x * 0.11 + row * 2.1 + randomValue) * 2;
        const jump = excitement > 0.7 ? Math.abs(Math.sin(x * 0.35 + row)) * 7 * excitement : 0;
        const hue = (x * 7 + row * 53 + side * 31) % 360;
        ctx.fillStyle = `hsl(${hue}, 55%, ${52 + (row % 2) * 8}%)`;
        ctx.beginPath();
        ctx.arc(x + wobble, top + row * 13 - jump, 4.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

function drawPitch(ctx) {
  ctx.fillStyle = '#2f9e44';
  ctx.fillRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
  // Mown stripes.
  for (let i = 0; i < 10; i += 1) {
    if (i % 2 === 0) continue;
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fillRect(PITCH.x + (i * PITCH.width) / 10, PITCH.y, PITCH.width / 10, PITCH.height);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH.x + PITCH.width / 2, PITCH.y);
  ctx.lineTo(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 70, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty areas, six-yard boxes and arcs, both ends.
  for (const side of [0, 1]) {
    const left = side === 0;
    const boxX = left ? PITCH.x : PITCH.x + PITCH.width - 150;
    ctx.strokeRect(boxX, PITCH.y + (PITCH.height - 300) / 2, 150, 300);
    const sixX = left ? PITCH.x : PITCH.x + PITCH.width - 60;
    ctx.strokeRect(sixX, PITCH.y + (PITCH.height - 190) / 2, 60, 190);
    const spotX = left ? PITCH.x + 105 : PITCH.x + PITCH.width - 105;
    ctx.beginPath();
    ctx.arc(spotX, PITCH.y + PITCH.height / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(spotX, PITCH.y + PITCH.height / 2, 58, left ? -Math.PI / 3 : Math.PI - Math.PI / 3, left ? Math.PI / 3 : Math.PI + Math.PI / 3);
    ctx.stroke();
    // Corner arcs.
    const cornerY = [PITCH.y, PITCH.y + PITCH.height];
    for (const cy of cornerY) {
      ctx.beginPath();
      ctx.arc(left ? PITCH.x : PITCH.x + PITCH.width, cy, 16, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawGoals(ctx) {
  const top = PITCH.y + (PITCH.height - GOAL.mouth) / 2;
  for (const side of [0, 1]) {
    const left = side === 0;
    const x = left ? PITCH.x - GOAL.depth : PITCH.x + PITCH.width;
    ctx.fillStyle = '#e9ecef';
    ctx.fillRect(x, top, GOAL.depth, GOAL.mouth);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.strokeRect(x, top, GOAL.depth, GOAL.mouth);
    // Net mesh.
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x, top + (i * GOAL.mouth) / 4);
      ctx.lineTo(x + GOAL.depth, top + (i * GOAL.mouth) / 4);
      ctx.stroke();
    }
  }
}

function drawPlayer(ctx, player, isControlled, isTaker) {
  const team = TEAMS[player.team];
  const shadow = 3;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + PLAYER.radius, PLAYER.radius, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  if (isControlled) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER.radius + 6, 0, Math.PI * 2);
    ctx.stroke();
    // A small arrow above the controlled player so the eye finds him.
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(player.x, player.y - PLAYER.radius - 16);
    ctx.lineTo(player.x - 6, player.y - PLAYER.radius - 7);
    ctx.lineTo(player.x + 6, player.y - PLAYER.radius - 7);
    ctx.closePath();
    ctx.fill();
  }
  if (isTaker) {
    ctx.strokeStyle = '#ffd43b';
    ctx.lineWidth = 3;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER.radius + 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.arc(player.x, player.y, PLAYER.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = player.goalkeeper ? '#2b8a3e' : '#111111';
  if (player.goalkeeper) {
    // The keeper wears green over his shirt colour.
    ctx.fillStyle = '#2b8a3e';
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), player.x, player.y + 0.5);
  // Stamina ring under a sprinting outfield player, only when drained.
  if (!player.goalkeeper && player.stamina < 99) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, player.x - 14, player.y + PLAYER.radius + 6, 28, 4, 2);
    ctx.fill();
    ctx.fillStyle = player.stamina > 40 ? '#69db7c' : '#ffa94d';
    roundRect(ctx, player.x - 14, player.y + PLAYER.radius + 6, 28 * (player.stamina / 100), 4, 2);
    ctx.fill();
  }
  ctx.font = '11px sans-serif';
  // Names stay readable over white lines and nets: a dark outline, and the
  // text never runs off the canvas edge.
  const nameX = Math.min(Math.max(player.x, 42), CANVAS.width - 42);
  const nameY = player.y - PLAYER.radius - (isControlled ? 20 : 8);
  ctx.strokeStyle = 'rgba(0,0,0,0.85)';
  ctx.lineWidth = 3;
  ctx.strokeText(player.name, nameX, nameY);
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.fillText(player.name, nameX, nameY);
}

function drawBall(ctx, ball) {
  const lift = ball.z * 0.45;
  const x = ball.x;
  const y = ball.y - lift;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 6, BALL.radius + 2, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x, y, BALL.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#111111';
  ctx.beginPath();
  ctx.arc(x - 2, y - 1, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + 3, y + 2, 1.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawScoreboard(ctx, state) {
  const width = 560;
  const x = (CANVAS.width - width) / 2;
  const y = 8;
  ctx.fillStyle = 'rgba(10,16,28,0.92)';
  roundRect(ctx, x, y, width, 52, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f5b301';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(`${TEAMS.home.short} ${state.scoreHome}`, x + 130, y + 20);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('—', x + width / 2, y + 20);
  ctx.fillStyle = '#74c0fc';
  ctx.fillText(`${state.scoreAway} ${TEAMS.away.short}`, x + width - 130, y + 20);
  const minute = Math.min(MATCH_MINUTES, Math.floor(state.elapsed));
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText(`${String(minute).padStart(2, '0')}:00  •  ${STADIUM}`, x + width / 2, y + 42);
  ctx.font = '13px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText('WASD/Arrows move  •  Space pass  •  J shoot (time it!)  •  K tackle  •  Shift sprint', CANVAS.width / 2, 78);
}

function drawShotMeter(ctx, state) {
  const meter = state.shotMeter;
  if (!meter) return;
  const width = 360;
  const height = 22;
  const x = (CANVAS.width - width) / 2;
  const y = CANVAS.height - 56;
  ctx.fillStyle = 'rgba(10,16,28,0.9)';
  roundRect(ctx, x - 8, y - 26, width + 16, height + 44, 10);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SUT — bam J lan nua dung vung xanh!', CANVAS.width / 2, y - 10);
  // Track with the green sweet spot and the perfect sliver inside it.
  ctx.fillStyle = '#495057';
  roundRect(ctx, x, y, width, height, 6);
  ctx.fill();
  ctx.fillStyle = '#69db7c';
  ctx.fillRect(x + (width * SHOT_METER.greenFrom) / 100, y, (width * (SHOT_METER.greenTo - SHOT_METER.greenFrom)) / 100, height);
  ctx.fillStyle = '#ffd43b';
  ctx.fillRect(x + (width * SHOT_METER.perfectFrom) / 100, y, (width * (SHOT_METER.perfectTo - SHOT_METER.perfectFrom)) / 100, height);
  const needleX = x + (width * meter.value) / 100;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(needleX - 2, y - 5, 4, height + 10);
}

function drawSetPieceOverlay(ctx, state) {
  const setPiece = state.setPiece;
  if (!setPiece) return;
  // The aim reticle: a target ring where the kick is going.
  ctx.strokeStyle = '#ffd43b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(setPiece.aimX, setPiece.aimY, 18, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(setPiece.aimX - 26, setPiece.aimY);
  ctx.lineTo(setPiece.aimX + 26, setPiece.aimY);
  ctx.moveTo(setPiece.aimX, setPiece.aimY - 26);
  ctx.lineTo(setPiece.aimX, setPiece.aimY + 26);
  ctx.stroke();
  // Dotted flight line from the ball to the target.
  ctx.strokeStyle = 'rgba(255,212,59,0.75)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(state.ballX ?? 0, state.ballY ?? 0);
  ctx.lineTo(setPiece.aimX, setPiece.aimY);
  ctx.stroke();
  ctx.setLineDash([]);
  // Power bar under the aim, sweeping like the shot meter.
  const width = 300;
  const height = 18;
  const x = (CANVAS.width - width) / 2;
  const y = CANVAS.height - 56;
  ctx.fillStyle = 'rgba(10,16,28,0.9)';
  roundRect(ctx, x - 8, y - 26, width + 16, height + 44, 10);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    setPiece.kind === SET_CORNER ? 'PHAT GOC — chuot ngam, Space da!' : 'DA PHAT — chuot ngam, Space sut!',
    CANVAS.width / 2,
    y - 10,
  );
  ctx.fillStyle = '#495057';
  roundRect(ctx, x, y, width, height, 6);
  ctx.fill();
  ctx.fillStyle = '#69db7c';
  ctx.fillRect(x + (width * SHOT_METER.greenFrom) / 100, y, (width * (SHOT_METER.greenTo - SHOT_METER.greenFrom)) / 100, height);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x + (width * setPiece.power) / 100 - 2, y - 5, 4, height + 10);
}

function drawMessage(ctx, state) {
  if (!state.message) return;
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const width = ctx.measureText(state.message).width + 32;
  ctx.fillStyle = 'rgba(10,16,28,0.85)';
  roundRect(ctx, (CANVAS.width - width) / 2, CANVAS.height - 108, width, 30, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(state.message, CANVAS.width / 2, CANVAS.height - 92);
}

function drawGoalBanner(ctx, state) {
  if (state.goalBanner <= 0) return;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(0, CANVAS.height / 2 - 70, CANVAS.width, 140);
  ctx.fillStyle = '#ffd43b';
  ctx.font = 'bold 72px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('VAO!!!', CANVAS.width / 2, CANVAS.height / 2 - 12);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(
    `${TEAMS.home.short} ${state.scoreHome} — ${state.scoreAway} ${TEAMS.away.short}`,
    CANVAS.width / 2,
    CANVAS.height / 2 + 42,
  );
}

function drawFormationScreen(ctx, state) {
  ctx.fillStyle = '#101828';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd43b';
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText('SET-PIECE STRATEGY', CANVAS.width / 2, 70);
  ctx.fillStyle = '#ffffff';
  ctx.font = '22px sans-serif';
  ctx.fillText('Chon doi hinh truoc tran — doi hinh quyet dinh vi tri da phat', CANVAS.width / 2, 108);
  ctx.font = '17px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fillText(`${TEAMS.home.name}  vs  ${TEAMS.away.name}   •   ${STADIUM}   •   5v5, 90 phut`, CANVAS.width / 2, 138);
  // Three formation cards.
  const cardWidth = 330;
  const gap = 30;
  const totalWidth = cardWidth * 3 + gap * 2;
  const startX = (CANVAS.width - totalWidth) / 2;
  FORMATIONS.forEach((formation, index) => {
    const x = startX + index * (cardWidth + gap);
    const y = 180;
    const selected = index === state.formationIndex;
    ctx.fillStyle = selected ? '#f5b301' : '#1d2735';
    roundRect(ctx, x, y, cardWidth, 300, 14);
    ctx.fill();
    if (selected) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.stroke();
    }
    // Mini pitch with the formation's dots.
    const mini = { x: x + 45, y: y + 66, width: 240, height: 120 };
    ctx.fillStyle = '#2f9e44';
    ctx.fillRect(mini.x, mini.y, mini.width, mini.height);
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 2;
    ctx.strokeRect(mini.x, mini.y, mini.width, mini.height);
    ctx.beginPath();
    ctx.moveTo(mini.x + mini.width / 2, mini.y);
    ctx.lineTo(mini.x + mini.width / 2, mini.y + mini.height);
    ctx.stroke();
    ctx.fillStyle = '#f5b301';
    ctx.beginPath();
    ctx.arc(mini.x + 14, mini.y + mini.height / 2, 8, 0, Math.PI * 2);
    ctx.fill();
    for (const spot of formation.spots) {
      ctx.beginPath();
      ctx.arc(mini.x + spot[0] * mini.width, mini.y + spot[1] * mini.height, 8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = selected ? '#111111' : '#ffffff';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(formation.name, x + cardWidth / 2, y + 40);
    ctx.font = '16px sans-serif';
    ctx.fillStyle = selected ? '#333333' : 'rgba(255,255,255,0.85)';
    const words = formation.blurb.split(' ');
    let line = '';
    let lineY = y + 216;
    for (const word of words) {
      if (ctx.measureText(`${line} ${word}`.trim()).width > cardWidth - 40) {
        ctx.fillText(line.trim(), x + cardWidth / 2, lineY);
        line = word;
        lineY += 22;
      } else {
        line += ` ${word}`;
      }
    }
    if (line.trim()) ctx.fillText(line.trim(), x + cardWidth / 2, lineY);
    ctx.font = 'bold 18px sans-serif';
    ctx.fillStyle = selected ? '#111111' : '#ffd43b';
    ctx.fillText(selected ? '★ DANG CHON' : 'Tab: doi doi hinh', x + cardWidth / 2, y + 282);
  });
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('Nhan Enter de ra san  •  Chuot cung doi duoc doi hinh', CANVAS.width / 2, 540);
  ctx.font = '16px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText('Trong tran: Space chuyen  •  J sut canh thoi gian  •  K xoac bong  •  Shift chay nhanh', CANVAS.width / 2, 572);
  ctx.fillText('Da phat goc / da phat: di chuot ngam huong, bam Space khi thanh luc vao vung xanh.', CANVAS.width / 2, 600);
}

function drawFullTimeScreen(ctx, state) {
  ctx.fillStyle = 'rgba(8,12,20,0.88)';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd43b';
  ctx.font = 'bold 52px sans-serif';
  ctx.fillText('HET GIO!', CANVAS.width / 2, 150);
  const winner =
    state.scoreHome > state.scoreAway
      ? `${TEAMS.home.name} thang!`
      : state.scoreAway > state.scoreHome
        ? `${TEAMS.away.name} thang!`
        : 'Hoa! Hai doi chia diem.';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(winner, CANVAS.width / 2, 205);
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText(`${TEAMS.home.short}  ${state.scoreHome} — ${state.scoreAway}  ${TEAMS.away.short}`, CANVAS.width / 2, 300);
  ctx.font = '20px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillText(
    `Sut: ${state.shotsHome} — ${state.shotsAway}    •    Da phat: ${state.setPiecesHome} — ${state.setPiecesAway}    •    Cuu thua: ${state.saves}`,
    CANVAS.width / 2,
    360,
  );
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('Nhan Enter de chon lai doi hinh va da lai tran moi.', CANVAS.width / 2, 430);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let crowdPhase = 0;

  function draw(world, screen) {
    const { state, ball, players } = world;
    crowdPhase += 0.02;
    ctx.clearRect(0, 0, CANVAS.width, CANVAS.height);
    if (screen === SCREEN_FORMATION) {
      drawFormationScreen(ctx, state);
      return;
    }
    // Backdrop: dark surround, crowd, then the pitch.
    ctx.fillStyle = '#101828';
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    drawCrowd(ctx, state, crowdPhase);
    drawPitch(ctx);
    drawGoals(ctx);
    // Players sorted by y so nearer ones paint over farther ones.
    const ordered = [...players].sort((a, b) => a.y - b.y);
    const taker = state.setPiece ? players.find((p) => p.team === state.setPiece.team && p.index === 4) : null;
    for (const player of ordered) {
      drawPlayer(ctx, player, player.team === 'home' && player.index === state.controlledIndex && screen === SCREEN_PLAY, player === taker);
    }
    drawBall(ctx, ball);
    drawScoreboard(ctx, state);
    if (screen === SCREEN_PLAY) {
      if (state.phase === PHASE_SET_PIECE) {
        drawSetPieceOverlay(ctx, { ...state, ballX: ball.x, ballY: ball.y });
      }
      drawShotMeter(ctx, state);
      drawMessage(ctx, state);
    }
    if (state.phase === PHASE_GOAL) drawGoalBanner(ctx, state);
    if (screen === SCREEN_FULL_TIME) drawFullTimeScreen(ctx, state);
  }

  return { draw };
}
