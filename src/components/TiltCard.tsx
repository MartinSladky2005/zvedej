import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { Animated, PanResponder, Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { spring, useReducedMotion } from '../lib/motion';

const clamp = (v: number) => Math.max(-1, Math.min(1, v));

/**
 * Karta, která se pod prstem (na počítači pod myší) jemně nakloní ve 3D a přejede po ní odlesk.
 * Po puštění se pružně vrátí. Svislé rolování stránky má přednost – karta ho nepřebírá.
 * Při omezeném pohybu (nastavení systému) zůstane karta v klidu.
 */
export function TiltCard({
  children,
  style,
  maxTilt = 7,
  shineOpacity = 0.32,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /** největší náklon ve stupních */
  maxTilt?: number;
  shineOpacity?: number;
}) {
  const reduce = useReducedMotion();
  const ref = React.useRef<React.ComponentRef<typeof View>>(null);
  const [size, setSize] = React.useState({ w: 0, h: 0 });
  // poloha prstu na kartě: -1 (vlevo/nahoře) … 1 (vpravo/dole)
  const [px] = React.useState(() => new Animated.Value(0));
  const [py] = React.useState(() => new Animated.Value(0));
  const [active] = React.useState(() => new Animated.Value(0));
  const box = React.useRef({ x: 0, y: 0, w: 1, h: 1 });

  const moveTo = (pageX: number, pageY: number, follow: boolean) => {
    const b = box.current;
    const x = clamp(((pageX - b.x) / b.w) * 2 - 1);
    const y = clamp(((pageY - b.y) / b.h) * 2 - 1);
    if (follow) {
      // prst táhne kartu přímo (1:1), bez zpoždění
      px.setValue(x);
      py.setValue(y);
    } else {
      spring(px, x, { response: 0.2 }).start();
      spring(py, y, { response: 0.2 }).start();
    }
  };
  const start = (pageX: number, pageY: number) => {
    spring(active, 1, { response: 0.25 }).start();
    ref.current?.measureInWindow((x, y, w, h) => {
      box.current = { x, y, w: w || 1, h: h || 1 };
      moveTo(pageX, pageY, false);
    });
  };
  const end = () => {
    // návrat s malým překmitem, jako by karta byla pružně uchycená
    spring(px, 0, { response: 0.5, damping: 0.6 }).start();
    spring(py, 0, { response: 0.5, damping: 0.6 }).start();
    spring(active, 0, { response: 0.4 }).start();
  };

  const latest = React.useRef({ start, end, moveTo, reduce });
  React.useEffect(() => {
    latest.current = { start, end, moveTo, reduce };
  });

  // eslint-disable-next-line react-hooks/refs -- handlery čtou aktuální hodnoty přes ref až při gestu
  const [pan] = React.useState(() =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => !latest.current.reduce,
      onMoveShouldSetPanResponder: () => false,
      // rolování stránky smí gesto kdykoli převzít
      onPanResponderTerminationRequest: () => true,
      onPanResponderGrant: (_, g) => latest.current.start(g.x0, g.y0),
      onPanResponderMove: (_, g) => latest.current.moveTo(g.moveX, g.moveY, true),
      onPanResponderRelease: () => latest.current.end(),
      onPanResponderTerminate: () => latest.current.end(),
    }),
  );

  // myš na webu: náklon při najetí, bez kliknutí
  const mouse =
    Platform.OS === 'web' && !reduce
      ? {
          onMouseEnter: (e: { nativeEvent: { clientX: number; clientY: number } }) => start(e.nativeEvent.clientX, e.nativeEvent.clientY),
          onMouseMove: (e: { nativeEvent: { clientX: number; clientY: number } }) =>
            moveTo(e.nativeEvent.clientX, e.nativeEvent.clientY, true),
          onMouseLeave: end,
        }
      : {};

  const rotateY = px.interpolate({ inputRange: [-1, 1], outputRange: [`-${maxTilt}deg`, `${maxTilt}deg`] });
  const rotateX = py.interpolate({ inputRange: [-1, 1], outputRange: [`${maxTilt}deg`, `-${maxTilt}deg`] });
  const scale = active.interpolate({ inputRange: [0, 1], outputRange: [1, 1.015] });
  // odlesk jede proti náklonu, jako světlo odražené od lesklé plochy
  const shineX = px.interpolate({ inputRange: [-1, 1], outputRange: [-size.w * 0.6, size.w * 0.1] });
  const shineY = py.interpolate({ inputRange: [-1, 1], outputRange: [-size.h * 0.5, size.h * 0.1] });

  return (
    <Animated.View
      ref={ref}
      onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      {...pan.panHandlers}
      {...mouse}
      style={[style, { transform: [{ perspective: 800 }, { rotateX }, { rotateY }, { scale }] }]}
    >
      {children}
      {size.w > 0 && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.shine,
            {
              width: size.w * 1.5,
              height: size.h * 1.4,
              opacity: Animated.multiply(active, shineOpacity),
              transform: [{ translateX: shineX }, { translateY: shineY }],
            },
          ]}
        >
          <LinearGradient
            colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.55)', 'rgba(255,255,255,0.9)', 'rgba(255,255,255,0.55)', 'rgba(255,255,255,0)']}
            locations={[0.25, 0.42, 0.5, 0.58, 0.75]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  shine: { position: 'absolute', left: 0, top: 0 },
});
