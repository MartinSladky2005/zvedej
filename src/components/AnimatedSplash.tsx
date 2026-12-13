import { Jost_800ExtraBold } from '@expo-google-fonts/jost/800ExtraBold';
import { useFonts } from 'expo-font';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useBottomInset, useTopInset } from '../lib/insets';
import { FONTS } from '../lib/theme';
import { BarbellHalf, SPLASH_BAR } from './Logo';

/**
 * Úvodní obrazovka při načítání. Nahoře velký nápis Zvedej! písmem a barvou jako na ikoně
 * aplikace (Jost 800, tmavě modrá); písmena naskočí postupně a pak stojí, neskáčou.
 * Pod ním činka se třemi červenými kotouči: spadne z výšky a jako gumová činka se několikrát
 * odrazí, pokaždé méně. Stín na zemi se při dopadu zvětší a ztmavne.
 * Když činka leží a aplikace je načtená, nápis odjede nahoru a obrazovka zmizí.
 */
/** jak dlouho činka leží na zemi, než obrazovka zmizí (ms) */
const REST_MS = 1450;
/** výšky odrazů jako podíl výchozí výšky (každý odraz ztratí většinu energie) */
const BOUNCES = [0.36, 0.1, 0.03, 0.008];
/** doba pádu z výchozí výšky (ms); ostatní časy podle fyziky t ~ √h */
const FALL_MS = 760;
const WORD = 'Zvedej';
/** barva nápisu na ikoně aplikace (scripts/make-icons.mjs) */
const ICON_BLUE = '#0A3666';
const MUTED = '#52627A';
/** tmavší červená pro podpis dole (klidnější než červená vlajky) */
const BY_RED = '#A50F15';

