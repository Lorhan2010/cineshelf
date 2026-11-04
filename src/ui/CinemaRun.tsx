// CineShelf · AI-assisted code: generated with Claude (Anthropic) via Claude Code, Nov 2026, from my
// requirements and feedback, then run and tested in my project. See README › "AI use and sources".
// Third-party code used here: react (MIT); react-native (MIT).
import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import {
  ARRIVE_FADE_MS,
  BULB_CYCLE_MS,
  CELEBRATE_MS,
  DOOR_OPENS_AT,
  DOOR_OPEN_AT,
  RUN_DURATION_MS,
  RUN_CYCLE,
  STRIDE_MS,
  runDistance,
  runEase,
  secondsLeft,
} from './cinemaRunLogic';
import { withAlpha } from './palette';
import { RUNNER_H, RUNNER_W, Runner } from './Runner';
import { spacing, useTheme, type Theme } from './theme';

const CHARACTER_W = RUNNER_W;
const CINEMA_W = 92;
const BULBS = 9;
// [left %, top px, size px] — the sky fills with stars as the evening goes on.
const STARS: ReadonlyArray<readonly [number, number, number]> = [
  [8, 10, 2], [19, 24, 3], [31, 7, 2], [44, 18, 2], [56, 6, 3], [67, 27, 2], [74, 12, 2], [38, 32, 2],
];

/**
 * A small avatar of the user runs from the bottom-left corner to the cinema over 40 seconds while
 * evening falls: stars come out, the marquee bulbs chase, the door opens as they arrive,
 * and the sign switches to SHOWTIME. The ↻ button next to it restarts the run.
 */
