import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { BottomTabBar, CategoryChip, DestinationCard, SearchBar } from '@/components/travel-ui';
import { useTravel } from '@/context/travel-context';
import { destinations } from '@/data/travelData';

const categories = ['All', 'Beaches', 'Adventure', 'Culture', 'Nature'] as const;

export default function SearchScreen() {
  const params = useLocalSearchParams<{ query?: string; category?: string }>();
  const initialQuery = String(params.query ?? '');
  const [query, setQuery] = useState(initialQuery);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<string>(String(params.category ?? 'All'));
  const { isDestinationSaved, toggleSavedDestination } = useTravel();

  const filteredDestinations = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return destinations.filter((destination) => {
      const matchesQuery =
        normalizedQuery.length === 0 ||
        destination.name.toLowerCase().includes(normalizedQuery) ||
        destination.location.toLowerCase().includes(normalizedQuery) ||
        destination.category.toLowerCase().includes(normalizedQuery);
      const matchesCategory = activeCategory === 'All' || destination.category === activeCategory;
      return matchesQuery && matchesCategory;
    });
  }, [activeCategory, query]);

  const handleSearch = () => {
    router.replace({ pathname: '/search' as any, params: { query, category: activeCategory } });
  };

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.headerRow}>
          <Pressable onPress={() => router.back()} style={styles.backButton}>
            <Text style={styles.backText}>←</Text>
          </Pressable>
          <Text style={styles.title}>Search Results</Text>
        </View>

        <SearchBar value={query} onChangeText={setQuery} onSearch={handleSearch} placeholder="Search destinations..." />
        {saveError ? <Text accessibilityRole="alert" style={styles.errorText}>{saveError}</Text> : null}

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {categories.map((category) => (
            <CategoryChip
              key={category}
              label={category}
              selected={activeCategory === category}
              onPress={() => {
                setActiveCategory(category);
                router.replace({ pathname: '/search' as any, params: { query, category } });
              }}
            />
          ))}
        </ScrollView>

        {filteredDestinations.length === 0 ? (
          <Text style={styles.emptyText}>No destinations match your search.</Text>
        ) : (
          filteredDestinations.map((destination) => (
            <DestinationCard
              key={destination.id}
              destination={destination}
              saved={isDestinationSaved(destination.name, destination.location)}
              onToggleSave={() => {
                void toggleSavedDestination(destination.id).catch((error: unknown) =>
                  setSaveError(error instanceof Error ? error.message : 'Destination could not be saved.'),
                );
              }}
              onPress={() => router.push({ pathname: '/destination' as any, params: { id: destination.id } })}
            />
          ))
        )}
      </ScrollView>

      <BottomTabBar active="explore" />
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
    paddingBottom: 100,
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
  chipRow: { paddingVertical: 12, marginBottom: 12 },
  emptyText: { color: '#667085', fontSize: 16, marginTop: 20 },
  errorText: { color: '#B42318', marginTop: 12 },
});
