import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { ConfirmationModal } from '@/components/travel-ui';
import {
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  PrimaryButton,
  Screen,
  ScreenHeader,
  SectionHeading,
  SecondaryButton,
  StatusBadge,
  TextInput,
} from '@/components/ui/design-system';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { useTravel } from '@/context/travel-context';
import { useTheme } from '@/hooks/use-theme';
import { SavedBookmarkIcon } from '@/components/saved-bookmark-icon';

type Theme = ReturnType<typeof useTheme>;
type PlaceActionKind = 'saved' | 'favorite' | 'visited';

type PendingPlaceAction = {
  placeId: string;
  kind: PlaceActionKind;
} | null;

function createStyles(theme: Theme) {
  return StyleSheet.create({
    screen: {
      flex: 1,
    },
    content: {
      alignSelf: 'center',
      gap: Spacing.three,
      maxWidth: 760,
      padding: Spacing.medium,
      paddingBottom: Spacing.five,
      width: '100%',
    },
    header: {
      alignSelf: 'center',
      maxWidth: 760,
      paddingHorizontal: Spacing.medium,
      paddingTop: Spacing.medium,
      width: '100%',
    },
    card: {
      gap: Spacing.three,
      padding: Spacing.four,
    },
    placeTitle: {
      ...Typography.title,
      color: theme.text,
    },
    placeLocation: {
      ...Typography.bodySmall,
      color: theme.textSecondary,
    },
    placeDescription: {
      ...Typography.bodySmall,
      color: theme.textSecondary,
    },
    placeHeader: {
      flexDirection: 'row',
      gap: Spacing.two,
      justifyContent: 'space-between',
    },
    actions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: Spacing.two,
    },
    action: {
      alignItems: 'center',
      borderColor: theme.border,
      borderRadius: Radii.control,
      borderWidth: 1,
      flexDirection: 'row',
      gap: Spacing.one,
      justifyContent: 'center',
      minHeight: 44,
      paddingHorizontal: Spacing.three,
    },
    actionText: {
      ...Typography.label,
      color: theme.primary,
    },
    form: {
      gap: Spacing.three,
      padding: Spacing.four,
    },
    error: {
      ...Typography.bodySmall,
      color: theme.danger,
    },
  });
}

