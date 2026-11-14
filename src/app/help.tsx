import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { PrimaryButton } from '@/components/travel-ui';

const faqItems = [
  { question: 'How do I update a trip?', answer: 'Open Trips, select a trip, and choose Edit to update the destination, dates, or travelers.' },
  { question: 'Can I remove a trip?', answer: 'Yes. Visit Trip Details and confirm the delete action to remove the trip and its linked itinerary, places, and expenses.' },
  { question: 'How do I track my budget?', answer: 'Use the Budget tab to review your spending, category totals, and remaining balance for the selected trip.' },
];

export default function HelpScreen() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.headerRow}>
          <Pressable onPress={() => router.back()} style={styles.backButton}>
            <Text style={styles.backText}>←</Text>
          </Pressable>
          <Text style={styles.title}>Help & Support</Text>
        </View>

        {faqItems.map((item, index) => (
          <View key={item.question} style={styles.faqCard}>
            <Pressable style={styles.faqHeader} onPress={() => setOpenIndex(openIndex === index ? null : index)}>
              <Text style={styles.faqQuestion}>{item.question}</Text>
              <Text style={styles.chevron}>{openIndex === index ? '−' : '+'}</Text>
            </Pressable>
            {openIndex === index ? <Text style={styles.faqAnswer}>{item.answer}</Text> : null}
          </View>
        ))}

        <Text style={styles.contactLabel}>Contact support</Text>
        <PrimaryButton
          title="Contact Support"
          onPress={() => Alert.alert('Support', 'Support ticket created successfully.')}
          style={styles.button}
        />
        <PrimaryButton
          title="Email Support"
          onPress={() => Alert.alert('Email Support', 'Support email: support@travelmate.app')}
          style={styles.button}
        />
      </ScrollView>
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
  faqCard: { backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#E5E7EB', padding: 14, marginTop: 12 },
  faqHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  faqQuestion: { fontWeight: '700', color: '#101828', flex: 1 },
  chevron: { fontSize: 20, color: '#155EEF' },
  faqAnswer: { marginTop: 10, color: '#475467', lineHeight: 20 },
  contactLabel: { marginTop: 20, fontSize: 18, fontWeight: '700', color: '#101828' },
  button: { marginTop: 12 },
});
