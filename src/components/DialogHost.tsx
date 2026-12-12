import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { Animated, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useBottomInset } from '../lib/insets';
import { subscribeDialogs, type DialogRequest } from '../lib/dialog';
import { spring, useReducedMotion } from '../lib/motion';
import { radius } from '../lib/theme';
import { useSettings } from '../providers/SettingsProvider';
import { Button, Row, T } from './ui';

/** Vykresluje potvrzovací okna, upozornění a toasty v barvách aplikace. */
export function DialogHost() {
  const { colors } = useSettings();
  const bottom = useBottomInset();
  const [queue, setQueue] = useState<Exclude<DialogRequest, { kind: 'toast' }>[]>([]);
  const [toastMsg, setToastMsg] = useState<Extract<DialogRequest, { kind: 'toast' }> | null>(null);
  const [fade] = useState(() => new Animated.Value(0));
  const reduce = useReducedMotion();

  useEffect(
    () =>
      subscribeDialogs((r) => {
        if (r.kind === 'toast') setToastMsg(r);
        else setQueue((q) => [...q, r]);
      }),
    [],
  );

  // nová zpráva naváže z místa, kde je ta předchozí (animace jde kdykoli přerušit)
  useEffect(() => {
    if (!toastMsg) return;
    const show = reduce
      ? Animated.timing(fade, { toValue: 1, duration: 150, useNativeDriver: Platform.OS !== 'web' })
      : spring(fade, 1, { response: 0.35 });
    show.start();
    const timer = setTimeout(hide, toastMsg.action ? 5000 : 2400);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toastMsg]);

  function hide() {
    const id = toastMsg?.id;
    Animated.timing(fade, { toValue: 0, duration: 200, useNativeDriver: Platform.OS !== 'web' }).start(
      ({ finished }) => finished && setToastMsg((m) => (m?.id === id ? null : m)),
    );
  }

  const cur = queue[0];
  const close = (value: boolean) => {
    if (!cur) return;
    if (cur.kind === 'confirm') cur.resolve(value);
    else cur.resolve();
    setQueue((q) => q.slice(1));
  };

  return (
    <>
      <Modal visible={!!cur} transparent animationType="fade" onRequestClose={() => close(false)} statusBarTranslucent>
        <View style={[styles.backdrop, { backgroundColor: colors.overlay }]}>
          <View style={[styles.card, { backgroundColor: colors.bg, borderColor: colors.border }]}>
            {cur?.kind === 'confirm' && cur.options.title ? <T v="h3">{cur.options.title}</T> : null}
            {cur?.kind === 'notify' && cur.title ? <T v="h3">{cur.title}</T> : null}
            <T style={{ fontSize: 16, lineHeight: 22 }}>{cur?.message}</T>
            {cur?.kind === 'confirm' ? (
              <Row style={{ marginTop: 6 }}>
                <Button kind="secondary" title={cur.options.cancel} style={{ flex: 1 }} onPress={() => close(false)} />
                <Button
                  kind={cur.options.destructive ? 'danger' : 'primary'}
                  title={cur.options.ok}
                  style={{ flex: 1 }}
                  onPress={() => close(true)}
                />
              </Row>
            ) : (
              <Button title="OK" onPress={() => close(true)} style={{ marginTop: 6 }} />
            )}
          </View>
        </View>
      </Modal>

      {toastMsg && (
        <Animated.View
          pointerEvents="box-none"
          style={[
            styles.toastWrap,
            {
              bottom: bottom + 92,
              opacity: fade,
              transform: reduce ? [] : [{ translateY: fade.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }],
            },
          ]}
        >
          <View
            accessibilityLiveRegion="polite"
            style={[styles.toast, { backgroundColor: colors.primary }, toastMsg.action && { paddingRight: 6 }]}
          >
            {!toastMsg.action && <Ionicons name="checkmark-circle" size={20} color="#FFF" />}
            <T color="#FFF" style={{ fontWeight: '700', flexShrink: 1 }}>
              {toastMsg.message}
            </T>
            {toastMsg.action && (
              <Pressable
                accessibilityRole="button"
                hitSlop={8}
                onPress={() => {
                  toastMsg.action?.onPress();
                  hide();
                }}
                style={({ pressed }) => [styles.toastAction, { opacity: pressed ? 0.6 : 1 }]}
              >
                <T color="#FFF" style={{ fontWeight: '800' }}>
                  {toastMsg.action.label}
                </T>
              </Pressable>
            )}
          </View>
        </Animated.View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: {
    width: '100%',
    maxWidth: 420,
    borderRadius: radius.lg + 4, borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    padding: 20,
    gap: 12,
    overflow: 'hidden',
  },
  toastWrap: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: radius.pill,
    maxWidth: 420,
    borderCurve: 'continuous',
  },
  toastAction: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
});