export default function PlacesScreen() {
  const params = useLocalSearchParams<{ tripId?: string }>();
  const {
    trips,
    places,
    placesState,
    refreshPlaces,
    addPlace,
    deletePlace,
    toggleFavoritePlace,
    toggleVisitedPlace,
    toggleSavedPlace,
  } = useTravel();
  const trip = trips.find((item) => item.id === params.tripId);
  const visiblePlaces = params.tripId
    ? places.filter((item) => item.tripId === params.tripId)
    : places.filter((item) => item.tripId === null && item.isSaved);
  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [pendingPlaceAction, setPendingPlaceAction] =
    useState<PendingPlaceAction>(null);
  const [placeToDelete, setPlaceToDelete] = useState<string | null>(null);
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const handleAddPlace = async () => {
    setActionError(null);
    if (!name.trim() || !location.trim()) {
      setActionError('Enter both a place name and location.');
      return;
    }
    if (params.tripId && !trip) {
      setActionError('The selected trip could not be found.');
      return;
    }
    setSaving(true);
    try {
      await addPlace({
        tripId: params.tripId ?? null,
        name: name.trim(),
        location: location.trim(),
        category: 'OTHER',
        isSaved: !params.tripId,
      });
      setName('');
      setLocation('');
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Place could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  const confirmDeletePlace = async () => {
    if (!placeToDelete) return;
    setActionError(null);
    try {
      await deletePlace(placeToDelete);
      setPlaceToDelete(null);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Place could not be deleted.');
      setPlaceToDelete(null);
    }
  };

  const handlePlaceAction = async (
    placeId: string,
    kind: PlaceActionKind,
    action: () => Promise<void>,
  ) => {
    if (pendingPlaceAction) return;
    setActionError(null);
    setPendingPlaceAction({ placeId, kind });
    try {
      await action();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Place could not be updated.');
    } finally {
      setPendingPlaceAction(null);
    }
  };

  return (
    <Screen
      edges={['top', 'left', 'right']}
      style={styles.screen}
    >
      <View style={{ flex: 1 }}>
        <View style={{ flex: 1 }}>
          <View style={styles.header}>
            <ScreenHeader
              onBack={() => router.back()}
              title="Places to Visit"
              subtitle={trip?.title ?? 'Keep the moments you want to make in one place.'}
            />
          </View>
          <View style={{ flex: 1 }}>
            <ScreenContent
              actionError={actionError}
              handleAddPlace={() => void handleAddPlace()}
              handlePlaceAction={handlePlaceAction}
              location={location}
              name={name}
              pendingPlaceAction={pendingPlaceAction}
              placesLoading={placesState.loading}
              placesError={placesState.error}
              refreshPlaces={() => void refreshPlaces().catch(() => undefined)}
              saving={saving}
              setLocation={setLocation}
              setName={setName}
              setPlaceToDelete={setPlaceToDelete}
              styles={styles}
              theme={theme}
              tripId={params.tripId}
              visiblePlaces={visiblePlaces}
              toggleFavoritePlace={toggleFavoritePlace}
              toggleSavedPlace={toggleSavedPlace}
              toggleVisitedPlace={toggleVisitedPlace}
            />
          </View>
        </View>
      </View>
      <ConfirmationModal
        visible={placeToDelete !== null}
        title="Delete place?"
        message="This place will be removed from your saved trip information."
        primaryText="Delete"
        secondaryText="Cancel"
        onPrimary={() => void confirmDeletePlace()}
        onSecondary={() => setPlaceToDelete(null)}
      />
    </Screen>
  );
}

function ScreenContent({
  actionError,
  handleAddPlace,
  handlePlaceAction,
  location,
  name,
  pendingPlaceAction,
  placesLoading,
  placesError,
  refreshPlaces,
  saving,
  setLocation,
  setName,
  setPlaceToDelete,
  styles,
  theme,
  tripId,
  visiblePlaces,
  toggleFavoritePlace,
  toggleSavedPlace,
  toggleVisitedPlace,
}: {
  actionError: string | null;
  handleAddPlace: () => void;
  handlePlaceAction: (
    placeId: string,
    kind: PlaceActionKind,
    action: () => Promise<void>,
  ) => Promise<void>;
  location: string;
  name: string;
  pendingPlaceAction: PendingPlaceAction;
  placesLoading: boolean;
  placesError: string | null;
  refreshPlaces: () => void;
  saving: boolean;
  setLocation: (value: string) => void;
  setName: (value: string) => void;
  setPlaceToDelete: (placeId: string) => void;
  styles: ReturnType<typeof createStyles>;
  theme: Theme;
  tripId?: string;
  visiblePlaces: ReturnType<typeof useTravel>['places'];
  toggleFavoritePlace: ReturnType<typeof useTravel>['toggleFavoritePlace'];
  toggleSavedPlace: ReturnType<typeof useTravel>['toggleSavedPlace'];
  toggleVisitedPlace: ReturnType<typeof useTravel>['toggleVisitedPlace'];
}) {
  return (
    <Screen
      edges={[]}
      safeArea={false}
      scroll
      style={{ flex: 1 }}
      contentContainerStyle={styles.content}
      scrollViewProps={{ showsVerticalScrollIndicator: false }}
    >
      {placesLoading ? <LoadingState label="Loading places…" /> : null}
      {placesError ? <ErrorState message={placesError} onRetry={refreshPlaces} /> : null}
      {actionError ? (
        <Text accessibilityRole="alert" style={styles.error}>{actionError}</Text>
      ) : null}
      {!placesLoading && !placesError && visiblePlaces.length === 0 ? (
        <EmptyState
          title={tripId ? 'No places planned yet' : 'No saved places yet'}
          message={tripId
            ? 'Add places you would like to explore on this trip.'
            : 'Save places from Explore or add a favorite destination below.'}
        />
      ) : null}
      {!placesLoading && !placesError
        ? visiblePlaces.map((place) => (
            <Card key={place.id} style={styles.card}>
              <View style={styles.placeHeader}>
                <View style={{ flex: 1, gap: Spacing.one }}>
                  <Text style={styles.placeTitle}>{place.name}</Text>
                  <Text style={styles.placeLocation}>{place.location}</Text>
                </View>
                <StatusBadge
                  label={place.isVisited ? 'Visited' : 'To visit'}
                  tone={place.isVisited ? 'success' : 'neutral'}
                />
              </View>
              {place.description ? <Text style={styles.placeDescription}>{place.description}</Text> : null}
              <View style={styles.actions}>
                <Pressable
                  accessibilityLabel={tripId
                    ? pendingPlaceAction?.placeId === place.id && pendingPlaceAction.kind === 'favorite'
                      ? 'Updating favorite'
                      : place.isFavorite ? 'Remove from trip favorites' : 'Add to trip favorites'
                    : pendingPlaceAction?.placeId === place.id && pendingPlaceAction.kind === 'saved'
                      ? 'Updating saved place'
                      : place.isSaved ? 'Remove from saved places' : 'Save place'}
                  accessibilityRole="button"
                  accessibilityState={{
                    selected: tripId ? place.isFavorite : place.isSaved,
                    busy: pendingPlaceAction?.placeId === place.id &&
                      pendingPlaceAction.kind === (tripId ? 'favorite' : 'saved'),
                    disabled: Boolean(pendingPlaceAction),
                  }}
                  disabled={Boolean(pendingPlaceAction)}
                  onPress={() => void handlePlaceAction(place.id, tripId ? 'favorite' : 'saved', () => (
                    tripId ? toggleFavoritePlace(place.id) : toggleSavedPlace(place.id)
                  ))}
                  style={({ pressed }) => [styles.action, pressed && { opacity: 0.75 }]}
                >
                  {pendingPlaceAction?.placeId === place.id &&
                  pendingPlaceAction.kind === (tripId ? 'favorite' : 'saved') ? (
                    <ActivityIndicator
                      accessibilityLabel="Updating place"
                      color={theme.primary}
                      size="small"
                    />
                  ) : (
                    tripId ? (
                      <SymbolView
                        name={
                      place.isFavorite
                        ? { ios: 'star.fill', android: 'star', web: 'star' }
                        : { ios: 'star', android: 'star_outline', web: 'star_outline' }
                        }
                        size={16}
                        tintColor={theme.primary}
                      />
                    ) : (
                      <SavedBookmarkIcon
                        saved={place.isSaved}
                        color={theme.primary}
                        size={17}
                      />
                    )
                  )}
                  <Text style={styles.actionText}>
                    {pendingPlaceAction?.placeId === place.id &&
                    pendingPlaceAction.kind === (tripId ? 'favorite' : 'saved')
                      ? 'Updating...'
                      : tripId ? 'Favorite' : place.isSaved ? 'Saved' : 'Save'}
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityLabel={
                    pendingPlaceAction?.placeId === place.id && pendingPlaceAction.kind === 'visited'
                      ? 'Updating visit status'
                      : place.isVisited ? 'Mark as not visited' : 'Mark as visited'
                  }
                  accessibilityRole="button"
                  accessibilityState={{
                    busy: pendingPlaceAction?.placeId === place.id &&
                      pendingPlaceAction.kind === 'visited',
                    disabled: Boolean(pendingPlaceAction),
                  }}
                  disabled={Boolean(pendingPlaceAction)}
                  onPress={() => void handlePlaceAction(place.id, 'visited', () => toggleVisitedPlace(place.id))}
                  style={({ pressed }) => [styles.action, pressed && { opacity: 0.75 }]}
                >
                  {pendingPlaceAction?.placeId === place.id &&
                  pendingPlaceAction.kind === 'visited' ? (
                    <ActivityIndicator
                      accessibilityLabel="Updating visit status"
                      color={theme.primary}
                      size="small"
                    />
                  ) : (
                    <SymbolView
                      name={place.isVisited
                        ? { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }
                        : { ios: 'checkmark.circle', android: 'radio_button_unchecked', web: 'radio_button_unchecked' }}
                      size={16}
                      tintColor={theme.primary}
                    />
                  )}
                  <Text style={styles.actionText}>
                    {pendingPlaceAction?.placeId === place.id &&
                    pendingPlaceAction.kind === 'visited'
                      ? 'Updating...'
                      : place.isVisited ? 'Visited' : 'Mark visited'}
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityLabel={`Delete ${place.name}`}
                  accessibilityRole="button"
                  onPress={() => setPlaceToDelete(place.id)}
                  style={({ pressed }) => [styles.action, pressed && { opacity: 0.75 }]}
                >
                  <SymbolView
                    name={{ ios: 'trash', android: 'delete', web: 'delete' }}
                    size={16}
                    tintColor={theme.danger}
                  />
                  <Text style={[styles.actionText, { color: theme.danger }]}>Delete</Text>
                </Pressable>
              </View>
            </Card>
          ))
        : null}

      <Card style={styles.form}>
        <SectionHeading
          title="Add a place"
          subtitle={tripId ? 'Keep a stop on this trip’s list.' : 'Save a place for a future journey.'}
        />
        <TextInput
          label="Place name"
          onChangeText={setName}
          placeholder="e.g. Amber Fort"
          value={name}
        />
        <TextInput
          label="Location"
          onChangeText={setLocation}
          placeholder="e.g. Jaipur, India"
          value={location}
        />
        <PrimaryButton
          loading={saving}
          onPress={handleAddPlace}
          title="Save place"
        />
        <SecondaryButton onPress={() => router.back()} title="Back" />
      </Card>
    </Screen>
  );
}
