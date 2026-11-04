// CineShelf · AI-assisted code: generated with Claude (Anthropic) via Claude Code, Nov 2026, from my
// requirements and feedback, then run and tested in my project. See README › "AI use and sources".
// Third-party code used here: react (MIT); react-native (MIT); react-native-svg (MIT).
import React, { useMemo } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';
import { RUN_CYCLE, type Keyframes } from './cinemaRunLogic';
import { RUNNER_LOOK as L, withAlpha } from './palette';

export const RUNNER_W = 36;
export const RUNNER_H = 66;

type Angle = Animated.AnimatedInterpolation<string>;

/**
 * The avatar that runs to the cinema, drawn after the user's photo, in profile facing right:
 * short dark buzz cut with a receding hairline, full dark beard greying at the chin, thin rectangular
 * tinted glasses, black short-sleeved shirt with a white rounded "0" print, silver chain, dark trousers.
 *
 * Human proportions (head ≈ 1/5 of the height) and real joints: each thigh → shin → trainer and
 * upper arm → forearm → hand is its own view rotating at the hip/knee/shoulder/elbow, driven by the
 * RUN_CYCLE keyframes (tested in cinemaRunLogic.test.ts). Everything runs on the native driver.
 */
export function Runner({ stride, outline, accent }: { stride: Animated.Value; outline: boolean; accent: string }) {
  const a = useMemo(() => {
    const deg = (k: Keyframes): Angle => stride.interpolate({ inputRange: k.input, outputRange: k.output.map(v => `${v}deg`) });
    return {
      hipNear: deg(RUN_CYCLE.hipNear),
      hipFar: deg(RUN_CYCLE.hipFar),
      kneeNear: deg(RUN_CYCLE.kneeNear),
      kneeFar: deg(RUN_CYCLE.kneeFar),
      shoulderNear: deg(RUN_CYCLE.shoulderNear),
      shoulderFar: deg(RUN_CYCLE.shoulderFar),
      elbowNear: deg(RUN_CYCLE.elbowNear),
      elbowFar: deg(RUN_CYCLE.elbowFar),
    };
  }, [stride]);
  // On the dark theme's night sky a faint rim keeps the black shirt and trousers readable.
  const rim = outline ? withAlpha('#FFFFFF', 0.5) : 'none';

  return (
    <View style={styles.box} pointerEvents="none">
      <View style={styles.lean}>
        <Arm far shoulder={a.shoulderFar} elbow={a.elbowFar} rim={rim} />
        <Leg far hip={a.hipFar} knee={a.kneeFar} rim={rim} accent={accent} />
        <Leg hip={a.hipNear} knee={a.kneeNear} rim={rim} accent={accent} />
        <View style={[styles.neck, { backgroundColor: L.skinShade }]} />
        <Torso rim={rim} />
        <Head />
        <Arm shoulder={a.shoulderNear} elbow={a.elbowNear} rim={rim} />
      </View>
    </View>
  );
}

