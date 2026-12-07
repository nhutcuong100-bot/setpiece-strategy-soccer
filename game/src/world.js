// The match itself, with no drawing and no browser in it: players, the ball,
// the clock, goals, set pieces and the goalkeeper's positioning. step()
// advances one fixed step and returns what happened as bit flags so the
// caller can react (banner, crowd, sound-free cheer) without the world
// knowing about screens.
import {
  BALL,
  GOAL,
  MATCH_MINUTES,
  PITCH,
  PLAYER,
  SET_PIECE,
  SHOT_METER,
  SQUADS,
  TEAMS,
} from './config.js';
import { FORMATIONS, formationById } from './formations.js';

export const EVENT_GOAL_HOME = 1;
export const EVENT_GOAL_AWAY = 2;
export const EVENT_SET_PIECE = 4;
export const EVENT_FULL_TIME = 8;
export const EVENT_SHOT = 16;
export const EVENT_SAVE = 32;

export const PHASE_FORMATION = 'formation';
export const PHASE_PLAY = 'play';
export const PHASE_SET_PIECE = 'setpiece';
export const PHASE_GOAL = 'goal';
export const PHASE_FULL_TIME = 'fulltime';

export const SET_CORNER = 'corner';
export const SET_FREE_KICK = 'free-kick';

const GOAL_BANNER_SECONDS = 2.2;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

// Convert a formation spot (fractions from the team's own goal) to pitch
// coordinates for the side that attacks left or right.
function spotToPitch(team, spot) {
  const fx = team.attackRight ? spot[0] : 1 - spot[0];
  return {
    x: PITCH.x + fx * PITCH.width,
    y: PITCH.y + spot[1] * PITCH.height,
  };
}

function makePlayer(team, index, isGoalkeeper) {
  return {
    team: team.key,
    index,
    name: SQUADS[team.key][index],
    number: index + 1,
    goalkeeper: isGoalkeeper,
    x: 0,
    y: 0,
    homeX: 0,
    homeY: 0,
    vx: 0,
    vy: 0,
    stamina: PLAYER.staminaMax,
    hasBall: false,
    dive: 0,
    diveDir: 0,
  };
}

