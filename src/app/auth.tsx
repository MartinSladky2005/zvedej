import { Captcha, captchaRequired } from '../components/Captcha';
import { Ionicons } from '@expo/vector-icons';
import { Jost_800ExtraBold } from '@expo-google-fonts/jost/800ExtraBold';
import { useFonts } from 'expo-font';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Animated, Easing, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { BarbellHalf, SPLASH_BAR } from '../components/Logo';
import { Banner, Button, Field, Row, Segmented, T } from '../components/ui';
import { api } from '../lib/api';
import { LANG_LABELS, type Lang } from '../lib/i18n';
import { FONTS, radius, rounded } from '../lib/theme';
import { useBottomInset, useTopInset } from '../lib/insets';
import { useIsDesktop } from '../lib/layout';
import { ageOn, consentAge, MIN_AGE, parseBirthDate } from '../lib/age';
import { LEGAL_UPDATED } from '../data/legal';
import type { Country } from '../lib/types';
import { ParentNote } from '../components/ParentNote';
import { useSettings } from '../providers/SettingsProvider';

export default function AuthScreen() {
  const { t, colors, settings, update } = useSettings();
  const desktop = useIsDesktop();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  // mobil: nejdřív vzdušná úvodní obrazovka (činka, nápis, tlačítka dole), formulář až po klepnutí
  const [showForm, setShowForm] = useState(false);
  const formOpen = desktop || showForm;
  const topInset = useTopInset();
  const bottomInset = useBottomInset();
  const isDark = settings.theme === 'dark';
  const [fontLoaded, fontError] = useFonts({ Jost_800ExtraBold });
  const fontReady = fontLoaded || !!fontError;
  const [appear] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!fontReady) return;
    Animated.timing(appear, { toValue: 1, duration: 650, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [fontReady, appear]);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [bDay, setBDay] = useState('');
  const [bMonth, setBMonth] = useState('');
  const [bYear, setBYear] = useState('');
  const [consent, setConsent] = useState(false);
  const [guestBusy, setGuestBusy] = useState(false);
  const [country, setCountry] = useState<Country>(settings.lang === 'sk' ? 'SK' : 'CZ');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const notify = (m: string) => setMsg(m);
  // CAPTCHA (Cloudflare Turnstile): token platí na jeden pokus, po každém se widget obnoví
  const useCaptcha = captchaRequired && api.mode === 'supabase';
  const [captcha, setCaptcha] = useState<string | null>(null);
  const [captchaKey, setCaptchaKey] = useState(0);
  const renewCaptcha = () => {
    setCaptcha(null);
    setCaptchaKey((k) => k + 1);
  };
  const needCaptcha = () => {
    if (useCaptcha && !captcha) {
      notify(t('auth.captcha'));
      return true;
    }
    return false;
  };

  const submit = async () => {
    if (!email.includes('@') || password.length < 6) return notify(t('auth.invalid'));
    if (needCaptcha()) return;
    setBusy(true);
    setMsg(null);
    try {
      if (mode === 'login') await api.signIn(email, password, captcha);
      else {
        const birthDate = parseBirthDate(bDay, bMonth, bYear);
        if (!firstName.trim() || !lastName.trim()) return notify(t('auth.nameRequired'));
        if (!birthDate) return notify(t('auth.birthInvalid'));
        const age = ageOn(birthDate, new Date());
        if (age < MIN_AGE) return notify(t('auth.underAge'));
        if (!consent) return notify(t('auth.consentRequired'));
        const r = await api.signUp({
          email,
          password,
          firstName,
          lastName,
          birthDate,
          termsAcceptedAt: new Date().toISOString(),
          country,
          termsVersion: LEGAL_UPDATED,
          captchaToken: captcha,
        });
        if (r.needsConfirmation)
          notify(age < consentAge(country) ? `${t('auth.checkEmail')}\n\n${t('parent.afterSignup')}` : t('auth.checkEmail'));
      }
    } catch (e: any) {
      const m = String(e?.message ?? '');
      notify(m.includes('UNDER_AGE') ? t('auth.underAge') : m || t('common.error'));
    } finally {
      setBusy(false);
      if (useCaptcha) renewCaptcha();
    }
  };

  const startGuest = async () => {
    if (needCaptcha()) return;
    setGuestBusy(true);
    try {
      await api.signInGuest(captcha);
    } catch (e: any) {
      notify(e?.message ?? t('common.error'));
    } finally {
      setGuestBusy(false);
      if (useCaptcha) renewCaptcha();
    }
  };

  const openForm = (m: 'login' | 'register') => {
    setMsg(null);
    setMode(m);
    setShowForm(true);
  };

  const numField = (
    value: string,
    set: (v: string) => void,
    label: string,
    placeholder: string,
    max: number,
    flex: number,
    autoComplete: 'birthdate-day' | 'birthdate-month' | 'birthdate-year',
  ) => (
    <Field
      label={label}
      value={value}
      onChangeText={(v) => set(v.replace(/\D/g, '').slice(0, max))}
      placeholder={placeholder}
      keyboardType="number-pad"
      autoComplete={autoComplete}
      maxLength={max}
      style={{ flex }}
      inputStyle={{ textAlign: 'center' }}
    />
  );

  const titleColor = isDark ? colors.text : ICON_BLUE;
  const rise = appear.interpolate({ inputRange: [0, 1], outputRange: [18, 0] });

  // činka ležící na zemi se stínem – stejná jako na načítací obrazovce
  const barbell = (half: number, mid: number) => (
    <View style={{ alignItems: 'center' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', transform: [{ translateY: half * 0.078 }] }}>
        <BarbellHalf height={half} />
        <View style={{ width: mid, height: (half * 8) / 120, backgroundColor: SPLASH_BAR, marginHorizontal: -1 }} />
        <BarbellHalf height={half} flip />
      </View>
      <View style={[styles.shadow, { width: (half * 2 + mid) * 0.86 }]} />
    </View>
  );

  const wordmark = (size: number) => (
    <Text
      style={{
        fontFamily: fontReady ? 'Jost_800ExtraBold' : FONTS.black,
        fontSize: size,
        lineHeight: Math.round(size * 1.12),
        letterSpacing: -size * 0.02,
        color: titleColor,
        includeFontPadding: false,
      }}
      accessibilityRole="header"
    >
      Zvedej
    </Text>
  );

  const langRow = (
    <Row style={{ justifyContent: 'center' }} gap={4}>
      {(Object.keys(LANG_LABELS) as Lang[]).map((l) => (
        <Button
          key={l}
          kind={settings.lang === l ? 'secondary' : 'ghost'}
          small
          title={LANG_LABELS[l]}
          onPress={() => update({ lang: l })}
        />
      ))}
    </Row>
  );

  // ---------- mobil: úvodní obrazovka ----------
  if (!formOpen) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <Animated.View
          style={[styles.heroArea, { paddingTop: topInset + 24, opacity: appear, transform: [{ translateY: rise }] }]}
        >
          {barbell(76, 116)}
          <View style={{ alignItems: 'center', marginTop: 32, gap: 8 }}>
            {wordmark(54)}
            <T muted style={{ textAlign: 'center', paddingHorizontal: 40, lineHeight: 22 }}>
              {t('auth.subtitle')}
            </T>
          </View>
        </Animated.View>

        <View style={{ paddingHorizontal: 20, paddingBottom: bottomInset + 14, gap: 10 }}>
          {useCaptcha && <Captcha key={captchaKey} onToken={setCaptcha} />}
          {msg && <Banner text={msg} />}
          <Button
            title={t('guest.start')}
            loading={guestBusy}
            onPress={startGuest}
            style={{ minHeight: 54, ...rounded(radius.pill), backgroundColor: colors.accent }}
          />
          <Button
            icon="mail-outline"
            title={t('auth.withEmail')}
            onPress={() => openForm('login')}
            style={{ minHeight: 54, ...rounded(radius.pill) }}
          />
          <Button kind="ghost" small title={t('auth.toRegister')} onPress={() => openForm('register')} />
          <T v="caption" muted style={{ textAlign: 'center', paddingHorizontal: 12, fontSize: 12, lineHeight: 16 }}>
            {t('guest.startHint')}
          </T>
          {/* drobná patička: podmínky, soukromí a jazyk v jednom řádku */}
          <Row style={{ justifyContent: 'center', flexWrap: 'wrap', marginTop: 4, rowGap: 0 }} gap={12}>
            <T v="caption" muted style={styles.footLink} onPress={() => router.push('/legal/terms')}>
              {t('legal.terms')}
            </T>
            <T v="caption" muted style={styles.footLink} onPress={() => router.push('/legal/privacy')}>
              {t('legal.privacy')}
            </T>
            <Row gap={12}>
              {(Object.keys(LANG_LABELS) as Lang[]).map((l) => (
                <T
                  key={l}
                  v="caption"
                  color={settings.lang === l ? colors.primaryText : undefined}
                  muted={settings.lang !== l}
                  style={[styles.footLink, settings.lang === l && { fontWeight: '800' }]}
                  onPress={() => update({ lang: l })}
                >
                  {l.toUpperCase()}
                </T>
              ))}
            </Row>
          </Row>
          {api.mode === 'demo' && (
            <Button kind="secondary" icon="flash-outline" title={t('auth.demo')} onPress={() => api.signInDemo?.()} />
          )}
        </View>
      </View>
    );
  }

  // ---------- formulář (mobil po klepnutí, počítač vždy) ----------
  return (
    // na počítači: vlevo světlá úvodní plocha s činkou a nápisem, vpravo formulář
    <View style={{ flex: 1, backgroundColor: colors.bg, flexDirection: desktop ? 'row' : 'column' }}>
      {desktop ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface, gap: 28 }}>
          {barbell(110, 170)}
          <View style={{ alignItems: 'center', gap: 8 }}>
            {wordmark(72)}
            <T muted style={{ textAlign: 'center', paddingHorizontal: 40 }}>
              {t('auth.subtitle')}
            </T>
          </View>
        </View>
      ) : (
        <View style={[styles.formHeader, { paddingTop: topInset + 8 }]}>
          <Pressable
            onPress={() => {
              setMsg(null);
              setShowForm(false);
              setMode('login');
            }}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={t('common.back')}
            style={styles.back}
          >
            <Ionicons name="chevron-back" size={26} color={colors.text} />
          </Pressable>
          <View style={{ alignItems: 'center', gap: 4 }}>
            {barbell(40, 60)}
            {wordmark(30)}
          </View>
        </View>
      )}

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={desktop ? { width: 520, justifyContent: 'center' } : { flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={[{ padding: 20, gap: 12 }, desktop && { padding: 48, flexGrow: 1, justifyContent: 'center' }]}
          keyboardShouldPersistTaps="handled"
        >
          {useCaptcha && <Captcha key={captchaKey} onToken={setCaptcha} />}
          {desktop && mode === 'login' && (
            <View style={{ gap: 8, marginBottom: 6 }}>
              <Button
                title={t('guest.start')}
                loading={guestBusy}
                onPress={startGuest}
                style={{ minHeight: 54, ...rounded(radius.md), backgroundColor: colors.accent }}
              />
              <T v="caption" muted style={{ textAlign: 'center' }}>
                {t('guest.startHint')}
              </T>
              <Row gap={10} style={{ marginTop: 10 }}>
                <View style={{ flex: 1, height: 1, backgroundColor: colors.border }} />
                <T v="caption" muted>
                  {t('guest.orLogin')}
                </T>
                <View style={{ flex: 1, height: 1, backgroundColor: colors.border }} />
              </Row>
            </View>
          )}
          <T v="h2">{mode === 'login' ? t('auth.login') : t('auth.register')}</T>
          {mode === 'register' && (
            <Row gap={10}>
              <Field
                label={t('auth.firstName')}
                value={firstName}
                onChangeText={setFirstName}
                style={{ flex: 1 }}
                autoComplete="given-name"
              />
              <Field
                label={t('auth.lastName')}
                value={lastName}
                onChangeText={setLastName}
                style={{ flex: 1 }}
                autoComplete="family-name"
              />
            </Row>
          )}
          {mode === 'register' && (
            <View style={{ gap: 6 }}>
              <T v="label" muted>
                {t('auth.birthDate')}
              </T>
              <Row gap={10}>
                {numField(bDay, setBDay, '', t('auth.dd'), 2, 1, 'birthdate-day')}
                {numField(bMonth, setBMonth, '', t('auth.mm'), 2, 1, 'birthdate-month')}
                {numField(bYear, setBYear, '', t('auth.yyyy'), 4, 1.6, 'birthdate-year')}
              </Row>
              <ParentNote day={bDay} month={bMonth} year={bYear} country={country} />
            </View>
          )}
          {mode === 'register' && (
            <View style={{ gap: 6 }}>
              <T v="label" muted>
                {t('auth.country')}
              </T>
              <Segmented<Country>
                value={country}
                onChange={setCountry}
                options={[
                  { key: 'CZ', label: t('auth.countryCZ') },
                  { key: 'SK', label: t('auth.countrySK') },
                  { key: 'OTHER', label: t('auth.countryOther') },
                ]}
              />
            </View>
          )}
          <Field
            label={t('auth.email')}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
          />
          <Field
            label={t('auth.password')}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            onSubmitEditing={submit}
          />
          {mode === 'register' && (
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: consent }}
              onPress={() => setConsent(!consent)}
              style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start', paddingVertical: 4 }}
            >
              <Ionicons
                name={consent ? 'checkbox' : 'square-outline'}
                size={24}
                color={consent ? colors.primaryText : colors.textMuted}
              />
              <T v="small" style={{ flex: 1, lineHeight: 20 }}>
                {t('auth.consentPre')}
                <T v="small" color={colors.primaryText} style={{ fontWeight: '700' }} onPress={() => router.push('/legal/terms')}>
                  {t('auth.consentTerms')}
                </T>
                {t('auth.consentMid')}
                <T
                  v="small"
                  color={colors.primaryText}
                  style={{ fontWeight: '700' }}
                  onPress={() => router.push('/legal/privacy')}
                >
                  {t('auth.consentPrivacy')}
                </T>
                {t('auth.consentAge')}
              </T>
            </Pressable>
          )}
          {msg && <Banner text={msg} />}
          <Button title={mode === 'login' ? t('auth.login') : t('auth.register')} onPress={submit} loading={busy} />
          <Button
            kind="ghost"
            title={mode === 'login' ? t('auth.toRegister') : t('auth.toLogin')}
            onPress={() => setMode(mode === 'login' ? 'register' : 'login')}
          />
          {mode === 'login' && api.mode === 'supabase' && (
            <Button
              kind="ghost"
              small
              title={t('auth.forgot')}
              onPress={async () => {
                if (!email.includes('@')) return notify(t('auth.invalid'));
                if (needCaptcha()) return;
                try {
                  await api.resetPassword(email, captcha);
                  notify(t('auth.resetSent'));
                } catch (e: any) {
                  notify(e?.message ?? t('common.error'));
                } finally {
                  if (useCaptcha) renewCaptcha();
                }
              }}
            />
          )}
          <Row style={{ justifyContent: 'center' }} gap={4}>
            <Button kind="ghost" small title={t('legal.terms')} onPress={() => router.push('/legal/terms')} />
            <Button kind="ghost" small title={t('legal.privacy')} onPress={() => router.push('/legal/privacy')} />
          </Row>
          {api.mode === 'demo' && (
            <>
              <Banner text={t('common.demo')} />
              <Button kind="secondary" icon="flash-outline" title={t('auth.demo')} onPress={() => api.signInDemo?.()} />
            </>
          )}
          <View style={{ marginTop: 8 }}>{langRow}</View>
          <T v="caption" muted style={{ textAlign: 'center', marginTop: 12 }}>
            {t('app.by')}
          </T>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

/** barva nápisu na ikoně aplikace a na načítací obrazovce */
const ICON_BLUE = '#0A3666';

const styles = StyleSheet.create({
  heroArea: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 12 },
  shadow: { height: 8, borderRadius: 999, backgroundColor: 'rgba(11,27,51,0.08)', marginTop: -2 },
  formHeader: { alignItems: 'center', paddingBottom: 8 },
  footLink: { paddingVertical: 6, fontWeight: '600', fontSize: 12, flexShrink: 0 },
  back: { position: 'absolute', left: 12, bottom: 24, padding: 4 },
});