export function CinemaRun() {
  const t = useTheme();
  const progress = useRef(new Animated.Value(0)).current; // 0 → 1 along the street (eased)
  const stride = useRef(new Animated.Value(0)).current; // loops 0 → 1 for legs, arms, bob and dust
  const arrived = useRef(new Animated.Value(0)).current; // 0 → 1 stepping in through the door
  const celebrate = useRef(new Animated.Value(0)).current; // 0 → 1 sparkles + SHOWTIME
  const bulbs = useRef(new Animated.Value(0)).current; // ambient loop: marquee bulbs, twinkling stars
  const spin = useRef(new Animated.Value(0)).current; // the ↻ icon turning when pressed

  const [trackWidth, setTrackWidth] = useState(0);
  const [runId, setRunId] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [left, setLeft] = useState(Math.round(RUN_DURATION_MS / 1000));

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => sub.remove();
  }, []);

  const distance = runDistance(trackWidth, CHARACTER_W, CINEMA_W);

  // The run itself.
  useEffect(() => {
    if (distance <= 0) return; // wait for the first layout
    for (const v of [progress, arrived, celebrate, stride]) v.setValue(0);

    const legs = Animated.loop(
      Animated.timing(stride, { toValue: 1, duration: STRIDE_MS, easing: Easing.linear, useNativeDriver: true }),
    );
    const run = Animated.sequence([
      Animated.timing(progress, { toValue: 1, duration: RUN_DURATION_MS, easing: runEase, useNativeDriver: true }),
      Animated.timing(arrived, { toValue: 1, duration: ARRIVE_FADE_MS, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(celebrate, { toValue: 1, duration: CELEBRATE_MS, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]);
    if (!reduceMotion) legs.start();
    run.start(() => legs.stop());

    // Whole-second countdown for screen readers only.
    const startedAt = Date.now();
    setLeft(secondsLeft(0));
    const timer = setInterval(() => {
      const s = secondsLeft(Date.now() - startedAt);
      setLeft(s);
      if (s === 0) clearInterval(timer);
    }, 1000);

    return () => {
      run.stop();
      legs.stop();
      clearInterval(timer);
    };
  }, [runId, distance, reduceMotion, progress, stride, arrived, celebrate]);

  // Ambient marquee/star loop, independent of the run.
  useEffect(() => {
    if (reduceMotion) {
      bulbs.setValue(0);
      return;
    }
    const loop = Animated.loop(Animated.timing(bulbs, { toValue: 1, duration: BULB_CYCLE_MS, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [reduceMotion, bulbs]);

  const restart = () => {
    spin.setValue(0);
    Animated.timing(spin, { toValue: 1, duration: 550, easing: Easing.out(Easing.back(1.6)), useNativeDriver: true }).start();
    setRunId(n => n + 1);
  };

  // ---- Derived motion ----
  const translateX = progress.interpolate({ inputRange: [0, 1], outputRange: [0, distance] });
  const bob = stride.interpolate({ inputRange: RUN_CYCLE.bob.input, outputRange: RUN_CYCLE.bob.output });
  const shadowScale = stride.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [1, 0.8, 1, 0.8, 1] });
  const enter = arrived.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
  const enterScale = arrived.interpolate({ inputRange: [0, 1], outputRange: [1, 0.55] });
  const nightOpacity = progress.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 0.3, 0.9] });
  const starsBase = progress.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0, 0, 1] });
  const twinkleA = bulbs.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0.35, 1] });
  const twinkleB = bulbs.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.35, 1, 0.35] });
  // Door: opens as they approach (progress), closes behind them (arrived). Sum clamps to 0–1.
  const closed = Animated.add(
    progress.interpolate({ inputRange: [0, DOOR_OPENS_AT, DOOR_OPEN_AT, 1], outputRange: [1, 1, 0, 0] }),
    arrived,
  );
  const panelScale = closed.interpolate({ inputRange: [0, 1], outputRange: [0.12, 1], extrapolate: 'clamp' });
  const glow = closed.interpolate({ inputRange: [0, 1], outputRange: [1, 0.15], extrapolate: 'clamp' });
  const signCinema = celebrate.interpolate({ inputRange: [0, 0.3, 1], outputRange: [1, 0, 0] });
  const signShowtime = celebrate.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] });
  const iconTurn = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  const label =
    left > 0 ? `Your avatar is running to the cinema, ${left} seconds to go` : 'Your avatar has arrived at the cinema. Showtime!';

  return (
    <View style={[styles.strip, { backgroundColor: t.surface, borderTopColor: t.border }]}>
      <Pressable
        onPress={restart}
        accessibilityRole="button"
        accessibilityLabel="Restart the run to the cinema"
        hitSlop={4}
        style={({ pressed }) => [
          styles.refresh,
          { backgroundColor: t.accent, backgroundImage: t.gradient.hero, boxShadow: t.shadow, transform: [{ scale: pressed ? 0.92 : 1 }] },
        ]}>
        <Animated.Text style={[styles.refreshGlyph, { color: t.accentText, transform: [{ rotate: iconTurn }] }]}>↻</Animated.Text>
      </Pressable>

      <View
        style={[styles.scene, { borderColor: t.border }]}
        onLayout={e => setTrackWidth(e.nativeEvent.layout.width)}
        accessible
        accessibilityRole="image"
        accessibilityLabel={label}
        pointerEvents="none">
        {/* Sky: day tint, then evening falls */}
        <View style={[StyleSheet.absoluteFill, { backgroundColor: t.surface, backgroundImage: t.gradient.skyDay }]} />
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: t.scene.skyNight, backgroundImage: t.gradient.skyNight, opacity: nightOpacity }]} />
        {STARS.map(([x, y, size], i) => (
          <Animated.View
            key={i}
            style={{
              position: 'absolute',
              left: `${x}%`,
              top: y,
              width: size,
              height: size,
              borderRadius: size,
              backgroundColor: t.scene.star,
              opacity: Animated.multiply(starsBase, i % 2 ? twinkleA : twinkleB),
            }}
          />
        ))}

        {/* Street with a glowing trail of the distance covered */}
        <View style={[styles.ground, { backgroundColor: t.scene.ground, borderTopColor: t.scene.groundLine }]} />
        <Animated.View
          style={[
            styles.trail,
            { width: distance + CHARACTER_W / 2, backgroundColor: t.accent, backgroundImage: `linear-gradient(90deg, ${withAlpha(t.accent, 0)} 0%, ${t.accent} 100%)`, transform: [{ scaleX: progress }] },
          ]}
        />

        <Cinema t={t} bulbs={bulbs} panelScale={panelScale} glow={glow} signCinema={signCinema} signShowtime={signShowtime} celebrate={celebrate} />

        {/* The runner: an avatar drawn after your photo */}
        <Animated.View style={[styles.shadow, { opacity: enter, transform: [{ translateX }, { scaleX: shadowScale }] }]} />
        <Animated.View style={[styles.character, { opacity: enter, transform: [{ translateX }, { translateY: bob }, { scale: enterScale }] }]}>
          <DustPuff stride={stride} phase={0} visible={!reduceMotion} color={t.scene.groundLine} />
          <DustPuff stride={stride} phase={0.5} visible={!reduceMotion} color={t.scene.groundLine} />
          <Runner stride={stride} outline={t.mode === 'dark'} accent={t.accent} />
        </Animated.View>
      </View>
    </View>
  );
}

