import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, View } from 'react-native';
import { useTopInset } from '../lib/insets';
import { useReducedMotion } from '../lib/motion';
import { useInbox } from '../providers/InboxProvider';
import { useSettings } from '../providers/SettingsProvider';
import { T } from './ui';

const SHOW_MS = 5000;

/** Krátké upozornění nahoře: nová zpráva / žádost o přátelství. Klepnutím otevře konverzaci nebo Přátele. */
export function InboxToast() {
  const { notice, dismissNotice } = useInbox();
  const { t, colors } = useSettings();
  const top = useTopInset();
  const reduce = useReducedMotion();
  const y = useRef(new Animated.Value(-160)).current;

  useEffect(() => {
    if (!notice) return;
    y.setValue(-160);
    Animated.spring(y, { toValue: 0, useNativeDriver: true, damping: 18, stiffness: 220, mass: 0.8 }).start();
    const timer = setTimeout(hide, SHOW_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notice?.key]);

  function hide() {
    Animated.timing(y, { toValue: -160, duration: reduce ? 0 : 200, useNativeDriver: true }).start(() => dismissNotice());
  }

  const shown = notice;
  if (!shown) return null;
  const who = shown.fromName || t('soc.someone');
  const open = () => {
    hide();
    if (shown.kind === 'message') router.push(`/chat/${shown.fromId}`);
    else router.push('/friends');
  };

  return (
    <Animated.View
      pointerEvents="box-none"
      style={{ position: 'absolute', left: 0, right: 0, top: top + 8, alignItems: 'center', transform: [{ translateY: y }], zIndex: 1000 }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${shown.kind === 'message' ? t('soc.newMessage') : t('soc.newRequest')}: ${who}`}
        onPress={open}
        style={({ pressed }) => ({
          width: '92%',
          maxWidth: 480,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          paddingVertical: 12,
          paddingHorizontal: 14,
          borderRadius: 18,
          borderCurve: 'continuous',
          backgroundColor: colors.surface,
          borderWidth: 1,
          borderColor: colors.border,
          boxShadow: '0 10px 30px rgba(11,27,51,0.18)',
          opacity: pressed ? 0.85 : 1,
        })}
      >
        <View
          style={{
            width: 40,
            height: 40,
            borderRadius: 20,
            backgroundColor: colors.primarySoft,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons
            name={shown.kind === 'message' ? 'chatbubble-ellipses' : 'person-add'}
            size={20}
            color={colors.primaryText}
          />
        </View>
        <View style={{ flex: 1 }}>
          <T v="caption" muted numberOfLines={1}>
            {shown.kind === 'message' ? t('soc.newMessage') : t('soc.newRequest')}
          </T>
          <T style={{ fontWeight: '700' }} numberOfLines={1}>
            {shown.kind === 'message' ? who : t('soc.wantsFriend', { who })}
          </T>
          {shown.kind === 'message' && !!shown.body && (
            <T v="small" muted numberOfLines={1}>
              {shown.body}
            </T>
          )}
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={t('common.close')} onPress={hide} hitSlop={10}>
          <Ionicons name="close" size={18} color={colors.textMuted} />
        </Pressable>
      </Pressable>
    </Animated.View>
  );
}
