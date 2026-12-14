import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { useAuth } from '../providers/AuthProvider';
import { useInbox } from '../providers/InboxProvider';
import { useSettings } from '../providers/SettingsProvider';
import { IconButton, Row, T } from './ui';

/** Odznáček s počtem v rohu ikony. */
export function CountBadge({ n, top = -2, right = -4 }: { n: number; top?: number; right?: number }) {
  const { colors } = useSettings();
  if (n <= 0) return null;
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top,
        right,
        minWidth: 18,
        height: 18,
        borderRadius: 9,
        backgroundColor: colors.accent,
        borderWidth: 1.5,
        borderColor: colors.bg,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 4,
      }}
    >
      <T v="caption" color="#FFF" style={{ fontWeight: '800', fontSize: 11, lineHeight: 14 }}>
        {n > 9 ? '9+' : n}
      </T>
    </View>
  );
}

/** Přátelé a Zprávy s počty – v záhlaví hlavních obrazovek, ať jsou vždy po ruce. */
export function SocialButtons() {
  const { t, session } = useSocialGate();
  const { unread, requests } = useInbox();
  if (!session) return null;
  return (
    <Row gap={6}>
      <View>
        <IconButton name="people-outline" label={t('soc.friends')} onPress={() => router.push('/friends')} />
        <CountBadge n={requests} />
      </View>
      <View>
        <IconButton name="chatbubbles-outline" label={t('soc.messages')} onPress={() => router.push('/messages')} />
        <CountBadge n={unread} />
      </View>
    </Row>
  );
}

// host (bez účtu) zprávy ani přátele nemá
function useSocialGate() {
  const { t } = useSettings();
  const { session } = useAuth();
  return { t, session: session && !session.isAnonymous ? session : null };
}