function DustPuff({ stride, phase, visible, color }: { stride: Animated.Value; phase: number; visible: boolean; color: string }) {
  if (!visible) return null;
  // Each puff appears at the back foot on its step, drifts back and fades.
  const p: Animated.AnimatedInterpolation<number> =
    phase === 0
      ? stride.interpolate({ inputRange: [0, 1], outputRange: [0, 1] })
      : stride.interpolate({ inputRange: [0, 0.5, 0.5001, 1], outputRange: [0.5, 1, 0, 0.5] });
  const opacity = p.interpolate({ inputRange: [0, 0.1, 0.45, 1], outputRange: [0, 0.7, 0, 0] });
  const translateX = p.interpolate({ inputRange: [0, 0.45, 1], outputRange: [0, -12, -12] });
  const scale = p.interpolate({ inputRange: [0, 0.45, 1], outputRange: [0.4, 1.4, 1.4] });
  return <Animated.View style={[styles.puff, { backgroundColor: color, opacity, transform: [{ translateX }, { scale }] }]} />;
}

interface CinemaProps {
  t: Theme;
  bulbs: Animated.Value;
  panelScale: Animated.AnimatedInterpolation<number>;
  glow: Animated.AnimatedInterpolation<number>;
  signCinema: Animated.AnimatedInterpolation<number>;
  signShowtime: Animated.AnimatedInterpolation<number>;
  celebrate: Animated.Value;
}

