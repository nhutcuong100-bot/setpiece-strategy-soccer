// Formations: where each outfield player stands at kickoff, as fractions of
// the pitch, from the team's own goal (0) to the opponent's goal (1).
// Choosing one is the strategy layer: attack pushes bodies forward, defence
// keeps them home, and the set-piece runners change with it.
export const FORMATIONS = [
  {
    id: 'attack-211',
    name: 'Tan cong 2-1-1',
    tag: '2-1-1',
    blurb: 'Hai tien dao, mot tien ve. Phut bu gio, doi hinh day cao.',
    shape: 'attack',
    // [x, y] for the four outfield players, goalkeeper handled separately.
    spots: [
      [0.42, 0.30],
      [0.42, 0.70],
      [0.62, 0.50],
      [0.82, 0.50],
    ],
    setPieceRunners: [
      [0.86, 0.28],
      [0.88, 0.50],
      [0.86, 0.72],
      [0.70, 0.50],
    ],
  },
  {
    id: 'balanced-121',
    name: 'Can bang 1-2-1',
    tag: '1-2-1',
    blurb: 'Mot tien dao cam, hai tien ve chia san. An toan ma van co cua.',
    shape: 'balanced',
    spots: [
      [0.30, 0.50],
      [0.55, 0.28],
      [0.55, 0.72],
      [0.80, 0.50],
    ],
    setPieceRunners: [
      [0.86, 0.30],
      [0.88, 0.50],
      [0.86, 0.70],
      [0.62, 0.50],
    ],
  },
  {
    id: 'defence-112',
    name: 'Phong ngu 1-1-2',
    tag: '1-1-2',
    blurb: 'Hai hau ve truoc khung thanh, cho doi phuong sai lam roi phan cong.',
    shape: 'defence',
    spots: [
      [0.24, 0.32],
      [0.24, 0.68],
      [0.52, 0.50],
      [0.78, 0.50],
    ],
    setPieceRunners: [
      [0.84, 0.32],
      [0.86, 0.50],
      [0.84, 0.68],
      [0.58, 0.50],
    ],
  },
];

export function formationById(id) {
  return FORMATIONS.find((f) => f.id === id) ?? FORMATIONS[1];
}
