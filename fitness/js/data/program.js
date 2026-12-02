// Built-in training program: exercise catalog, 7-day cycle and 75-day phases.
// Exercise ids are permanent identifiers. History is keyed by these ids, so
// never rename an id; change only display fields.

export const PROGRAM_LENGTH = 75;

export const MUSCLES = ['Chest', 'Back', 'Shoulders', 'Arms', 'Quads', 'Hamstrings', 'Glutes', 'Calves', 'Core', 'Full body', 'Other'];
export const EQUIPMENT = ['Dumbbells', 'Barbell', 'Cable', 'Machine', 'Bodyweight', 'Kettlebell', 'Bands', 'Other'];

const ex = (id, name, muscle, equipment, instructions, substitutes = [], extra = {}) => ({
  id, name, muscle, equipment, instructions, substitutes, weighted: true, perSide: false, builtin: true, ...extra,
});

export const BUILTIN_EXERCISES = [
  // Push
  ex('db-chest-press', 'Dumbbell chest press', 'Chest', 'Dumbbells', [
    'Lie flat, feet planted, shoulder blades pulled back and down.',
    'Lower the dumbbells under control to mid-chest, elbows roughly 45° from your torso.',
    'Press up until arms are nearly straight without clanking the weights.',
  ], ['machine-chest-press', 'barbell-bench-press', 'push-up']),
  ex('incline-db-press', 'Incline dumbbell press', 'Chest', 'Dumbbells', [
    'Set the bench to roughly 30°.',
    'Lower the dumbbells to upper chest with forearms vertical.',
    'Press up and slightly in, keeping shoulder blades on the bench.',
  ], ['incline-machine-press', 'db-chest-press']),
  ex('seated-shoulder-press', 'Seated shoulder press', 'Shoulders', 'Dumbbells', [
    'Sit tall with back supported, core braced.',
    'Start with hands at ear height, press overhead without arching your lower back.',
    'Lower under control to the start position.',
  ], ['db-shoulder-press', 'machine-shoulder-press']),
  ex('lateral-raise', 'Lateral raise', 'Shoulders', 'Dumbbells', [
    'Stand tall with a slight bend in the elbows.',
    'Raise the arms out to the sides to about shoulder height, leading with the elbows.',
    'Lower slowly; avoid swinging.',
  ], ['cable-lateral-raise', 'machine-lateral-raise']),
  ex('triceps-pushdown', 'Triceps cable pushdown', 'Arms', 'Cable', [
    'Stand close to the cable, elbows pinned to your sides.',
    'Push the bar or rope down until arms are straight.',
    'Return until forearms are just above parallel without letting elbows drift.',
  ], ['overhead-triceps-extension', 'db-kickback']),
  ex('overhead-triceps-extension', 'Overhead triceps extension', 'Arms', 'Cable', [
    'Hold a cable rope or a single dumbbell overhead.',
    'Lower behind your head by bending the elbows, keeping upper arms close to your head.',
    'Extend back to the top.',
  ], ['skull-crusher', 'triceps-pushdown']),
  ex('db-shoulder-press', 'Dumbbell shoulder press', 'Shoulders', 'Dumbbells', [
    'Seated or standing, dumbbells at shoulder height.',
    'Press overhead until arms are nearly straight.',
    'Lower under control.',
  ], ['seated-shoulder-press', 'machine-shoulder-press']),

  // Pull
  ex('lat-pulldown', 'Lat pulldown', 'Back', 'Cable', [
    'Grip slightly wider than shoulders, thighs secured under the pad.',
    'Pull the bar to the upper chest by driving elbows down.',
    'Let the bar rise under control until arms are straight.',
  ], ['single-arm-pulldown', 'pull-up']),
  ex('seated-cable-row', 'Seated cable row', 'Back', 'Cable', [
    'Sit tall with a slight knee bend.',
    'Row the handle to your lower ribs, squeezing shoulder blades together.',
    'Reach forward under control without rounding your back.',
  ], ['machine-row', 'single-arm-db-row']),
  ex('chest-supported-row', 'Chest-supported row', 'Back', 'Dumbbells', [
    'Lie chest-down on an incline bench (or use a machine).',
    'Row the weights toward your hips, elbows close to the body.',
    'Lower fully between reps.',
  ], ['single-arm-db-row', 'machine-row']),
  ex('reverse-fly', 'Reverse fly', 'Shoulders', 'Dumbbells', [
    'Hinge forward or use a reverse-fly machine.',
    'With soft elbows, sweep the arms out to the sides.',
    'Pause briefly, then lower slowly.',
  ], ['face-pull', 'cable-reverse-fly']),
  ex('db-curl', 'Dumbbell biceps curl', 'Arms', 'Dumbbells', [
    'Stand tall, palms facing forward.',
    'Curl the dumbbells up without swinging your torso.',
    'Lower fully under control.',
  ], ['seated-db-curl', 'cable-curl', 'hammer-curl']),
  ex('seated-db-curl', 'Seated biceps curl', 'Arms', 'Dumbbells', [
    'Sit upright on a bench with your back supported, feet flat, a dumbbell in each hand.',
    'Keep your upper arms still against your sides and curl the dumbbells up, turning palms toward you.',
    'Squeeze at the top, then lower fully under control without leaning back.',
  ], ['db-curl', 'cable-curl', 'hammer-curl']),
  ex('hammer-curl', 'Hammer curl', 'Arms', 'Dumbbells', [
    'Hold dumbbells with palms facing each other.',
    'Curl up keeping elbows by your sides.',
    'Lower fully under control.',
  ], ['seated-db-curl', 'db-curl', 'cable-curl']),

  // Legs
  ex('back-squat', 'Barbell squat', 'Quads', 'Barbell', [
    'Bar on upper back, feet about shoulder width.',
    'Brace, then sit down between your hips to a depth you can control.',
    'Drive up through the whole foot, keeping chest up.',
  ], ['goblet-squat', 'leg-press', 'hack-squat']),
  ex('goblet-squat', 'Goblet squat', 'Quads', 'Dumbbells', [
    'Hold a dumbbell or kettlebell at your chest.',
    'Squat down keeping elbows inside the knees and torso upright.',
    'Stand up by pushing the floor away.',
  ], ['back-squat', 'leg-press']),
  ex('leg-press', 'Leg press', 'Quads', 'Machine', [
    'Feet mid-platform, shoulder width.',
    'Lower until knees reach a comfortable depth without your lower back lifting.',
    'Press back up without locking out hard.',
  ], ['hack-squat', 'goblet-squat']),
  ex('romanian-deadlift', 'Romanian deadlift', 'Hamstrings', 'Barbell', [
    'Stand with the weight at your thighs, soft knees.',
    'Push hips back and lower the weight along your legs with a flat back.',
    'Stop when you feel a strong hamstring stretch, then drive hips forward.',
  ], ['db-romanian-deadlift', 'back-extension']),
  ex('leg-curl', 'Leg curl', 'Hamstrings', 'Machine', [
    'Align knees with the machine pivot.',
    'Curl the pad toward you, pausing briefly.',
    'Return slowly.',
  ], ['seated-leg-curl']),
  ex('calf-raise', 'Calf raise', 'Calves', 'Machine', [
    'Balls of the feet on the platform.',
    'Rise as high as possible, pause.',
    'Lower into a full stretch before the next rep.',
  ], ['seated-calf-raise']),
  ex('hip-thrust', 'Hip thrust', 'Glutes', 'Barbell', [
    'Upper back on a bench, bar padded across the hips.',
    'Drive hips up until torso is parallel to the floor, chin tucked.',
    'Pause and squeeze, then lower under control.',
  ], ['glute-bridge', 'machine-hip-thrust']),
  ex('bulgarian-split-squat', 'Bulgarian split squat', 'Quads', 'Dumbbells', [
    'Rear foot on a bench, front foot far enough forward to stay balanced.',
    'Lower straight down until the front thigh is near parallel.',
    'Drive up through the front foot. Log reps per side.',
  ], ['reverse-lunge', 'split-squat'], { perSide: true }),
  ex('leg-extension', 'Leg extension', 'Quads', 'Machine', [
    'Align knees with the machine pivot, pad on lower shins.',
    'Extend the legs fully, pause.',
    'Lower slowly.',
  ], ['leg-press']),
  ex('seated-leg-curl', 'Seated leg curl', 'Hamstrings', 'Machine', [
    'Pad above the heels, thigh pad snug.',
    'Curl down and back, pause.',
    'Return slowly.',
  ], ['leg-curl']),

  // Substitutes / extras
  ex('machine-chest-press', 'Machine chest press', 'Chest', 'Machine', ['Set seat so handles are at mid-chest.', 'Press out, then return under control.'], ['db-chest-press']),
  ex('barbell-bench-press', 'Barbell bench press', 'Chest', 'Barbell', ['Shoulder blades pinned, feet planted.', 'Lower the bar to mid-chest, press up.', 'Use a spotter or safeties.'], ['db-chest-press']),
  ex('push-up', 'Push-up', 'Chest', 'Bodyweight', ['Hands under shoulders, body in a straight line.', 'Lower chest toward the floor, push back up.'], ['db-chest-press'], { weighted: false }),
  ex('incline-machine-press', 'Incline machine press', 'Chest', 'Machine', ['Set seat so handles align with upper chest.', 'Press out and up, return under control.'], ['incline-db-press']),
  ex('machine-shoulder-press', 'Machine shoulder press', 'Shoulders', 'Machine', ['Handles at shoulder height.', 'Press overhead, lower under control.'], ['db-shoulder-press']),
  ex('cable-lateral-raise', 'Cable lateral raise', 'Shoulders', 'Cable', ['Cable at the lowest setting, handle in the far hand.', 'Raise out to the side to shoulder height.'], ['lateral-raise'], { perSide: true }),
  ex('machine-lateral-raise', 'Machine lateral raise', 'Shoulders', 'Machine', ['Pads on the outside of the arms.', 'Raise to shoulder height, lower slowly.'], ['lateral-raise']),
  ex('db-kickback', 'Dumbbell kickback', 'Arms', 'Dumbbells', ['Hinge forward, upper arm parallel to torso.', 'Extend the elbow fully, return slowly.'], ['triceps-pushdown']),
  ex('skull-crusher', 'Skull crusher', 'Arms', 'Barbell', ['Lie flat with an EZ bar or dumbbells above your chest.', 'Bend elbows to lower toward forehead, extend back up.'], ['overhead-triceps-extension']),
  ex('single-arm-pulldown', 'Single-arm cable pulldown', 'Back', 'Cable', ['Kneel or sit facing the cable.', 'Pull the handle down to your side, elbow toward hip.'], ['lat-pulldown'], { perSide: true }),
  ex('pull-up', 'Pull-up', 'Back', 'Bodyweight', ['Hang with hands slightly wider than shoulders.', 'Pull until chin clears the bar, lower fully.'], ['lat-pulldown'], { weighted: false }),
  ex('machine-row', 'Machine row', 'Back', 'Machine', ['Chest against the pad.', 'Row handles back, squeeze shoulder blades, return slowly.'], ['seated-cable-row']),
  ex('single-arm-db-row', 'Single-arm dumbbell row', 'Back', 'Dumbbells', ['One hand and knee on a bench, back flat.', 'Row the dumbbell to your hip, lower fully.'], ['seated-cable-row'], { perSide: true }),
  ex('face-pull', 'Face pull', 'Shoulders', 'Cable', ['Rope at upper-chest height.', 'Pull toward your face, elbows high, rotating hands apart.'], ['reverse-fly']),
  ex('cable-reverse-fly', 'Cable reverse fly', 'Shoulders', 'Cable', ['Cables crossed at shoulder height.', 'Sweep arms out and back with soft elbows.'], ['reverse-fly']),
  ex('cable-curl', 'Cable curl', 'Arms', 'Cable', ['Stand facing a low cable.', 'Curl the handle up, elbows fixed, lower slowly.'], ['db-curl']),
  ex('hack-squat', 'Hack squat', 'Quads', 'Machine', ['Shoulders under the pads, feet mid-platform.', 'Lower under control, drive back up.'], ['back-squat', 'leg-press']),
  ex('db-romanian-deadlift', 'Dumbbell Romanian deadlift', 'Hamstrings', 'Dumbbells', ['Dumbbells at thighs, soft knees.', 'Hinge at the hips with a flat back, return by driving hips forward.'], ['romanian-deadlift']),
  ex('back-extension', 'Back extension', 'Hamstrings', 'Bodyweight', ['Hips on the pad, body straight.', 'Hinge down, then raise to a straight line without hyperextending.'], ['romanian-deadlift'], { weighted: false }),
  ex('seated-calf-raise', 'Seated calf raise', 'Calves', 'Machine', ['Pad on lower thighs, balls of feet on the platform.', 'Rise fully, lower into a stretch.'], ['calf-raise']),
  ex('glute-bridge', 'Glute bridge', 'Glutes', 'Barbell', ['Lie on your back, knees bent, weight across hips.', 'Drive hips up, squeeze, lower.'], ['hip-thrust']),
  ex('machine-hip-thrust', 'Machine hip thrust', 'Glutes', 'Machine', ['Set the pad across your hips.', 'Drive up to full hip extension, lower under control.'], ['hip-thrust']),
  ex('reverse-lunge', 'Reverse lunge', 'Quads', 'Dumbbells', ['Step back and lower until both knees are near 90°.', 'Drive through the front foot to stand. Log reps per side.'], ['bulgarian-split-squat'], { perSide: true }),
  ex('split-squat', 'Split squat', 'Quads', 'Dumbbells', ['Staggered stance, both feet on the floor.', 'Lower straight down, drive back up. Log reps per side.'], ['bulgarian-split-squat'], { perSide: true }),
];

