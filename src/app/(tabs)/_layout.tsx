import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Tabs, type BottomTabBarProps } from 'expo-router/js-tabs';
import React from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { springConfig, useReducedMotion } from '../../lib/motion';
import { useBottomInset } from '../../lib/insets';
import { LionLogo } from '../../components/Logo';
import { TourTarget } from '../../components/tour/TourTarget';
import { Avatar, type IconName } from '../../components/ui';
import { useAuth } from '../../providers/AuthProvider';
import { useSettings } from '../../providers/SettingsProvider';
import type { TKey } from '../../lib/i18n';
import { emitTabEnter } from '../../lib/tabReset';
import { SIDEBAR_WIDTH, useIsDesktop } from '../../lib/layout';
import { radius, rounded } from '../../lib/theme';
import { CountBadge } from '../../components/SocialButtons';
import { useInbox } from '../../providers/InboxProvider';

const ICONS: Record<string, { on: IconName; off: IconName; label: TKey }> = {
  training: { on: 'barbell', off: 'barbell-outline', label: 'tab.training' },
  challenge: { on: 'play-circle', off: 'play-circle-outline', label: 'tab.challenge' },
  settings: { on: 'settings', off: 'settings-outline', label: 'tab.settings' },
};

/** Spodní lišta ve stylu Instagramu – jen ikony, aktivní ikona je plná. */
function InstaTabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const bottomInset = useBottomInset();
  const { colors, t, tap } = useSettings();
  const { profile } = useAuth();
  const dark = state.routes[state.index]?.name === 'challenge';
  const fg = dark ? '#FFFFFF' : colors.text;
  const desktop = useIsDesktop();
  if (!desktop) return <FloatingTabBar state={state} emitter={emitter} navigateToTab={navigateToTab} />;

  return (
    <View
      style={[
        desktop ? [styles.side, { borderRightColor: dark ? '#222' : colors.border }] : styles.bar,
        {
          // iPhony s tlačítkem nemají spodní odsazení – ikony by byly nalepené u okraje displeje
          paddingBottom: desktop ? 16 : Math.max(bottomInset, 22),
          backgroundColor: dark ? '#000000' : colors.tabBar,
          borderTopColor: dark ? '#222' : colors.border,
        },
      ]}
    >
      {/* na počítači: postranní panel s názvem aplikace nahoře */}
      {desktop && <Text style={[styles.brand, { color: dark ? '#FFFFFF' : colors.text }]}>Zvedej</Text>}
      {state.routes.map((route, index) => {
        const focused = state.index === index;
        const onPress = () => {
          tap();
          const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (event.defaultPrevented) return;
          // sekce se otevře na výchozí záložce – i při klepnutí na ikonu sekce, ve které už jsem
          emitTabEnter(route.name);
          if (!focused) navigateToTab(route.key);
        };
        let icon: React.ReactNode;
        let label: string;
        if (route.name === 'index') {
          label = t('tab.csv');
          icon = (
            <View style={{ opacity: focused ? 1 : 0.6 }}>
              <LionLogo height={30} />
            </View>
          );
        } else if (route.name === 'profile') {
          label = t('tab.profile');
          icon = (
            <View style={[styles.avatarWrap, { borderColor: focused ? fg : 'transparent' }]}>
              <Avatar uri={profile?.avatarUrl} name={`${profile?.firstName ?? ''} ${profile?.lastName ?? ''}`} size={26} />
            </View>
          );
        } else {
          const i = ICONS[route.name];
          label = t(i.label);
          icon = <Ionicons name={focused ? i.on : i.off} size={27} color={focused && !dark ? colors.primaryText : fg} />;
        }
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected: focused }}
            onPress={onPress}
            style={(state) =>
              desktop
                ? [
                    styles.sideItem,
                    // na webu Pressable hlásí i najetí myší
                    ((state as { hovered?: boolean }).hovered || focused) && {
                      backgroundColor: dark ? '#1A1A1A' : colors.surface,
                    },
                  ]
                : styles.item
            }
          >
            {desktop ? (
              <TourTarget id={`tab-${route.name}`} style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                <View style={styles.sideIcon}>{icon}</View>
                <Text style={[styles.sideLabel, { color: fg, fontWeight: focused ? '800' : '500' }]}>{label}</Text>
              </TourTarget>
            ) : (
              <TourTarget id={`tab-${route.name}`} style={{ alignItems: 'center', gap: 4, paddingHorizontal: 6 }}>
                {icon}
                <View style={[styles.dot, { backgroundColor: focused ? (dark ? '#FFF' : colors.primary) : 'transparent' }]} />
              </TourTarget>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

/** Pružina pro rozměry (šířka/poloha) – ty nejdou animovat v nativním vlákně. */
const layoutSpring = (v: Animated.Value, to: number, response: number, damping: number) =>
  Animated.spring(v, { toValue: to, ...springConfig(response, damping), useNativeDriver: false });

/**
 * Plovoucí spodní lišta (telefon): ikony s popisky v zaoblené „pilulce“.
 * Výběr se při přepnutí přelije jako kapka – přední okraj vyrazí rychleji než zadní,
 * takže se cestou natáhne a v cíli zase stáhne.
 */
function FloatingTabBar({ state, emitter, navigateToTab }: Pick<BottomTabBarProps, 'state' | 'emitter' | 'navigateToTab'>) {
  const bottomInset = useBottomInset();
  const { colors, t, tap } = useSettings();
  const { profile } = useAuth();
  const inbox = useInbox();
  const inboxCount = inbox.unread + inbox.requests;
  const reduce = useReducedMotion();
  const video = state.routes[state.index]?.name === 'challenge';
  const n = state.routes.length;
  const [w, setW] = React.useState(0);
  const itemW = w > 0 ? (w - 2 * INSET) / n : 0;
  const [left] = React.useState(() => new Animated.Value(0));
  const [right] = React.useState(() => new Animated.Value(0));
  // jeden stálý uzel pro šířku – překreslení lišty během animace (např. nový počet zpráv) ji nepřeruší
  const [blobW] = React.useState(() => Animated.subtract(right, left));
  const placed = React.useRef(false);
  const prev = React.useRef(state.index);

  React.useEffect(() => {
    if (!itemW) return;
    // zvýraznění přesahuje šířku položky o stejný kus na obě strany (pokryje i „Nastavení“);
    // lišta má po stranách odsazení, takže je stejně široké a souměrné i u krajních záložek
    const L = INSET + state.index * itemW - OVER;
    const R = INSET + (state.index + 1) * itemW + OVER;
    const forward = state.index >= prev.current;
    prev.current = state.index;
    if (!placed.current || reduce) {
      left.setValue(L);
      right.setValue(R);
      placed.current = true;
      return;
    }
    // vede okraj ve směru pohybu, druhý dobíhá s mírným zpožděním
    const lead = (v: Animated.Value, to: number) => layoutSpring(v, to, 0.3, 0.92);
    const trail = (v: Animated.Value, to: number) => layoutSpring(v, to, 0.5, 0.9);
    Animated.parallel(forward ? [trail(left, L), lead(right, R)] : [lead(left, L), trail(right, R)]).start();
  }, [state.index, itemW, reduce, left, right]);

  const dark = video || colors.bg !== '#FFFFFF';
  const pillBg = video ? '#1C1C1E' : dark ? colors.surface : colors.bg;
  const blob = video ? 'rgba(255,255,255,0.16)' : colors.primarySoft;
  const on = video ? '#FFFFFF' : colors.primaryText;
  const off = video ? 'rgba(255,255,255,0.62)' : colors.textMuted;

  return (
    <View
      style={{
        backgroundColor: video ? '#000000' : colors.bg,
        paddingHorizontal: 14,
        paddingTop: 6,
        // lišta se nesmí dotýkat spodního okraje displeje: nad domovskou čárou malá mezera,
        // na iPhonech s tlačítkem (bez spodního odsazení) větší
        paddingBottom: bottomInset > 0 ? bottomInset + 8 : 26,
      }}
    >
      <View
        onLayout={(e) => setW(e.nativeEvent.layout.width)}
        style={[
          styles.pill,
          {
            backgroundColor: pillBg,
            borderColor: video ? '#2C2C2E' : colors.border,
            boxShadow: dark ? '0 6px 20px rgba(0,0,0,0.45)' : '0 6px 20px rgba(11,27,51,0.10)',
          },
        ]}
      >
        {itemW > 0 && (
          <Animated.View
            pointerEvents="none"
            style={[styles.blob, { backgroundColor: blob, left, width: blobW }]}
          />
        )}
        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const color = focused ? on : off;
          const onPress = () => {
            tap();
            const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (event.defaultPrevented) return;
            emitTabEnter(route.name);
            if (!focused) navigateToTab(route.key);
          };
          let icon: React.ReactNode;
          let label: string;
          if (route.name === 'index') {
            label = t('tab.csv');
            icon = (
              <View style={{ opacity: focused ? 1 : 0.65 }}>
                <LionLogo height={24} />
              </View>
            );
          } else if (route.name === 'profile') {
            label = t('tab.profile');
            icon = (
              <View style={[styles.avatarWrap, { borderColor: focused ? on : 'transparent' }]}>
                <Avatar uri={profile?.avatarUrl} name={`${profile?.firstName ?? ''} ${profile?.lastName ?? ''}`} size={20} />
                <CountBadge n={inboxCount} top={-6} right={-10} />
              </View>
            );
          } else {
            const i = ICONS[route.name];
            label = t(route.name === 'challenge' ? 'tab.challengeShort' : i.label);
            icon = <Ionicons name={focused ? i.on : i.off} size={22} color={color} />;
          }
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityLabel={label}
              accessibilityState={{ selected: focused }}
              onPress={onPress}
              style={styles.pillItem}
            >
              <TourTarget id={`tab-${route.name}`} style={{ alignItems: 'center', gap: 3 }}>
                <View style={{ height: 26, justifyContent: 'center' }}>{icon}</View>
                <Text numberOfLines={1} style={[styles.pillLabel, { color, fontWeight: focused ? '700' : '600' }]}>
                  {label}
                </Text>
              </TourTarget>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** mezera mezi okrajem pilulky a výběrem */
const PAD = 4;
const OVER = 6;
/** vnitřní odsazení lišty po stranách – místo pro přesah zvýraznění u krajních záložek */
const INSET = OVER + PAD;

export default function TabsLayout() {
  // na počítači (široké okno v prohlížeči) je navigace vlevo, na telefonu dole
  const desktop = useIsDesktop();
  const { colors } = useSettings();
  // nejčastěji otevíranou záložku Tréninky připravíme dopředu, aby se po klepnutí ukázala hned
  React.useEffect(() => {
    const timer = setTimeout(() => {
      try {
        router.prefetch('/training');
      } catch {}
    }, 1200);
    return () => clearTimeout(timer);
  }, []);
  return (
    <Tabs
      tabBar={(p) => <InstaTabBar {...p} />}
      screenOptions={{
        headerShown: false,
        tabBarPosition: desktop ? 'left' : 'bottom',
        // pozadí kolem sloupce s obsahem na počítači
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="training" />
      <Tabs.Screen name="challenge" />
      <Tabs.Screen name="settings" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 8,
  },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: 44 },
  avatarWrap: { borderWidth: 2, borderRadius: 20, borderCurve: 'continuous', padding: 1 },
  dot: { width: 4, height: 4, borderRadius: 2 },
  pill: {
    flexDirection: 'row',
    height: 62,
    paddingHorizontal: INSET,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
  },
  blob: { position: 'absolute', top: PAD, bottom: PAD, borderRadius: radius.pill },
  pillItem: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 44 },
  pillLabel: { fontSize: 11, letterSpacing: 0 },
  side: {
    width: SIDEBAR_WIDTH,
    borderRightWidth: StyleSheet.hairlineWidth,
    paddingTop: 28,
    paddingHorizontal: 12,
    gap: 4,
  },
  brand: { fontSize: 30, fontWeight: '900', letterSpacing: -0.5, paddingHorizontal: 12, marginBottom: 24 },
  sideItem: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12, paddingHorizontal: 12, ...rounded(radius.md) },
  sideIcon: { width: 40, alignItems: 'center' },
  sideLabel: { fontSize: 17 },
});
