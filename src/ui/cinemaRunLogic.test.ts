// CineShelf · AI-assisted code: generated with Claude (Anthropic) via Claude Code, Nov 2026, from my
// requirements and feedback, then run and tested in my project. See README › "AI use and sources".
// Third-party code used here: vitest (MIT).
import { describe, expect, it } from 'vitest';
import { DOOR_OPENS_AT, RUN_CYCLE, RUN_DURATION_MS, doorOpenness, runDistance, runEase, runProgress, sampleKeyframes, secondsLeft } from './cinemaRunLogic';

describe('cinema run', () => {
  it('lasts 40 seconds', () => {
    expect(RUN_DURATION_MS).toBe(40_000);
    expect(runProgress(0)).toBe(0);
    expect(runProgress(40_000)).toBe(1);
    expect(runProgress(90_000)).toBe(1);
    expect(runProgress(-5)).toBe(0);
  });

  it('eases gently: a bit slower at the start and end, never backwards, half-way at 20 s', () => {
    expect(runProgress(20_000)).toBeCloseTo(0.5, 10);
    expect(runEase(0.1)).toBeLessThan(0.1); // soft start
    expect(runEase(0.9)).toBeGreaterThan(0.9); // soft arrival
    let prev = 0;
    for (let i = 1; i <= 400; i++) {
      const v = runEase(i / 400);
      expect(v).toBeGreaterThanOrEqual(prev);
      prev = v;
    }
    // Never slower than 80 % of a steady run, so it doesn't look stuck.
    for (let i = 0; i < 100; i++) expect((runEase((i + 1) / 100) - runEase(i / 100)) * 100).toBeGreaterThanOrEqual(0.8 - 1e-9);
  });

  it('stops with the character centred on the cinema door', () => {
    // track 300, character 24 wide, cinema 56 wide → door centre at 272, character left edge at 260
    expect(runDistance(300, 24, 56)).toBe(260);
  });

  it('never runs backwards or off a zero-width track', () => {
    expect(runDistance(0, 24, 56)).toBe(0);
    expect(runDistance(30, 24, 56)).toBe(0);
    expect(runDistance(Number.NaN, 24, 56)).toBe(0);
  });

  it('opens the door only as the character gets close', () => {
    expect(doorOpenness(0.5)).toBe(0);
    expect(doorOpenness(DOOR_OPENS_AT)).toBe(0);
    expect(doorOpenness(0.93)).toBeCloseTo(0.5, 5);
    expect(doorOpenness(1)).toBe(1);
  });

  it('counts down whole seconds for screen readers', () => {
    expect(secondsLeft(0)).toBe(40);
    expect(secondsLeft(39_001)).toBe(1);
    expect(secondsLeft(41_000)).toBe(0);
  });
});

describe('running cycle', () => {
  const steps = Array.from({ length: 200 }, (_, i) => i / 200);

  it('never bends a knee the wrong way, or further than a person can', () => {
    for (const p of steps) {
      for (const knee of [RUN_CYCLE.kneeNear, RUN_CYCLE.kneeFar]) {
        const v = sampleKeyframes(knee, p);
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(130);
      }
    }
  });

  it('keeps the far-side limbs exactly half a stride behind the near-side ones', () => {
    const pairs = [
      [RUN_CYCLE.hipNear, RUN_CYCLE.hipFar],
      [RUN_CYCLE.kneeNear, RUN_CYCLE.kneeFar],
      [RUN_CYCLE.shoulderNear, RUN_CYCLE.shoulderFar],
      [RUN_CYCLE.elbowNear, RUN_CYCLE.elbowFar],
    ] as const;
    for (const [near, far] of pairs) {
      for (const p of steps) expect(sampleKeyframes(far, p)).toBeCloseTo(sampleKeyframes(near, p + 0.5), 6);
    }
  });

  it('swings each arm opposite to the leg on the same side, and folds the knee most while the leg swings forward', () => {
    for (const p of steps) {
      const leg = sampleKeyframes(RUN_CYCLE.hipNear, p);
      const arm = sampleKeyframes(RUN_CYCLE.shoulderNear, p);
      if (Math.abs(leg) > 5) expect(Math.sign(arm)).toBe(-Math.sign(leg));
    }
    // Recovery (leg coming forward from behind, p ≈ 0.5 → 1) has the most knee bend.
    const peak = steps.reduce((best, p) => (sampleKeyframes(RUN_CYCLE.kneeNear, p) > sampleKeyframes(RUN_CYCLE.kneeNear, best) ? p : best), 0);
    expect(peak).toBeGreaterThan(0.5);
    expect(peak).toBeLessThan(0.8);
  });

  it('samples like Animated.interpolate (linear, wrapping)', () => {
    expect(sampleKeyframes(RUN_CYCLE.hipNear, 0.125)).toBeCloseTo(-16, 6);
    expect(sampleKeyframes(RUN_CYCLE.hipNear, 1.25)).toBeCloseTo(0, 6);
  });
});