const slot = (id, exerciseId, sets, repMin, repMax, extra = {}) => ({ id, exerciseId, sets, repMin, repMax, ...extra });

export const WORKOUTS = {
  push: {
    key: 'push', name: 'Push', short: 'Push', abbr: 'Push', type: 'strength', focus: 'Chest · Shoulders · Triceps',
    slots: [
      slot('push-1', 'db-chest-press', 3, 8, 12),
      slot('push-2', 'incline-db-press', 3, 8, 12),
      slot('push-3', 'seated-shoulder-press', 2, 8, 12),
      slot('push-4', 'lateral-raise', 3, 12, 15),
      slot('push-5', 'triceps-pushdown', 3, 10, 12),
      slot('push-6', 'overhead-triceps-extension', 2, 10, 12),
    ],
  },
  pull: {
    key: 'pull', name: 'Pull', short: 'Pull', abbr: 'Pull', type: 'strength', focus: 'Back · Rear delts · Biceps',
    slots: [
      slot('pull-1', 'lat-pulldown', 3, 8, 12),
      slot('pull-2', 'seated-cable-row', 3, 8, 12),
      slot('pull-3', 'chest-supported-row', 2, 10, 12),
      slot('pull-4', 'reverse-fly', 2, 12, 15),
      slot('pull-5', 'seated-db-curl', 3, 10, 12),
      slot('pull-6', 'hammer-curl', 2, 10, 12),
    ],
  },
  legsA: {
    key: 'legsA', name: 'Legs A', short: 'Legs A', abbr: 'LgA', type: 'strength', focus: 'Quads · Hamstrings · Calves',
    slots: [
      slot('legsA-1', 'back-squat', 3, 8, 10, { note: 'Squat or goblet squat — tap Swap to choose.' }),
      slot('legsA-2', 'leg-press', 3, 10, 12),
      slot('legsA-3', 'romanian-deadlift', 3, 8, 10),
      slot('legsA-4', 'leg-curl', 2, 10, 12),
      slot('legsA-5', 'calf-raise', 3, 12, 15),
    ],
  },
  recovery: {
    key: 'recovery', name: 'Active Recovery', short: 'Recovery', abbr: 'Rec', type: 'recovery', focus: 'Walk · Mobility · Stretching',
    activities: [
      { id: 'walk', label: 'Outdoor walk', hint: 'Optional, at an easy conversational pace' },
      { id: 'mobility', label: 'Light mobility', hint: 'Hips, thoracic spine, shoulders' },
      { id: 'stretching', label: 'Gentle stretching', hint: 'Easy holds, no forcing range' },
      { id: 'other', label: 'Other recovery activity', hint: 'Foam rolling, easy cycle, yoga…' },
    ],
    slots: [],
  },
  upper: {
    key: 'upper', name: 'Upper Body', short: 'Upper', abbr: 'Upr', type: 'strength', focus: 'Chest · Back · Shoulders · Arms',
    slots: [
      slot('upper-1', 'incline-db-press', 3, 8, 12),
      slot('upper-2', 'lat-pulldown', 3, 8, 12),
      slot('upper-3', 'seated-cable-row', 3, 10, 12),
      slot('upper-4', 'db-shoulder-press', 2, 8, 12),
      slot('upper-5', 'lateral-raise', 2, 12, 15),
      slot('upper-6', 'triceps-pushdown', 2, 10, 12),
      slot('upper-7', 'db-curl', 2, 10, 12),
    ],
  },
  legsB: {
    key: 'legsB', name: 'Legs B', short: 'Legs B', abbr: 'LgB', type: 'strength', focus: 'Glutes · Quads · Hamstrings · Calves',
    slots: [
      slot('legsB-1', 'hip-thrust', 3, 8, 12),
      slot('legsB-2', 'bulgarian-split-squat', 2, 8, 10),
      slot('legsB-3', 'leg-extension', 2, 10, 12),
      slot('legsB-4', 'seated-leg-curl', 3, 10, 12),
      slot('legsB-5', 'calf-raise', 3, 12, 15),
    ],
  },
  rest: {
    key: 'rest', name: 'Rest Day', short: 'Rest', abbr: 'Rest', type: 'rest', focus: 'Rest · Normal daily activity', slots: [],
  },
};