function Head() {
  return (
    <Svg style={styles.head} width={11.4} height={12.8} viewBox="0 0 16 18">
      {/* Skull and face in profile: forehead, brow, nose, lips, chin */}
      <Path
        d="M3.6 14.5 C1.2 12.5 0.6 7.5 2.2 4.4 C3.8 1.2 7.8 0.2 10.6 0.9 C13.0 1.5 14.4 3.2 14.6 5.4 C14.7 6.0 14.6 6.4 14.3 6.8 C14.6 7.6 15.6 8.8 16.0 9.6 C16.1 10.1 15.4 10.3 14.8 10.3 C15.0 10.8 15.1 11.2 14.9 11.5 C15.0 11.9 14.9 12.3 14.6 12.5 C14.9 13.3 14.7 14.4 13.6 14.8 C11.6 15.4 9.4 15.2 7.4 14.4 Z"
        fill={L.skin}
      />
      {/* Ear */}
      <Ellipse cx={6.0} cy={9.2} rx={1.3} ry={1.9} fill={L.skinShade} />
      <Path d="M5.6 8.2 C6.4 8.4 6.6 9.6 5.9 10.2" stroke={L.skinDeep} strokeWidth={0.35} fill="none" />
      {/* Short buzz cut, receding at the temples */}
      <Path
        d="M2.0 10.2 C0.6 7.6 1.4 3.6 3.4 2.0 C5.6 0.4 9.4 0.0 11.8 1.0 C12.6 1.4 13.0 1.9 13.0 2.4 C11.0 1.9 8.6 2.0 7.2 3.2 C6.4 4.2 6.6 6.0 7.0 7.4 L5.0 7.6 C3.6 8.2 3.0 9.2 3.2 10.6 Z"
        fill={L.hair}
      />
      {/* Full beard and moustache */}
      <Path
        d="M7.2 7.6 L8.4 7.4 C9.0 9.0 10.6 9.9 12.6 10.0 C13.6 10.0 14.4 9.9 15.0 10.2 C15.6 10.5 15.4 11.0 15.0 11.2 C15.3 11.8 15.4 12.6 15.2 13.4 C15.0 14.8 14.2 16.2 12.6 16.8 C10.6 17.4 8.4 16.8 7.2 15.6 C6.4 14.6 6.4 12.0 6.8 10.6 Z"
        fill={L.beard}
      />
      {/* Grey at the chin */}
      <Path d="M11.6 16.9 C13.4 16.7 14.8 15.5 15.1 13.8 C14.7 15.0 13.6 15.6 12.2 15.6 C11.6 16.0 11.4 16.5 11.6 16.9 Z" fill={L.beardGrey} />
      {/* Mouth */}
      <Path d="M13.4 11.85 L15.05 11.75" stroke={L.lip} strokeWidth={0.55} strokeLinecap="round" />
      {/* Brow, eye, and thin rectangular tinted glasses with the arm running back to the ear */}
      <Path d="M12.4 5.7 C13.4 5.4 14.3 5.4 15.0 5.6" stroke={L.hair} strokeWidth={0.8} strokeLinecap="round" fill="none" />
      <Path d="M12.7 7.1 L6.6 7.5 L5.7 8.5" stroke={L.frame} strokeWidth={0.5} strokeLinejoin="round" fill="none" />
      <Ellipse cx={14.0} cy={7.6} rx={0.45} ry={0.5} fill={L.eye} />
      <Rect x={12.6} y={6.5} width={3.0} height={2.2} rx={0.35} fill={L.lens} stroke={L.frame} strokeWidth={0.5} />
    </Svg>
  );
}

function Torso({ rim }: { rim: string }) {
  return (
    <Svg style={styles.torso} width={12} height={24} viewBox="0 0 12 24">
      {/* Black shirt, worn loose over the trousers */}
      <Path
        d="M2.2 1.6 C0.6 2.4 0.2 4.4 0.4 7.0 L1.0 21.8 C1.0 22.8 2.0 23.4 3.0 23.4 L9.4 23.4 C10.4 23.4 11.0 22.8 11.0 21.8 L11.3 9.0 C11.6 6.2 10.6 3.0 8.6 1.6 Z"
        fill={L.shirt}
        stroke={rim}
        strokeWidth={0.4}
      />
      {/* Collar */}
      <Path d="M2.0 1.7 C4.0 0.5 7.0 0.3 8.8 1.5 L8.2 3.3 C6.6 2.5 4.4 2.5 2.8 3.3 Z" fill={L.shirtLight} />
      {/* Silver chain */}
      <Path d="M6.0 1.6 C6.6 3.8 8.4 4.6 9.8 3.5" stroke={L.chain} strokeWidth={0.45} fill="none" />
      {/* White rounded "0" print with its inner outline */}
      <Rect x={5.2} y={8.4} width={4.6} height={6.6} rx={1.7} fill={L.shirtLight} stroke={L.print} strokeWidth={0.8} />
      <Rect x={5.95} y={9.2} width={3.1} height={5.0} rx={1.1} fill="none" stroke={L.print} strokeWidth={0.35} />
      {/* Buttons */}
      {[6, 10.5, 15, 19.5].map(y => (
        <Circle key={y} cx={10.75} cy={y} r={0.32} fill={L.button} />
      ))}
    </Svg>
  );
}