function Cinema({ t, bulbs, panelScale, glow, signCinema, signShowtime, celebrate }: CinemaProps) {
  const on = bulbs.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0.25, 1] });
  const off = bulbs.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.25, 1, 0.25] });
  return (
    <View style={styles.cinema}>
      {/* Sparkles when the show starts */}
      {[-16, 0, 16].map((dx, i) => (
        <Animated.Text
          key={dx}
          style={[
            styles.sparkle,
            {
              color: t.scene.star,
              opacity: celebrate.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, 1, 0] }),
              transform: [
                { translateX: celebrate.interpolate({ inputRange: [0, 1], outputRange: [0, dx] }) },
                { translateY: celebrate.interpolate({ inputRange: [0, 1], outputRange: [6, -10 - (i % 2) * 6] }) },
                { scale: celebrate.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0.3, 1.2, 0.8] }) },
              ],
            },
          ]}>
          ✦
        </Animated.Text>
      ))}

      <View style={[styles.marquee, { backgroundColor: t.scene.building, boxShadow: `0px 0px 10px ${withAlpha(t.scene.doorLight, 0.35)}` }]}>
        <View style={styles.bulbRow}>
          {Array.from({ length: BULBS }, (_, i) => (
            <Animated.View key={i} style={[styles.bulb, { backgroundColor: t.scene.doorLight, opacity: i % 2 ? on : off }]} />
          ))}
        </View>
        <Animated.Text style={[styles.marqueeText, { color: t.scene.doorLight, opacity: signCinema }]}>CINEMA</Animated.Text>
        <Animated.Text style={[styles.marqueeText, styles.marqueeOverlay, { color: t.scene.buildingText, opacity: signShowtime }]}>
          SHOWTIME
        </Animated.Text>
      </View>

      <View style={[styles.facade, { backgroundColor: t.accent, backgroundImage: t.gradient.facade }]}>
        <View style={[styles.posterFrame, { left: 5, borderColor: withAlpha('#FFFFFF', 0.7), backgroundColor: withAlpha('#FFFFFF', 0.18) }]} />
        <View style={[styles.posterFrame, { right: 5, borderColor: withAlpha('#FFFFFF', 0.7), backgroundColor: withAlpha('#FFFFFF', 0.18) }]} />
        <View style={[styles.doorFrame, { backgroundColor: t.scene.building }]}>
          <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: t.scene.doorLight, backgroundImage: t.gradient.doorGlow, opacity: glow }]} />
          <Animated.View style={[styles.doorPanel, { left: 0, backgroundColor: t.scene.building, transformOrigin: 'left', transform: [{ scaleX: panelScale }] }]} />
          <Animated.View style={[styles.doorPanel, { right: 0, backgroundColor: t.scene.building, transformOrigin: 'right', transform: [{ scaleX: panelScale }] }]} />
        </View>
      </View>
      <View style={[styles.step, { backgroundColor: t.scene.groundLine }]} />
    </View>
  );
}

const GROUND = 10;

const styles = StyleSheet.create({
  strip: {
    height: 98,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    gap: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  refresh: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  refreshGlyph: { fontSize: 24, fontWeight: '800', lineHeight: 28 },
  scene: { flex: 1, height: 84, borderRadius: 16, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth },

  ground: { position: 'absolute', left: 0, right: 0, bottom: 0, height: GROUND, borderTopWidth: 1 },
  trail: { position: 'absolute', left: 0, bottom: GROUND - 2, height: 2, borderRadius: 1, transformOrigin: 'left' },

  // The runner (Runner.tsx) is 36 wide by 66 tall; its shadow sits between the feet.
  shadow: { position: 'absolute', left: 7, bottom: GROUND - 3, width: 24, height: 5, borderRadius: 3, backgroundColor: '#00000033' },
  character: { position: 'absolute', left: 0, bottom: GROUND - 3, width: CHARACTER_W, height: RUNNER_H },
  puff: { position: 'absolute', left: 6, bottom: 0, width: 6, height: 6, borderRadius: 3 },

  // Cinema sits at the right edge; the character stops centred on its door.
  cinema: { position: 'absolute', right: 0, bottom: GROUND - 1, width: CINEMA_W, alignItems: 'center' },
  sparkle: { position: 'absolute', bottom: 34, fontSize: 12, fontWeight: '900' },
  marquee: { width: CINEMA_W - 4, height: 18, borderRadius: 4, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 1 },
  bulbRow: { position: 'absolute', top: 2, left: 5, right: 5, flexDirection: 'row', justifyContent: 'space-between' },
  bulb: { width: 3, height: 3, borderRadius: 2 },
  marqueeText: { fontSize: 9, fontWeight: '900', letterSpacing: 1.4 },
  marqueeOverlay: { position: 'absolute', bottom: 1 },
  facade: { width: CINEMA_W - 12, height: 48, alignItems: 'center', justifyContent: 'flex-end', borderTopLeftRadius: 2, borderTopRightRadius: 2 },
  posterFrame: { position: 'absolute', top: 8, width: 14, height: 22, borderWidth: 1, borderRadius: 2 },
  doorFrame: { width: 28, height: 40, borderTopLeftRadius: 14, borderTopRightRadius: 14, overflow: 'hidden' },
  doorPanel: { position: 'absolute', top: 0, bottom: 0, width: 14 },
  step: { width: CINEMA_W - 4, height: 2, borderRadius: 1 },
});