export const CYCLE = ['push', 'pull', 'legsA', 'recovery', 'upper', 'legsB', 'rest'];
export const STRENGTH_WORKOUTS = CYCLE.filter((k) => WORKOUTS[k].type === 'strength');

export const PHASES = [
  {
    key: 'foundation', name: 'Foundation', from: 1, to: 25,
    guidance: 'Learn the movements and find comfortable working weights. Prioritise technique and a controlled tempo; leave a couple of reps in reserve.',
  },
  {
    key: 'progression', name: 'Progression', from: 26, to: 50,
    guidance: 'When you reach the top of the rep range with solid form across your sets, a small increase is an option. Recovery and technique come first.',
  },
  {
    key: 'refinement', name: 'Refinement', from: 51, to: 75,
    guidance: 'Consolidate what you have built. Refine technique, keep sessions consistent, and adjust based on how you feel and recover.',
  },
];

export function phaseForDay(day) {
  if (day < 1) return null;
  return PHASES.find((p) => day >= p.from && day <= p.to) || null;
}

export const DEFAULT_HABITS = [
  { id: 'training', name: 'Workout or recovery', hint: 'Today\'s scheduled session, recovery or rest' },
  { id: 'outdoor', name: 'Outdoor activity', hint: 'Optional — any time outside moving' },
  { id: 'meals', name: 'Regular balanced meals', hint: 'Eat regularly; no restriction required' },
  { id: 'hydration', name: 'Hydration', hint: 'Drink to thirst through the day' },
  { id: 'reading', name: 'Reading', hint: 'Any amount counts' },
  { id: 'sleep', name: 'Sleep', hint: 'A reasonable night of rest' },
  { id: 'recovery', name: 'Recovery', hint: 'Stretching, mobility, downtime' },
];

export const CARDIO_TYPES = ['Walk', 'Run', 'Cycle', 'Row', 'Elliptical', 'Swim', 'Hike', 'Stair climber', 'Other'];