export function AnimatedSplash({ ready, onDone }: { ready: boolean; onDone: () => void }) {
  const topInset = useTopInset();
  const bottomInset = useBottomInset();
  const { width, height } = useWindowDimensions();
  const side = 24;
  // písmo z ikony aplikace (Jost 800); než se načte, nápis čeká, aby nepřeskočil na jiné písmo
  const [fontLoaded, fontError] = useFonts({ Jost_800ExtraBold });
  const fontReady = fontLoaded || !!fontError;
  // nápis přes celou šířku: „Zvedej!“ v Jost 800 se zúženým prostrkáním ≈ 3,5 em
  const titleSize = Math.round(Math.min(150, (Math.min(width, 520) - side * 2) / 3.5));
  // činka jako vždy: dvě poloviny a mezi nimi střed osy (dřív s nápisem uprostřed)
  const mid = Math.max(130, Math.min(196, width - 40 - 140));
  const half = Math.min(130, Math.max(70, (width - 40 - mid) / 2));
  const barH = (half * 8) / 120;
  // výchozí výška pádu (px)
  const drop = Math.round(Math.min(height * 0.22, half * 1.4));

  const [chars] = useState(() => [...WORD, '!'].map(() => new Animated.Value(0)));
  const [sub] = useState(() => new Animated.Value(0));
  const [lift] = useState(() => new Animated.Value(0));
  const [leave] = useState(() => new Animated.Value(0));
  const readyRef = useRef(ready);
  const doneRef = useRef(onDone);
  useEffect(() => {
    readyRef.current = ready;
    doneRef.current = onDone;
  }, [ready, onDone]);

  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | null = null;
    lift.setValue(drop);

    // pád = zrychlení dolů, odraz = zpomalení nahoru (parabola)
    const fall = (h: number) =>
      Animated.timing(lift, { toValue: 0, duration: FALL_MS * Math.sqrt(h / drop), easing: Easing.in(Easing.quad), useNativeDriver: true });
    const rise = (h: number) =>
      Animated.timing(lift, { toValue: h, duration: FALL_MS * Math.sqrt(h / drop), easing: Easing.out(Easing.quad), useNativeDriver: true });
    const steps: Animated.CompositeAnimation[] = [Animated.delay(320), fall(drop)];
    for (const k of BOUNCES) steps.push(rise(drop * k), fall(drop * k));

    const finish = () => {
      if (!alive) return;
      if (!readyRef.current) {
        timer = setTimeout(finish, 100);
        return;
      }
      Animated.timing(leave, { toValue: 1, duration: 420, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(() =>
        doneRef.current(),
      );
    };
    Animated.sequence(steps).start(({ finished }) => {
      if (!alive || !finished) return;
      timer = setTimeout(finish, REST_MS);
    });
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
    };
  }, [lift, leave, drop]);

  // písmena naskočí zespodu jedno po druhém, až je načtené písmo
  useEffect(() => {
    if (!fontReady) return;
    Animated.stagger(
      55,
      chars.map((v) => Animated.spring(v, { toValue: 1, damping: 14, stiffness: 180, mass: 0.8, useNativeDriver: true })),
    ).start();
    Animated.timing(sub, { toValue: 1, duration: 500, delay: 520, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [fontReady, chars, sub]);

  // kotouče leží přímo na zemi (v kresbě jsou o ~7,8 % výšky odsazené od spodku)
  const restY = half * 0.078;
  const barbellY = lift.interpolate({ inputRange: [0, drop], outputRange: [restY, restY - drop] });
  // stín: čím výš činka je, tím je menší a světlejší
  const shadowScale = lift.interpolate({ inputRange: [0, drop], outputRange: [1, 0.45], extrapolate: 'clamp' });
  const shadowOpacity = lift.interpolate({ inputRange: [0, drop], outputRange: [1, 0.25], extrapolate: 'clamp' });
  const opacity = leave.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
  const titleLeave = leave.interpolate({ inputRange: [0, 1], outputRange: [0, -40] });

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.root, { opacity }]} pointerEvents={ready ? 'none' : 'auto'}>
      <Animated.View
        style={{ paddingTop: topInset + Math.round(height * 0.09), paddingHorizontal: side, transform: [{ translateY: titleLeave }] }}
      >
        <View style={styles.titleRow} accessible accessibilityRole="header" accessibilityLabel="Zvedej!">
          {[...WORD, '!'].map((ch, i) => (
            <Animated.Text
              key={i}
              style={[
                styles.title,
                {
                  fontSize: titleSize,
                  lineHeight: Math.round(titleSize * 1.12),
                  letterSpacing: -titleSize * 0.02,
                  color: ICON_BLUE,
                  opacity: chars[i],
                  transform: [{ translateY: chars[i].interpolate({ inputRange: [0, 1], outputRange: [titleSize * 0.5, 0] }) }],
                },
              ]}
            >
              {ch}
            </Animated.Text>
          ))}
        </View>
        <Animated.Text
          style={[
            styles.sub,
            { opacity: sub, transform: [{ translateY: sub.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] },
          ]}
        >
          Zvedej víc, přemýšlej míň.
        </Animated.Text>
      </Animated.View>

      <View style={styles.stage}>
        <View style={{ alignItems: 'center' }}>
          <Animated.View style={[styles.barbell, { transform: [{ translateY: barbellY }] }]}>
            <BarbellHalf height={half} />
            <View style={{ width: mid, height: barH, backgroundColor: SPLASH_BAR, marginHorizontal: -1 }} />
            <BarbellHalf height={half} flip />
          </Animated.View>
          {/* stín pod činkou */}
          <Animated.View
            style={[
              styles.shadow,
              { width: (half * 2 + mid) * 0.86, opacity: shadowOpacity, transform: [{ scaleX: shadowScale }] },
            ]}
          />
        </View>
      </View>

      <View style={[styles.byWrap, { bottom: bottomInset + 36 }]}>
        <Text style={styles.byWord}>By</Text>
        <Text style={styles.by}>{'Sladký&Vejvoda'}</Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { zIndex: 100, backgroundColor: '#FFFFFF' },
  titleRow: { flexDirection: 'row', alignItems: 'flex-end' },
  title: { fontFamily: 'Jost_800ExtraBold', includeFontPadding: false },
  sub: { color: MUTED, fontFamily: FONTS.semi, fontSize: 17, lineHeight: 22, marginTop: 6, marginLeft: 3 },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 60 },
  barbell: { flexDirection: 'row', alignItems: 'center', zIndex: 2 },
  shadow: { height: 8, borderRadius: 999, backgroundColor: 'rgba(11,27,51,0.08)', marginTop: -2 },
  byWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center', gap: 4 },
  byWord: { color: BY_RED, fontFamily: FONTS.medium, fontSize: 13, letterSpacing: 1 },
  by: { color: BY_RED, fontFamily: FONTS.bold, fontSize: 15, letterSpacing: 0.2 },
});
