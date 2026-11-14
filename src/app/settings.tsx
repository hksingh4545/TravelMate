import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { PrimaryButton } from '@/components/travel-ui';
import { useTravel } from '@/context/travel-context';
import {
  getAdsPrivacyOptionsRequired,
  showAdsPrivacyOptions,
} from '@/lib/ads/ads-service';

export default function SettingsScreen() {
  const { userPreferences, setUserPreferences } = useTravel();
  const [currencyModalVisible, setCurrencyModalVisible] = useState(false);
  const [languageModalVisible, setLanguageModalVisible] = useState(false);
  const [aboutVisible, setAboutVisible] = useState(false);
  const [privacyOptionsRequired, setPrivacyOptionsRequired] = useState(false);

  useEffect(() => {
    let active = true;

    void getAdsPrivacyOptionsRequired()
      .then((required) => {
        if (active) setPrivacyOptionsRequired(required);
      })
      .catch((error: unknown) => {
        if (active) console.error('Could not read the ad privacy options status.', error);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.headerRow}>
          <Pressable onPress={() => router.back()} style={styles.backButton}>
            <Text style={styles.backText}>←</Text>
          </Pressable>
          <Text style={styles.title}>Settings</Text>
        </View>

        <Pressable style={styles.menuItem} onPress={() => router.push('/edit-profile' as any)}>
          <Text style={styles.menuText}>Edit Profile</Text>
        </Pressable>

        <View style={styles.menuItem}>
          <Text style={styles.menuText}>Notification Preferences</Text>
          <Pressable
            onPress={() => setUserPreferences({ notificationsEnabled: !userPreferences.notificationsEnabled })}
            style={[styles.toggle, userPreferences.notificationsEnabled && styles.toggleActive]}
          >
            <View style={[styles.toggleThumb, userPreferences.notificationsEnabled && styles.toggleThumbActive]} />
          </Pressable>
        </View>

        <Pressable style={styles.menuItem} onPress={() => setCurrencyModalVisible(true)}>
          <Text style={styles.menuText}>Currency</Text>
          <Text style={styles.meta}>{userPreferences.currency}</Text>
        </Pressable>

        <Pressable style={styles.menuItem} onPress={() => setLanguageModalVisible(true)}>
          <Text style={styles.menuText}>Language</Text>
          <Text style={styles.meta}>{userPreferences.language}</Text>
        </Pressable>

        <Pressable style={styles.menuItem} onPress={() => setAboutVisible(true)}>
          <Text style={styles.menuText}>About App</Text>
        </Pressable>

        {privacyOptionsRequired ? (
          <Pressable
            style={styles.menuItem}
            onPress={() => {
              void showAdsPrivacyOptions().catch((error: unknown) => {
                console.error('Could not open ad privacy options.', error);
                Alert.alert(
                  'Privacy options unavailable',
                  'Please try again later.',
                );
              });
            }}
          >
            <Text style={styles.menuText}>Ad privacy choices</Text>
          </Pressable>
        ) : null}
      </ScrollView>

      {currencyModalVisible ? (
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Choose currency</Text>
            {['INR', 'USD', 'EUR'].map((currency) => (
              <Pressable
                key={currency}
                onPress={() => {
                  setUserPreferences({ currency });
                  setCurrencyModalVisible(false);
                }}
                style={styles.optionItem}
              >
                <Text style={styles.optionText}>{currency}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      {languageModalVisible ? (
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Choose language</Text>
            {['English', 'Hindi'].map((language) => (
              <Pressable
                key={language}
                onPress={() => {
                  setUserPreferences({ language });
                  setLanguageModalVisible(false);
                }}
                style={styles.optionItem}
              >
                <Text style={styles.optionText}>{language}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      {aboutVisible ? (
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Travel Mate</Text>
            <Text style={styles.modalCopy}>Premium travel planning app prototype built with local dummy data and navigation flow controls.</Text>
            <PrimaryButton title="Close" onPress={() => setAboutVisible(false)} />
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#EAF2FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  backText: { fontSize: 24, color: '#155EEF', fontWeight: '700' },
  title: { fontSize: 24, fontWeight: '700', color: '#101828' },
  menuItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 12,
  },
  menuText: { fontSize: 16, color: '#101828', fontWeight: '600' },
  meta: { color: '#667085' },
  toggle: {
    width: 52,
    height: 30,
    borderRadius: 18,
    backgroundColor: '#D1D5DB',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  toggleActive: { backgroundColor: '#155EEF' },
  toggleThumb: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#fff',
    marginLeft: 0,
  },
  toggleThumbActive: { marginLeft: 22 },
  modalBackdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(15, 23, 42, 0.4)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalCard: {
    width: '85%',
    backgroundColor: '#fff',
    borderRadius: 18,
    padding: 20,
  },
  modalTitle: { fontSize: 20, fontWeight: '700', color: '#101828', marginBottom: 16 },
  modalCopy: { color: '#475467', lineHeight: 22, marginBottom: 16 },
  optionItem: { paddingVertical: 12 },
  optionText: { fontSize: 16, color: '#101828' },
});
