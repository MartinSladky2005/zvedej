import React from 'react';
import { ProfileView } from '../../components/profile/ProfileView';
import { SocialButtons } from '../../components/SocialButtons';
import { Header, Loading, Screen } from '../../components/ui';
import { useAuth } from '../../providers/AuthProvider';
import { SportTheme, useSettings } from '../../providers/SettingsProvider';

export default function ProfileTab() {
  const { t } = useSettings();
  const { profile, refreshProfile } = useAuth();
  return (
    <SportTheme>
      <Screen>
        <Header left={<SocialButtons />} title={t('tab.profile')} />
        {profile ? <ProfileView profile={profile} own onRefresh={refreshProfile} /> : <Loading />}
      </Screen>
    </SportTheme>
  );
}
