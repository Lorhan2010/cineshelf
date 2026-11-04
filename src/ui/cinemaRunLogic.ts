// CineShelf · AI-assisted code: generated with Claude (Anthropic) via Claude Code, Nov 2026, from my
// requirements and feedback, then run and tested in my project. See README › "AI use and sources".
// Third-party code used here: none (only this project's own modules).
// Pure numbers behind the "run to the cinema" animation, kept out of the component so they're testable.

/** How long the character takes to reach the cinema. */
export const RUN_DURATION_MS = 40_000;
/** One full left-right leg cycle. */
export const STRIDE_MS = 420;
/** Fade into the cinema door after arriving. */
export const ARRIVE_FADE_MS = 600;
/** Sparkles over the door once the character is inside. */
export const CELEBRATE_MS = 1_100;
/** Marquee bulbs alternate this often. */
export const BULB_CYCLE_MS = 900;

/** The door starts opening at this point of the run, and is fully open here. */
export const DOOR_OPENS_AT = 0.9;
export const DOOR_OPEN_AT = 0.96;

/**
 * Speed curve for the run: mostly steady, with a soft start and a soft arrival
 * (80 % linear + 20 % ease-in-out sine). Always 0 → 1 and never goes backwards.
 */
export function runEase(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return 0.8 * x + 0.2 * (0.5 - Math.cos(Math.PI * x) / 2);
}

/**
 * Horizontal distance the character travels: from the left edge of the track until its
 * centre lines up with the cinema door (the centre of the cinema, which sits at the right edge).
 */
export function runDistance(trackWidth: number, characterWidth: number, cinemaWidth: number): number {
  if (!Number.isFinite(trackWidth) || trackWidth <= 0) return 0;
  return Math.max(0, Math.round(trackWidth - cinemaWidth / 2 - characterWidth / 2));
}

/** Where the character is (0–1 of the way) after `elapsedMs`, following the run's speed curve. */
export function runProgress(elapsedMs: number, durationMs: number = RUN_DURATION_MS): number {
  if (durationMs <= 0) return 1;
  return runEase(elapsedMs / durationMs);
}

/** How open the door is (0 closed – 1 open) at a given point of the run. */
export function doorOpenness(progress: number): number {
  if (progress <= DOOR_OPENS_AT) return 0;
  if (progress >= DOOR_OPEN_AT) return 1;
  return (progress - DOOR_OPENS_AT) / (DOOR_OPEN_AT - DOOR_OPENS_AT);
}

/** Seconds left in the run, for the accessibility label ("Arrived" at 0). */
export function secondsLeft(elapsedMs: number, durationMs: number = RUN_DURATION_MS): number {
  return Math.max(0, Math.ceil((durationMs - elapsedMs) / 1000));
}

// ---------- Running cycle ----------
// Joint angles in degrees over one stride (0 → 1), for a runner facing right.
// Rotation is clockwise-positive (React Native), with limbs hanging down from their joint:
//   hip/shoulder: negative = limb swings forward (towards the cinema), positive = backward.
//   knee: positive = shin folds back (flexion); never negative, so knees never bend the wrong way.
//   elbow: negative = forearm bent forward/up, like a runner's arm.
// The far-side limbs are the near-side ones half a stride later.

export interface Keyframes {
  input: number[];
  output: number[];
}

export const RUN_CYCLE = {
  hipNear: { input: [0, 0.25, 0.5, 0.75, 1], output: [-32, 0, 34, 0, -32] },
  hipFar: { input: [0, 0.25, 0.5, 0.75, 1], output: [34, 0, -32, 0, 34] },
  kneeNear: { input: [0, 0.25, 0.5, 0.65, 0.85, 1], output: [12, 22, 38, 105, 48, 12] },
  kneeFar: { input: [0, 0.15, 0.35, 0.5, 0.75, 1], output: [38, 105, 48, 12, 22, 38] },
  shoulderNear: { input: [0, 0.25, 0.5, 0.75, 1], output: [26, 0, -30, 0, 26] },
  shoulderFar: { input: [0, 0.25, 0.5, 0.75, 1], output: [-30, 0, 26, 0, -30] },
  elbowNear: { input: [0, 0.5, 1], output: [-70, -95, -70] },
  elbowFar: { input: [0, 0.5, 1], output: [-95, -70, -95] },
  /** Body height in dp: lowest at mid-stance, highest in flight (twice per stride). */
  bob: { input: [0, 0.25, 0.5, 0.75, 1], output: [-1.5, 1.5, -1.5, 1.5, -1.5] },
} satisfies Record<string, Keyframes>;

/** Value of a keyframe track at stride position p (wraps around; linear between keyframes, like Animated). */
export function sampleKeyframes(k: Keyframes, p: number): number {
  const x = ((p % 1) + 1) % 1;
  for (let i = 1; i < k.input.length; i++) {
    const a = k.input[i - 1]!;
    const b = k.input[i]!;
    if (x <= b) return k.output[i - 1]! + ((x - a) / (b - a)) * (k.output[i]! - k.output[i - 1]!);
  }
  return k.output[k.output.length - 1]!;
}