export function createWorld(random) {
  const players = [];
  for (const team of [TEAMS.home, TEAMS.away]) {
    for (let index = 0; index < 5; index += 1) {
      players.push(makePlayer(team, index, index === 0));
    }
  }

  const ball = { x: 0, y: 0, vx: 0, vy: 0, z: 0, vz: 0, lastTouch: 'home' };
  const state = {
    phase: PHASE_FORMATION,
    formationIndex: 1,
    minute: 0,
    scoreHome: 0,
    scoreAway: 0,
    shotsHome: 0,
    shotsAway: 0,
    setPiecesHome: 0,
    setPiecesAway: 0,
    saves: 0,
    crowd: 0.25,
    crowdJump: 0,
    goalBanner: 0,
    lastGoalTeam: null,
    setPiece: null,
    shotMeter: null,
    controlledIndex: 1,
    message: '',
    elapsed: 0,
  };

  function teamPlayers(teamKey) {
    return players.filter((p) => p.team === teamKey);
  }

  function goalkeeperOf(teamKey) {
    return teamPlayers(teamKey).find((p) => p.goalkeeper);
  }

  function applyFormation() {
    const formation = FORMATIONS[state.formationIndex];
    for (const team of [TEAMS.home, TEAMS.away]) {
      const squad = teamPlayers(team.key);
      const keeper = squad[0];
      const keeperSpot = { x: team.attackRight ? PITCH.x + 26 : PITCH.x + PITCH.width - 26, y: PITCH.y + PITCH.height / 2 };
      keeper.homeX = keeperSpot.x;
      keeper.homeY = keeperSpot.y;
      keeper.x = keeperSpot.x;
      keeper.y = keeperSpot.y;
      for (let i = 1; i < squad.length; i += 1) {
        const spot = spotToPitch(team, formation.spots[i - 1]);
        squad[i].homeX = spot.x;
        squad[i].homeY = spot.y;
        squad[i].x = spot.x;
        squad[i].y = spot.y;
      }
    }
  }

  function placeBallAtCentre() {
    ball.x = PITCH.x + PITCH.width / 2;
    ball.y = PITCH.y + PITCH.height / 2;
    ball.vx = 0;
    ball.vy = 0;
    ball.z = 0;
    ball.vz = 0;
  }

  function kickoff() {
    applyFormation();
    placeBallAtCentre();
    for (const player of players) {
      player.hasBall = false;
      player.vx = 0;
      player.vy = 0;
      player.dive = 0;
      player.stamina = PLAYER.staminaMax;
    }
    // The home striker starts on the ball.
    const striker = teamPlayers('home')[4];
    striker.x = ball.x - 22;
    striker.y = ball.y;
    striker.hasBall = true;
    ball.lastTouch = 'home';
    state.controlledIndex = 4;
    state.shotMeter = null;
    state.setPiece = null;
  }

  function resetMatch() {
    state.minute = 0;
    state.scoreHome = 0;
    state.scoreAway = 0;
    state.shotsHome = 0;
    state.shotsAway = 0;
    state.setPiecesHome = 0;
    state.setPiecesAway = 0;
    state.saves = 0;
    state.elapsed = 0;
    state.goalBanner = 0;
    state.crowd = 0.25;
    state.crowdJump = 0;
    state.lastGoalTeam = null;
    state.message = '';
    kickoff();
    state.phase = PHASE_PLAY;
  }

  function ballCarrier() {
    return players.find((p) => p.hasBall) ?? null;
  }

  function nearestOutfield(teamKey, point) {
    let best = null;
    let bestDistance = Infinity;
    for (const player of teamPlayers(teamKey)) {
      if (player.goalkeeper) continue;
      const d = distance(player, point);
      if (d < bestDistance) {
        bestDistance = d;
        best = player;
      }
    }
    return best;
  }

  function pickControlled() {
    const nearest = nearestOutfield('home', ball);
    if (nearest) state.controlledIndex = nearest.index;
  }

  function goalLineX(teamKey) {
    // The x of the goal the team defends.
    const team = TEAMS[teamKey];
    return team.attackRight ? PITCH.x : PITCH.x + PITCH.width;
  }

  function attackGoalX(teamKey) {
    const team = TEAMS[teamKey];
    return team.attackRight ? PITCH.x + PITCH.width : PITCH.x;
  }

  function goalMouth() {
    return {
      top: PITCH.y + (PITCH.height - GOAL.mouth) / 2,
      bottom: PITCH.y + (PITCH.height + GOAL.mouth) / 2,
    };
  }

  function awardGoal(teamKey) {
    if (teamKey === 'home') state.scoreHome += 1;
    else state.scoreAway += 1;
    state.lastGoalTeam = teamKey;
    state.goalBanner = GOAL_BANNER_SECONDS;
    state.shotMeter = null;
    state.crowd = 1;
    state.crowdJump = 1;
    state.phase = PHASE_GOAL;
    state.message = teamKey === 'home' ? 'VAO! Sao Vang ghi ban!' : 'Song Xanh ghi ban.';
    return teamKey === 'home' ? EVENT_GOAL_HOME : EVENT_GOAL_AWAY;
  }

  function startSetPiece(kind, attackingTeamKey, spot) {
    const formation = formationById(FORMATIONS[state.formationIndex].id);
    const attackers = teamPlayers(attackingTeamKey);
    const defenders = teamPlayers(attackingTeamKey === 'home' ? 'away' : 'home');
    // Attackers run to the set-piece spots; defenders drop into the box.
    for (let i = 1; i < attackers.length; i += 1) {
      const target = spotToPitch(TEAMS[attackingTeamKey], formation.setPieceRunners[i - 1]);
      attackers[i].homeX = target.x;
      attackers[i].homeY = target.y;
    }
    for (let i = 1; i < defenders.length; i += 1) {
      const box = spotToPitch(TEAMS[attackingTeamKey], [0.86, 0.25 + i * 0.16]);
      defenders[i].homeX = box.x;
      defenders[i].homeY = box.y;
    }
    ball.x = spot.x;
    ball.y = spot.y;
    ball.vx = 0;
    ball.vy = 0;
    ball.z = 0;
    ball.vz = 0;
    const taker = attackers[4];
    taker.x = spot.x + (attackingTeamKey === 'home' ? -20 : 20);
    taker.y = spot.y + 14;
    taker.hasBall = true;
    ball.lastTouch = attackingTeamKey;
    state.setPiece = {
      kind,
      team: attackingTeamKey,
      aimX: attackGoalX(attackingTeamKey) + (TEAMS[attackingTeamKey].attackRight ? -70 : 70),
      aimY: PITCH.y + PITCH.height / 2,
      power: 0,
      powerDir: 1,
      timer: SET_PIECE.aimSeconds,
      locked: false,
    };
    if (attackingTeamKey === 'home') state.setPiecesHome += 1;
    else state.setPiecesAway += 1;
    state.shotMeter = null;
    state.phase = PHASE_SET_PIECE;
    state.message = kind === SET_CORNER
      ? 'Phat goc! Di chuyen thuoc ngam, bam Space de da.'
      : 'Da phat truc tiep! Ngam huong, canh luc, bam Space de sut.';
    return EVENT_SET_PIECE;
  }

  function cornerSpot(attackingTeamKey, topSide) {
    const x = TEAMS[attackingTeamKey].attackRight
      ? PITCH.x + PITCH.width - 8
      : PITCH.x + 8;
    const y = topSide ? PITCH.y + 8 : PITCH.y + PITCH.height - 8;
    return { x, y };
  }

  function freeKickSpot(attackingTeamKey) {
    const x = TEAMS[attackingTeamKey].attackRight
      ? PITCH.x + PITCH.width * 0.72
      : PITCH.x + PITCH.width * 0.28;
    const y = PITCH.y + PITCH.height * (0.3 + random() * 0.4);
    return { x, y };
  }

  // A tackle mistimed in the box, or the ball forced out over the goal line:
  // the game answers with a set piece instead of a plain restart.
  function handleBallOutOfPlay() {
    const mouth = goalMouth();
    const inMouth = ball.y > mouth.top && ball.y < mouth.bottom;
    if (ball.x < PITCH.x - 4 || ball.x > PITCH.x + PITCH.width + 4) {
      if (inMouth) return awardGoal(ball.x < PITCH.x ? 'away' : 'home');
      // Over the goal line but wide: a corner when the defending side
      // touched it last, a goal kick (a deep free kick) when the
      // attacking side did.
      if (ball.x < PITCH.x) {
        const leftAttacker = TEAMS.home.attackRight ? 'away' : 'home';
        const leftDefender = leftAttacker === 'home' ? 'away' : 'home';
        if (ball.lastTouch === leftAttacker) {
          return startSetPiece(SET_FREE_KICK, leftDefender, freeKickSpot(leftDefender));
        }
        return startSetPiece(SET_CORNER, leftAttacker, cornerSpot(leftAttacker, ball.y < PITCH.y + PITCH.height / 2));
      }
      const rightAttacker = TEAMS.home.attackRight ? 'home' : 'away';
      const rightDefender = rightAttacker === 'home' ? 'away' : 'home';
      if (ball.lastTouch === rightAttacker) {
        return startSetPiece(SET_FREE_KICK, rightDefender, freeKickSpot(rightDefender));
      }
      return startSetPiece(SET_CORNER, rightAttacker, cornerSpot(rightAttacker, ball.y < PITCH.y + PITCH.height / 2));
    }
    if (ball.y < PITCH.y - 4 || ball.y > PITCH.y + PITCH.height + 4) {
      // Over the touchline: a throw-in becomes a free kick from the spot,
      // taken by the team that did not touch it last.
      const taker = ball.lastTouch === 'home' ? 'away' : 'home';
      const spot = {
        x: clamp(ball.x, PITCH.x + 60, PITCH.x + PITCH.width - 60),
        y: ball.y < PITCH.y ? PITCH.y + 30 : PITCH.y + PITCH.height - 30,
      };
      return startSetPiece(SET_FREE_KICK, taker, spot);
    }
    return 0;
  }

  function takeShot(shooter, power, aimX, aimY) {
    const perfect = power >= SHOT_METER.perfectFrom && power <= SHOT_METER.perfectTo;
    const good = power >= SHOT_METER.greenFrom && power <= SHOT_METER.greenTo;
    const speed = BALL.shotSpeed * (0.55 + (power / 100) * 0.6);
    const dx = aimX - ball.x;
    const dy = aimY - ball.y;
    const length = Math.hypot(dx, dy) || 1;
    // A rushed shot (outside the green) sprays wide; a perfect one is true.
    const spread = good ? (perfect ? 0 : 14) : 46;
    const jitter = (random() - 0.5) * 2 * spread;
    const angle = Math.atan2(dy, dx) + (jitter / 180) * Math.PI * 0.2;
    ball.vx = Math.cos(angle) * speed;
    ball.vy = Math.sin(angle) * speed;
    ball.vz = good ? 150 : 90;
    ball.z = 1;
    shooter.hasBall = false;
    if (shooter.team === 'home') state.shotsHome += 1;
    else state.shotsAway += 1;
    state.crowd = Math.max(state.crowd, 0.7);
    state.message = perfect
      ? 'Sut hoan hao! Bong bay nhu ten lua.'
      : good
        ? 'Sut dung vung xanh — hiem va manh.'
        : 'Sut voi — bong lech huong.';
    return EVENT_SHOT;
  }

  function passBall(passer) {
    const teammates = teamPlayers(passer.team).filter((p) => p !== passer && !p.goalkeeper);
    let best = null;
    let bestScore = -Infinity;
    const goalX = attackGoalX(passer.team);
    for (const mate of teammates) {
      const forward = (mate.x - passer.x) * (goalX > passer.x ? 1 : -1);
      const d = distance(passer, mate);
      const score = forward * 1.4 - d * 0.4;
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    if (!best) return 0;
    const dx = best.x - ball.x;
    const dy = best.y - ball.y;
    const length = Math.hypot(dx, dy) || 1;
    ball.vx = (dx / length) * BALL.passSpeed;
    ball.vy = (dy / length) * BALL.passSpeed;
    ball.z = 0;
    passer.hasBall = false;
    state.message = `${passer.name} chuyen cho ${best.name}.`;
    return 0;
  }

  function movePlayerToward(player, targetX, targetY, speed, dt) {
    const dx = targetX - player.x;
    const dy = targetY - player.y;
    const length = Math.hypot(dx, dy);
    if (length < 2) return;
    player.x += (dx / length) * speed * dt;
    player.y += (dy / length) * speed * dt;
    clampPlayerToPitch(player);
  }

  function clampPlayerToPitch(player) {
    // Outfield players stay on the pitch: nobody runs the ball in from
    // behind the goal line.
    player.x = clamp(player.x, PITCH.x, PITCH.x + PITCH.width);
    player.y = clamp(player.y, PITCH.y, PITCH.y + PITCH.height);
  }

  // The goalkeeper holds the line between the ball and the middle of the
  // goal, shuffling across it, and dives at a shot aimed wide of him.
  function updateGoalkeeper(keeper, dt) {
    const defendX = goalLineX(keeper.team) + (TEAMS[keeper.team].attackRight ? -14 : 14);
    const mouth = goalMouth();
    const centreY = (mouth.top + mouth.bottom) / 2;
    const ballFactor = clamp((ball.x - PITCH.x) / PITCH.width, 0, 1);
    const toward = keeper.team === 'home' ? ballFactor : 1 - ballFactor;
    const targetY = centreY + (ball.y - centreY) * 0.35 * toward;
    const targetX = defendX + (TEAMS[keeper.team].attackRight ? 8 : -8) * (1 - toward);
    if (keeper.dive > 0) {
      keeper.dive -= dt;
      keeper.y += keeper.diveDir * 420 * dt;
      keeper.y = clamp(keeper.y, mouth.top - 30, mouth.bottom + 30);
      return;
    }
    const dx = targetX - keeper.x;
    const dy = targetY - keeper.y;
    const length = Math.hypot(dx, dy);
    if (length > 1) {
      const speed = 170;
      keeper.x += (dx / length) * Math.min(speed * dt, length);
      keeper.y += (dy / length) * Math.min(speed * dt, length);
    }
    // Dive at a fast ball heading for the goal he defends.
    const ballSpeed = Math.hypot(ball.vx, ball.vy);
    const headingToGoal = keeper.team === 'home'
      ? ball.vx < -200 && ball.x < PITCH.x + 320
      : ball.vx > 200 && ball.x > PITCH.x + PITCH.width - 320;
    if (ballSpeed > 500 && headingToGoal && Math.abs(ball.y - keeper.y) > 34) {
      keeper.dive = 0.45;
      keeper.diveDir = ball.y > keeper.y ? 1 : -1;
    }
  }

  function updateAwayAI(dt) {
    const carrier = ballCarrier();
    for (const player of teamPlayers('away')) {
      if (player.goalkeeper) {
        updateGoalkeeper(player, dt);
        continue;
      }
      if (carrier && carrier.team === 'away' && player.hasBall) {
        // Carry toward the home goal, then shoot from range.
        const targetX = goalLineX('home') + (TEAMS.home.attackRight ? 30 : -30);
        const targetY = PITCH.y + PITCH.height / 2 + (random() - 0.5) * 120;
        movePlayerToward(player, targetX, targetY, PLAYER.walkSpeed * 0.92, dt);
        const distToGoal = Math.abs(ball.x - goalLineX('home'));
        if (distToGoal < 300 && random() < dt * 1.4) {
          takeShot(player, 55 + random() * 30, goalLineX('home'), PITCH.y + PITCH.height / 2 + (random() - 0.5) * GOAL.mouth);
        }
        continue;
      }
      if (carrier && carrier.team === 'home') {
        // Press the carrier, or drop back toward the ball's lane.
        const nearest = player === nearestOutfield('away', ball);
        if (nearest) movePlayerToward(player, ball.x, ball.y, PLAYER.walkSpeed * 0.98, dt);
        else movePlayerToward(player, player.homeX * 0.6 + ball.x * 0.4, player.homeY * 0.6 + ball.y * 0.4, PLAYER.walkSpeed * 0.7, dt);
        continue;
      }
      // Loose ball: chase it; otherwise hold the formation spot.
      if (!carrier) movePlayerToward(player, ball.x, ball.y, PLAYER.walkSpeed * 0.95, dt);
      else movePlayerToward(player, player.homeX, player.homeY, PLAYER.walkSpeed * 0.6, dt);
    }
  }

  function updateHomeSupport(dt) {
    for (const player of teamPlayers('home')) {
      if (player.goalkeeper) {
        updateGoalkeeper(player, dt);
        continue;
      }
      if (player.index === state.controlledIndex) continue;
      const carrier = ballCarrier();
      if (carrier && carrier.team === 'home' && !carrier.goalkeeper) {
        // Make runs ahead of the ball: shape the move, don't chase it.
        const aheadX = carrier.x + (TEAMS.home.attackRight ? 120 : -120);
        movePlayerToward(player, player.homeX * 0.5 + aheadX * 0.5, player.homeY, PLAYER.walkSpeed * 0.75, dt);
      } else if (carrier && carrier.team === 'away') {
        movePlayerToward(player, player.homeX * 0.7 + ball.x * 0.3, player.homeY * 0.7 + ball.y * 0.3, PLAYER.walkSpeed * 0.7, dt);
      } else {
        movePlayerToward(player, player.homeX, player.homeY, PLAYER.walkSpeed * 0.6, dt);
      }
      clampPlayerToPitch(player);
    }
  }

  function updateBall(dt) {
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.vx *= Math.pow(BALL.friction, dt * 60);
    ball.vy *= Math.pow(BALL.friction, dt * 60);
    if (ball.z > 0 || ball.vz !== 0) {
      ball.z += ball.vz * dt;
      ball.vz -= 420 * dt;
      if (ball.z <= 0) {
        ball.z = 0;
        ball.vz = 0;
      }
    }
    if (Math.hypot(ball.vx, ball.vy) < BALL.stopSpeed) {
      ball.vx = 0;
      ball.vy = 0;
    }
  }

  // Whoever reaches a loose ball first takes it; a defender close to the
  // carrier can win it with a tackle, and a mistimed tackle in the box
  // gives away a free kick.
  function resolvePossession(dt, tacklePressed) {
    const carrier = ballCarrier();
    const ballSpeed = Math.hypot(ball.vx, ball.vy);
    if (!carrier && ballSpeed < 260 && ball.z === 0) {
      let best = null;
      let bestDistance = Infinity;
      for (const player of players) {
        const d = distance(player, ball);
        if (d < bestDistance) {
          bestDistance = d;
          best = player;
        }
      }
      if (best && bestDistance < PLAYER.controlRadius) {
        best.hasBall = true;
        ball.vx = 0;
        ball.vy = 0;
        ball.lastTouch = best.team;
        if (best.team === 'home') pickControlled();
      }
      return 0;
    }
    if (!carrier) return 0;
    // The goalkeeper smothers a slow ball that reaches him.
    for (const team of ['home', 'away']) {
      const keeper = goalkeeperOf(team);
      if (carrier.team !== team && distance(keeper, ball) < 30 && ballSpeed < 700) {
        if (ballSpeed > 420 && random() < 0.45) {
          // A hard shot beats him only sometimes; otherwise he parries it
          // back into play instead of catching it clean.
          ball.vx = -ball.vx * 0.45;
          ball.vy = (random() - 0.5) * 260;
          ball.vz = 120;
          state.saves += 1;
          state.message = `${keeper.name} day nguoi can pha!`;
          return EVENT_SAVE;
        }
        // The keeper takes it and punts it upfield at once: a keeper who
        // holds the ball would stall the match.
        carrier.hasBall = false;
        ball.lastTouch = team;
        ball.vx = (team === 'home' ? 1 : -1) * 520;
        ball.vy = (random() - 0.5) * 240;
        ball.vz = 190;
        ball.z = 1;
        state.saves += 1;
        state.message = `${keeper.name} om gon bong, phat len ngay.`;
        return EVENT_SAVE;
      }
    }
    // Tackles: the controlled player lunges; an away defender lunges too.
    const tacklers = [];
    const controlled = teamPlayers('home')[state.controlledIndex];
    if (tacklePressed && controlled && !controlled.hasBall) tacklers.push(controlled);
    for (const defender of teamPlayers('away')) {
      if (!defender.goalkeeper && random() < dt * 0.55) tacklers.push(defender);
    }
    for (const tackler of tacklers) {
      if (distance(tackler, carrier) < 34 && tackler.team !== carrier.team) {
        const inBox = carrier.team === 'home'
          ? ball.x > PITCH.x + PITCH.width - 220
          : ball.x < PITCH.x + 220;
        if (inBox && random() < 0.5) {
          // Foul in the box: a free kick from the edge of the area.
          const victim = carrier.team;
          carrier.hasBall = false;
          ball.vx = 0;
          ball.vy = 0;
          return startSetPiece(SET_FREE_KICK, victim, freeKickSpot(victim));
        }
        carrier.hasBall = false;
        tackler.hasBall = true;
        ball.lastTouch = tackler.team;
        state.message = `${tackler.name} cuop bong!`;
        if (tackler.team === 'home') pickControlled();
        return 0;
      }
    }
    return 0;
  }

  function updateSetPiece(dt, input) {
    const setPiece = state.setPiece;
    if (!setPiece) return 0;
    // The clock keeps running while the taker aims: a set piece is match time.
    state.elapsed += dt;
    state.minute = Math.min(MATCH_MINUTES, Math.floor(state.elapsed));
    setPiece.timer -= dt;
    // The aim follows the mouse; arrow keys nudge it too.
    if (input.mouse.inside) {
      setPiece.aimX = clamp(input.mouse.x, PITCH.x, PITCH.x + PITCH.width);
      setPiece.aimY = clamp(input.mouse.y, PITCH.y, PITCH.y + PITCH.height);
    }
    const dir = input.moveDirection();
    setPiece.aimX = clamp(setPiece.aimX + dir.x * 260 * dt, PITCH.x, PITCH.x + PITCH.width);
    setPiece.aimY = clamp(setPiece.aimY + dir.y * 260 * dt, PITCH.y, PITCH.y + PITCH.height);
    // The power meter sweeps while the player aims; Space (or a click)
    // locks the kick at the meter's current value.
    setPiece.power += setPiece.powerDir * SHOT_METER.sweepPerSecond * dt;
    if (setPiece.power >= 100) {
      setPiece.power = 100;
      setPiece.powerDir = -1;
    } else if (setPiece.power <= 0) {
      setPiece.power = 0;
      setPiece.powerDir = 1;
    }
    const actions = input.takeActions();
    const clicked = input.takeClick();
    if ((actions & 8) || (actions & 1) || clicked || setPiece.timer <= 0) {
      const taker = teamPlayers(setPiece.team)[4];
      taker.hasBall = false;
      const events = takeShot(taker, Math.max(35, setPiece.power), setPiece.aimX, setPiece.aimY);
      state.setPiece = null;
      state.phase = PHASE_PLAY;
      return events;
    }
    return 0;
  }

  function updatePlay(dt, input) {
    let events = 0;
    state.elapsed += dt;
    state.minute = Math.min(MATCH_MINUTES, Math.floor(state.elapsed));
    if (state.crowd > 0.25) state.crowd = Math.max(0.25, state.crowd - dt * 0.12);
    if (state.crowdJump > 0) state.crowdJump = Math.max(0, state.crowdJump - dt * 0.5);

    const actions = input.takeActions();
    const dir = input.moveDirection();
    const controlled = teamPlayers('home')[state.controlledIndex];
    const carrier = ballCarrier();

    // The timing-shot meter: first press starts it, second press shoots.
    if (state.shotMeter) {
      state.shotMeter.value += state.shotMeter.dir * SHOT_METER.sweepPerSecond * dt;
      if (state.shotMeter.value >= 100) {
        state.shotMeter.value = 100;
        state.shotMeter.dir = -1;
      } else if (state.shotMeter.value <= 0) {
        state.shotMeter.value = 0;
        state.shotMeter.dir = 1;
      }
      if ((actions & 2) || input.takeClick()) {
        const shooter = carrier;
        const aimX = attackGoalX('home');
        const aimY = PITCH.y + PITCH.height / 2 + (input.mouse.inside ? (input.mouse.y - (PITCH.y + PITCH.height / 2)) * 0.4 : 0);
        state.shotMeter = null;
        if (shooter && shooter.hasBall && shooter.team === 'home') {
          events |= takeShot(shooter, state.shotMeterValue ?? 50, aimX, aimY);
        }
      }
    } else if ((actions & 2) && carrier && carrier.team === 'home' && carrier.hasBall) {
      state.shotMeter = { value: 0, dir: 1 };
      state.shotMeterValue = 0;
      state.message = 'Can thoi gian! Bam lan nua dung vung xanh de sut hiem.';
    }
    if (state.shotMeter) state.shotMeterValue = state.shotMeter.value;

    if (controlled && !controlled.goalkeeper) {
      const sprint = input.sprinting() && controlled.stamina > 5;
      const speed = sprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
      if (sprint && (dir.x !== 0 || dir.y !== 0)) {
        controlled.stamina = Math.max(0, controlled.stamina - PLAYER.sprintDrain * dt);
      } else {
        controlled.stamina = Math.min(PLAYER.staminaMax, controlled.stamina + PLAYER.staminaRegen * dt);
      }
      controlled.x += dir.x * speed * dt;
      controlled.y += dir.y * speed * dt;
      clampPlayerToPitch(controlled);
      if (controlled.hasBall) {
        ball.x = controlled.x + (TEAMS.home.attackRight ? 16 : -16);
        ball.y = controlled.y + 10;
        ball.vx = 0;
        ball.vy = 0;
      }
    }

    if ((actions & 1) && carrier && carrier.team === 'home' && carrier.hasBall) {
      events |= passBall(carrier);
    }

    updateHomeSupport(dt);
    updateAwayAI(dt);
    updateBall(dt);

    // The ball carrier drags the ball with him.
    const newCarrier = ballCarrier();
    if (newCarrier && !newCarrier.goalkeeper) {
      const facing = TEAMS[newCarrier.team].attackRight ? 16 : -16;
      ball.x = newCarrier.x + facing;
      ball.y = newCarrier.y + 10;
    }

    events |= resolvePossession(dt, Boolean(actions & 4));
    if (state.phase !== PHASE_PLAY) return events;

    events |= handleBallOutOfPlay();
    if (state.phase !== PHASE_PLAY) return events;

    if (state.elapsed >= MATCH_MINUTES) {
      state.phase = PHASE_FULL_TIME;
      state.message = 'Het gio! Tran dau ket thuc.';
      return events | EVENT_FULL_TIME;
    }
    return events;
  }

  function updateGoalBanner(dt) {
    state.elapsed += dt;
    state.minute = Math.min(MATCH_MINUTES, Math.floor(state.elapsed));
    state.goalBanner -= dt;
    if (state.goalBanner <= 0) {
      state.goalBanner = 0;
      kickoff();
      state.phase = PHASE_PLAY;
    }
    updateBall(dt);
    return 0;
  }

  // One fixed step. `input` is the live input object in play, or null on
  // the formation screen (where only the formation choice matters).
  function step(dt, input) {
    if (state.phase === PHASE_FORMATION) {
      if (!input) return 0;
      const actions = input.takeActions();
      if (actions & 32) {
        state.formationIndex = (state.formationIndex + 1) % FORMATIONS.length;
      }
      if (actions & 8) {
        resetMatch();
      }
      return 0;
    }
    if (state.phase === PHASE_SET_PIECE) return updateSetPiece(dt, input);
    if (state.phase === PHASE_GOAL) return updateGoalBanner(dt);
    if (state.phase === PHASE_FULL_TIME) {
      if (input) {
        const actions = input.takeActions();
        if (actions & 8) {
          state.phase = PHASE_FORMATION;
          applyFormation();
          placeBallAtCentre();
        }
      }
      return 0;
    }
    return updatePlay(dt, input);
  }

  function cycleFormation() {
    state.formationIndex = (state.formationIndex + 1) % FORMATIONS.length;
  }

  applyFormation();
  placeBallAtCentre();
  const homeStriker = teamPlayers('home')[4];
  homeStriker.x = ball.x - 22;
  homeStriker.y = ball.y;
  homeStriker.hasBall = true;

  return {
    state,
    ball,
    players,
    step,
    resetMatch,
    cycleFormation,
    applyFormation,
    kickoff,
    startSetPiece,
    cornerSpot,
    freeKickSpot,
    teamPlayers,
    goalkeeperOf,
  };
}