function Leg({ hip, knee, far, rim, accent }: { hip: Angle; knee: Angle; far?: boolean; rim: string; accent: string }) {
  const fill = far ? L.trousersFar : L.trousers;
  return (
    <Animated.View style={[styles.thigh, far && styles.far, { transform: [{ rotate: hip }] }]}>
      <Svg width={7.2} height={16} viewBox="0 0 7.2 16">
        <Path d="M0.6 0 L6.6 0 C6.9 5 6.4 11 5.9 16 L1.3 16 C0.7 11 0.3 5 0.6 0 Z" fill={fill} stroke={rim} strokeWidth={0.4} />
      </Svg>
      <Animated.View style={[styles.shin, { transform: [{ rotate: knee }] }]}>
        <Svg width={5.8} height={15.4} viewBox="0 0 5.8 15.4">
          <Path d="M0.3 0 L5.5 0 C5.6 5 4.9 11 4.6 15.4 L1.4 15.4 C1.0 11 0.2 5 0.3 0 Z" fill={fill} stroke={rim} strokeWidth={0.4} />
        </Svg>
        {/* Trainer, with a stripe in the theme's accent color */}
        <Svg style={styles.shoe} width={9.4} height={4} viewBox="0 0 9.4 4">
          <Path d="M0.6 0.4 L4.4 0.2 C5.4 0.6 6.6 1.1 8.0 1.6 C8.9 2.0 9.1 3.0 8.6 3.4 L0.8 3.4 C0.2 3.3 0.2 0.8 0.6 0.4 Z" fill={L.shoe} />
          <Path d="M0.6 3.4 L8.7 3.4" stroke={L.sole} strokeWidth={0.8} />
          <Path d="M3.0 1.5 C4.4 2.2 5.9 2.4 7.4 2.2" stroke={accent} strokeWidth={0.6} fill="none" />
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}

function Arm({ shoulder, elbow, far, rim }: { shoulder: Angle; elbow: Angle; far?: boolean; rim: string }) {
  const skin = far ? L.skinShade : L.skin;
  return (
    <Animated.View style={[styles.upperArm, far && styles.far, { transform: [{ rotate: shoulder }] }]}>
      <Svg width={4.6} height={11.4} viewBox="0 0 4.6 11.4">
        <Path d="M0.6 5.4 L4.0 5.4 C4.1 7.8 3.9 9.8 3.7 11.4 L0.9 11.4 C0.7 9.8 0.5 7.8 0.6 5.4 Z" fill={skin} />
        {/* Short black sleeve */}
        <Path d="M0.1 0.8 C0.1 0.3 0.6 0 1.2 0 L3.4 0 C4.0 0 4.5 0.3 4.5 0.8 L4.5 6.2 C3.2 6.7 1.4 6.7 0.1 6.2 Z" fill={L.shirt} stroke={rim} strokeWidth={0.35} />
      </Svg>
      <Animated.View style={[styles.forearm, { transform: [{ rotate: elbow }] }]}>
        <Svg width={3.8} height={10.4} viewBox="0 0 3.8 10.4">
          <Path d="M0.3 0 L3.5 0 C3.5 3.5 3.2 6.2 3.0 8.0 L0.8 8.0 C0.6 6.2 0.3 3.5 0.3 0 Z" fill={skin} />
          <Ellipse cx={1.9} cy={8.9} rx={1.55} ry={1.4} fill={skin} />
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  box: { width: RUNNER_W, height: RUNNER_H },
  // Leaning into the run.
  lean: { width: RUNNER_W, height: RUNNER_H, transform: [{ rotate: '7deg' }] },
  head: { position: 'absolute', left: 12.6, top: 0 },
  neck: { position: 'absolute', left: 16.5, top: 10.6, width: 4, height: 4, borderRadius: 1 },
  torso: { position: 'absolute', left: 12.2, top: 13.2 },
  // Joints: hip (17.5, 34.5), knee 15 below it; shoulder (18.3, 15.4), elbow 10.4 below it.
  thigh: { position: 'absolute', left: 13.9, top: 34.5, width: 7.2, height: 16, transformOrigin: 'top' },
  shin: { position: 'absolute', left: 0.7, top: 15, width: 5.8, height: 15.4, transformOrigin: 'top' },
  shoe: { position: 'absolute', left: -0.4, top: 13.6 },
  upperArm: { position: 'absolute', left: 16, top: 15.4, width: 4.6, height: 11.4, transformOrigin: 'top' },
  forearm: { position: 'absolute', left: 0.4, top: 10.4, width: 3.8, height: 10.4, transformOrigin: 'top' },
  far: { opacity: 0.85 },
});
