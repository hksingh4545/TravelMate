import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { useAuth } from "@/context/auth-context";
import {
  addExpense as addExpenseRequest,
  calculateExpenseTotals,
  deleteExpense as deleteExpenseRequest,
  ExpenseInput,
  fetchExpensesForTrip,
  TravelExpense,
  updateExpense as updateExpenseRequest,
} from "@/services/expenseService";
import {
  createActivity as createActivityRequest,
  createItineraryDay as createItineraryDayRequest,
  deleteActivity as deleteActivityRequest,
  deleteItineraryDay as deleteItineraryDayRequest,
  fetchItineraryDays,
  ItineraryActivity,
  ItineraryDay,
  ItineraryDayInput,
  reorderActivities as reorderActivitiesRequest,
  updateActivity as updateActivityRequest,
  updateItineraryDay as updateItineraryDayRequest,
  ActivityInput,
} from "@/services/itineraryService";
import {
  deletePlace as deletePlaceRequest,
  fetchPlaces,
  PlaceInput,
  TravelPlace,
  togglePlaceState,
  toggleSavedDestination as toggleSavedDestinationRequest,
  updatePlace as updatePlaceRequest,
  savePlace as savePlaceRequest,
} from "@/services/placeService";
import {
  fetchNotifications,
  markAllNotificationsRead as markAllNotificationsReadRequest,
  markNotificationRead as markNotificationReadRequest,
  TravelNotification,
} from "@/services/notificationService";
import {
  createTrip as createTripRequest,
  deleteTrip as deleteTripRequest,
  fetchTrips,
  TripInput,
  updateTrip as updateTripRequest,
} from "@/services/tripService";
import type { Trip } from "@/data/travelData";
import {
  destinationCatalog,
  toDestinationSummary,
} from "@/services/destinationCatalogService";

const STORAGE_KEYS = {
  onboarding: "travelmate_onboarding_complete",
  preferences: (userId: string) => `travelmate_preferences_${userId}`,
};

export const SUPPORTED_TRIP_CURRENCIES = ["INR", "USD", "EUR", "GBP"] as const;
export const SUPPORTED_APP_LANGUAGES = ["English"] as const;
type UserPreferences = {
  currency: (typeof SUPPORTED_TRIP_CURRENCIES)[number];
  appLanguage: (typeof SUPPORTED_APP_LANGUAGES)[number];
  notificationsEnabled: boolean;
  tripReminders: boolean;
  budgetAlerts: boolean;
  travelTips: boolean;
  collaboration: boolean;
  promotions: boolean;
};
const DEFAULT_USER_PREFERENCES: UserPreferences = {
  currency: "INR",
  appLanguage: "English",
  notificationsEnabled: true,
  tripReminders: true,
  budgetAlerts: true,
  travelTips: true,
  collaboration: true,
  promotions: false,
};

function isSupportedCurrency(
  value: unknown,
): value is UserPreferences["currency"] {
  return SUPPORTED_TRIP_CURRENCIES.some((currency) => currency === value);
}

type CollectionState = {
  loading: boolean;
  error: string | null;
};

type TravelContextValue = {
  onboardingComplete: boolean;
  onboardingLoaded: boolean;
  setOnboardingComplete: (value: boolean) => Promise<void>;
  trips: Trip[];
  tripsState: CollectionState;
  refreshTrips: () => Promise<void>;
  addTrip: (trip: TripInput) => Promise<Trip>;
  updateTrip: (tripId: string, updates: Partial<TripInput>) => Promise<Trip>;
  deleteTrip: (tripId: string) => Promise<void>;
  itinerary: ItineraryDay[];
  itineraryState: CollectionState;
  addItineraryDay: (
    tripId: string,
    input: ItineraryDayInput,
  ) => Promise<ItineraryDay>;
  updateItineraryDay: (
    dayId: string,
    input: Partial<Omit<ItineraryDayInput, "day">>,
  ) => Promise<void>;
  deleteItineraryDay: (dayId: string) => Promise<void>;
  addActivity: (
    dayId: string,
    input: ActivityInput,
  ) => Promise<ItineraryActivity>;
  updateActivity: (
    activityId: string,
    input: Partial<ActivityInput>,
  ) => Promise<void>;
  deleteActivity: (activityId: string) => Promise<void>;
  reorderActivities: (dayId: string, activityIds: string[]) => Promise<void>;
  places: TravelPlace[];
  placesState: CollectionState;
  refreshPlaces: () => Promise<void>;
  addPlace: (place: PlaceInput) => Promise<TravelPlace>;
  updatePlace: (placeId: string, updates: Partial<PlaceInput>) => Promise<void>;
  deletePlace: (placeId: string) => Promise<void>;
  toggleSavedPlace: (placeId: string) => Promise<void>;
  toggleFavoritePlace: (placeId: string) => Promise<void>;
  toggleVisitedPlace: (placeId: string) => Promise<void>;
  isDestinationSaved: (
    name: string,
    location: string,
    externalPlaceId?: string,
  ) => boolean;
  toggleSavedDestination: (destinationId: string) => Promise<void>;
  expenses: TravelExpense[];
  expensesState: CollectionState;
  refreshExpenses: (
    tripId?: string,
    options?: { includeVoided?: boolean },
  ) => Promise<void>;
  addExpense: (expense: ExpenseInput) => Promise<TravelExpense>;
  updateExpense: (
    expenseId: string,
    updates: Partial<ExpenseInput>,
  ) => Promise<void>;
  deleteExpense: (expenseId: string) => Promise<void>;
  expenseTotals: (tripId: string) => ReturnType<typeof calculateExpenseTotals>;
  notifications: TravelNotification[];
  notificationsState: CollectionState;
  refreshNotifications: () => Promise<void>;
  markNotificationRead: (notificationId: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  userPreferences: UserPreferences;
  userPreferencesReady: boolean;
  userPreferencesError: string | null;
  setUserPreferences: (partial: Partial<UserPreferences>) => Promise<void>;
};

const TravelContext = createContext<TravelContextValue | undefined>(undefined);

function initialCollectionState(): CollectionState {
  return { loading: false, error: null };
}

function errorText(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";
}

export function TravelProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const pendingSavedDestinationIds = useRef(new Set<string>());
  const [onboardingComplete, setOnboardingCompleteState] = useState(false);
  const [onboardingLoaded, setOnboardingLoaded] = useState(false);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [tripsState, setTripsState] = useState<CollectionState>(
    initialCollectionState,
  );
  const [itinerary, setItinerary] = useState<ItineraryDay[]>([]);
  const [itineraryState, setItineraryState] = useState<CollectionState>(
    initialCollectionState,
  );
  const [places, setPlaces] = useState<TravelPlace[]>([]);
  const [placesState, setPlacesState] = useState<CollectionState>(
    initialCollectionState,
  );
  const [expenses, setExpenses] = useState<TravelExpense[]>([]);
  const [expensesState, setExpensesState] = useState<CollectionState>(
    initialCollectionState,
  );
  const [notifications, setNotifications] = useState<TravelNotification[]>([]);
  const [notificationsState, setNotificationsState] = useState<CollectionState>(
    initialCollectionState,
  );
  const [storedPreferences, setStoredPreferences] = useState<{
    userId: string | null;
    value: UserPreferences;
    ready: boolean;
    error: string | null;
  }>({
    userId: null,
    value: DEFAULT_USER_PREFERENCES,
    ready: false,
    error: null,
  });
  const userPreferences =
    storedPreferences.userId === userId
      ? storedPreferences.value
      : DEFAULT_USER_PREFERENCES;
  const userPreferencesReady =
    !userId || (storedPreferences.userId === userId && storedPreferences.ready);
  const userPreferencesError =
    storedPreferences.userId === userId ? storedPreferences.error : null;
  const loadRequestId = useRef(0);
  const [dataOwnerUserId, setDataOwnerUserId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!userId)
      return () => {
        active = false;
      };

    void AsyncStorage.getItem(STORAGE_KEYS.preferences(userId))
      .then((stored) => {
        if (!active) return;
        let value = DEFAULT_USER_PREFERENCES;
        let preferenceError: string | null = null;
        if (stored === null) {
          setStoredPreferences({ userId, value, ready: true, error: null });
          return;
        }
        try {
          const parsed: unknown = JSON.parse(stored);
          if (
            typeof parsed !== "object" ||
            parsed === null ||
            !("currency" in parsed) ||
            !isSupportedCurrency(parsed.currency)
          ) {
            preferenceError =
              "Saved currency preference is invalid. Choose a currency again in Settings.";
          } else {
            value = {
              currency: parsed.currency,
              appLanguage:
                "appLanguage" in parsed && parsed.appLanguage === "English"
                  ? "English"
                  : "English",
              notificationsEnabled:
                "notificationsEnabled" in parsed &&
                typeof parsed.notificationsEnabled === "boolean"
                  ? parsed.notificationsEnabled
                  : DEFAULT_USER_PREFERENCES.notificationsEnabled,
              tripReminders:
                "tripReminders" in parsed &&
                typeof parsed.tripReminders === "boolean"
                  ? parsed.tripReminders
                  : DEFAULT_USER_PREFERENCES.tripReminders,
              budgetAlerts:
                "budgetAlerts" in parsed &&
                typeof parsed.budgetAlerts === "boolean"
                  ? parsed.budgetAlerts
                  : DEFAULT_USER_PREFERENCES.budgetAlerts,
              travelTips:
                "travelTips" in parsed && typeof parsed.travelTips === "boolean"
                  ? parsed.travelTips
                  : DEFAULT_USER_PREFERENCES.travelTips,
              collaboration:
                "collaboration" in parsed &&
                typeof parsed.collaboration === "boolean"
                  ? parsed.collaboration
                  : DEFAULT_USER_PREFERENCES.collaboration,
              promotions:
                "promotions" in parsed && typeof parsed.promotions === "boolean"
                  ? parsed.promotions
                  : DEFAULT_USER_PREFERENCES.promotions,
            };
          }
        } catch (error) {
          console.error("Failed to parse saved travel preferences:", error);
          preferenceError =
            "Saved currency preference could not be read. Choose a currency again in Settings.";
        }
        setStoredPreferences({
          userId,
          value,
          ready: true,
          error: preferenceError,
        });
      })
      .catch((error: unknown) => {
        console.error("Failed to restore travel preferences:", error);
        if (active) {
          setStoredPreferences({
            userId,
            value: DEFAULT_USER_PREFERENCES,
            ready: true,
            error: "Currency preference could not be loaded from this device.",
          });
        }
      });

    return () => {
      active = false;
    };
  }, [userId]);

  useEffect(() => {
    void (async () => {
      try {
        const value = await AsyncStorage.getItem(STORAGE_KEYS.onboarding);
        if (value !== null) setOnboardingCompleteState(value === "true");
      } catch (error) {
        console.error("Failed to restore onboarding status:", error);
      } finally {
        setOnboardingLoaded(true);
      }
    })();
  }, []);

  const setOnboardingComplete = useCallback(async (value: boolean) => {
    await AsyncStorage.setItem(STORAGE_KEYS.onboarding, String(value));
    setOnboardingCompleteState(value);
  }, []);

  const refreshTrips = useCallback(async () => {
    if (!userId) {
      setTrips([]);
      setTripsState({ loading: false, error: null });
      return;
    }
    setTripsState({ loading: true, error: null });
    setItineraryState({ loading: true, error: null });
    setExpensesState({ loading: true, error: null });
    try {
      const loadedTrips = await fetchTrips();
      setTrips(loadedTrips);
      const childResults = await Promise.allSettled(
        loadedTrips.flatMap((trip) => [
          fetchItineraryDays(trip.id),
          fetchExpensesForTrip(trip.id),
        ]),
      );
      const allDays: ItineraryDay[] = [];
      const allExpenses: TravelExpense[] = [];
      let itineraryError: string | null = null;
      let expensesError: string | null = null;
      childResults.forEach((result, index) => {
        if (result.status === "fulfilled") {
          if (index % 2 === 0)
            allDays.push(...(result.value as ItineraryDay[]));
          else allExpenses.push(...(result.value as TravelExpense[]));
        } else if (index % 2 === 0) {
          itineraryError = errorText(result.reason);
        } else {
          expensesError = errorText(result.reason);
        }
      });
      setItinerary(allDays);
      setItineraryState({ loading: false, error: itineraryError });
      setExpenses(allExpenses);
      setExpensesState({ loading: false, error: expensesError });
      setDataOwnerUserId(userId);
      setTripsState({ loading: false, error: null });
    } catch (error) {
      setTripsState({ loading: false, error: errorText(error) });
      setItineraryState({
        loading: false,
        error: "Trips could not be loaded.",
      });
      setExpensesState({ loading: false, error: "Trips could not be loaded." });
      throw error;
    }
  }, [userId]);

  const refreshPlaces = useCallback(async () => {
    if (!userId) {
      setPlaces([]);
      setPlacesState({ loading: false, error: null });
      setDataOwnerUserId(null);
      return;
    }
    setPlacesState({ loading: true, error: null });
    try {
      const loadedPlaces = await fetchPlaces();
      setDataOwnerUserId(userId);
      setPlaces(loadedPlaces);
      setPlacesState({ loading: false, error: null });
    } catch (error) {
      setPlacesState({ loading: false, error: errorText(error) });
      throw error;
    }
  }, [userId]);

  const refreshNotifications = useCallback(async () => {
    if (!userId) {
      setNotifications([]);
      setNotificationsState({ loading: false, error: null });
      return;
    }
    setNotificationsState({ loading: true, error: null });
    try {
      setNotifications(await fetchNotifications());
      setNotificationsState({ loading: false, error: null });
    } catch (error) {
      setNotificationsState({ loading: false, error: errorText(error) });
      throw error;
    }
  }, [userId]);

  useEffect(() => {
    const requestId = ++loadRequestId.current;
    if (!userId) {
      void Promise.resolve().then(() => {
        if (requestId !== loadRequestId.current) return;
        setDataOwnerUserId(null);
        setTrips([]);
        setItinerary([]);
        setPlaces([]);
        setExpenses([]);
        setNotifications([]);
        setTripsState(initialCollectionState());
        setItineraryState(initialCollectionState());
        setPlacesState(initialCollectionState());
        setExpensesState(initialCollectionState());
        setNotificationsState(initialCollectionState());
      });
      return () => {
        loadRequestId.current += 1;
      };
    }

    void Promise.resolve().then(() => {
      if (requestId !== loadRequestId.current) return;
      setDataOwnerUserId(null);
      setTripsState({ loading: true, error: null });
      setItineraryState({ loading: true, error: null });
      setPlacesState({ loading: true, error: null });
      setExpensesState({ loading: true, error: null });
      setNotificationsState({ loading: true, error: null });
    });

    void (async () => {
      let loadedTrips: Trip[] = [];
      const results = await Promise.allSettled([
        fetchTrips(),
        fetchPlaces(),
        fetchNotifications(),
      ]);
      if (requestId !== loadRequestId.current) return;

      const [tripResult, placeResult, notificationResult] = results;
      if (tripResult.status === "fulfilled") {
        loadedTrips = tripResult.value;
        setTrips(loadedTrips);
        setTripsState({ loading: false, error: null });
      } else {
        setTripsState({ loading: false, error: errorText(tripResult.reason) });
      }
      if (placeResult.status === "fulfilled") {
        setPlaces(placeResult.value);
        setPlacesState({ loading: false, error: null });
      } else {
        setPlacesState({
          loading: false,
          error: errorText(placeResult.reason),
        });
      }
      if (notificationResult.status === "fulfilled") {
        setNotifications(notificationResult.value);
        setNotificationsState({ loading: false, error: null });
      } else {
        setNotificationsState({
          loading: false,
          error: errorText(notificationResult.reason),
        });
      }

      if (tripResult.status !== "fulfilled") {
        setDataOwnerUserId(userId);
        setItinerary([]);
        setExpenses([]);
        setItineraryState({
          loading: false,
          error: "Trips could not be loaded.",
        });
        setExpensesState({
          loading: false,
          error: "Trips could not be loaded.",
        });
        return;
      }
      const childResults = await Promise.allSettled(
        loadedTrips.flatMap((trip) => [
          fetchItineraryDays(trip.id),
          fetchExpensesForTrip(trip.id),
        ]),
      );
      if (requestId !== loadRequestId.current) return;
      const allDays: ItineraryDay[] = [];
      const allExpenses: TravelExpense[] = [];
      let itineraryError: string | null = null;
      let expensesError: string | null = null;
      childResults.forEach((result, index) => {
        if (result.status === "fulfilled") {
          if (index % 2 === 0)
            allDays.push(...(result.value as ItineraryDay[]));
          else allExpenses.push(...(result.value as TravelExpense[]));
        } else if (index % 2 === 0) {
          itineraryError = errorText(result.reason);
        } else {
          expensesError = errorText(result.reason);
        }
      });
      setDataOwnerUserId(userId);
      setItinerary(allDays);
      setItineraryState({ loading: false, error: itineraryError });
      setExpenses(allExpenses);
      setExpensesState({ loading: false, error: expensesError });
    })();

    return () => {
      loadRequestId.current += 1;
    };
  }, [userId]);

  const addTrip = useCallback(async (input: TripInput) => {
    const created = await createTripRequest(input);
    setTrips((current) =>
      [...current, created].sort((a, b) =>
        a.startDate.localeCompare(b.startDate),
      ),
    );
    return created;
  }, []);

  const updateTrip = useCallback(
    async (tripId: string, updates: Partial<TripInput>) => {
      const updated = await updateTripRequest(tripId, updates);
      const existing = trips.find((trip) => trip.id === tripId);
      const refreshed = {
        ...updated,
        ...(updated.memberCount === undefined &&
        existing?.memberCount !== undefined
          ? { memberCount: existing.memberCount }
          : {}),
        ...(updated.membershipRole === undefined && existing?.membershipRole
          ? { membershipRole: existing.membershipRole }
          : {}),
      };
      setTrips((current) =>
        current.map((trip) => (trip.id === tripId ? refreshed : trip)),
      );
      return refreshed;
    },
    [trips],
  );

  const deleteTrip = useCallback(async (tripId: string) => {
    await deleteTripRequest(tripId);
    setTrips((current) => current.filter((trip) => trip.id !== tripId));
    setItinerary((current) => current.filter((day) => day.tripId !== tripId));
    setPlaces((current) => current.filter((place) => place.tripId !== tripId));
    setExpenses((current) =>
      current.filter((expense) => expense.tripId !== tripId),
    );
    setNotifications((current) =>
      current.map((notification) =>
        notification.tripId === tripId
          ? { ...notification, tripId: null }
          : notification,
      ),
    );
  }, []);

  const addItineraryDay = useCallback(
    async (tripId: string, input: ItineraryDayInput) => {
      const day = await createItineraryDayRequest(tripId, input);
      setItinerary((current) =>
        [...current, day].sort((a, b) => a.day - b.day),
      );
      return day;
    },
    [],
  );

  const updateItineraryDay = useCallback(
    async (dayId: string, input: Partial<Omit<ItineraryDayInput, "day">>) => {
      const updated = await updateItineraryDayRequest(dayId, input);
      setItinerary((current) =>
        current.map((day) => (day.id === dayId ? { ...day, ...updated } : day)),
      );
    },
    [],
  );

  const deleteItineraryDay = useCallback(async (dayId: string) => {
    await deleteItineraryDayRequest(dayId);
    setItinerary((current) => current.filter((day) => day.id !== dayId));
  }, []);

  const addActivity = useCallback(
    async (dayId: string, input: ActivityInput) => {
      const created = await createActivityRequest(dayId, input);
      setItinerary((current) =>
        current.map((day) =>
          day.id === dayId
            ? { ...day, activities: [...day.activities, created] }
            : day,
        ),
      );
      return created;
    },
    [],
  );

  const updateActivity = useCallback(
    async (activityId: string, input: Partial<ActivityInput>) => {
      const updated = await updateActivityRequest(activityId, input);
      setItinerary((current) =>
        current.map((day) => ({
          ...day,
          activities: day.activities.map((activity) =>
            activity.id === activityId ? updated : activity,
          ),
        })),
      );
    },
    [],
  );

  const deleteActivity = useCallback(async (activityId: string) => {
    await deleteActivityRequest(activityId);
    setItinerary((current) =>
      current.map((day) => ({
        ...day,
        activities: day.activities.filter(
          (activity) => activity.id !== activityId,
        ),
      })),
    );
  }, []);

  const reorderActivities = useCallback(
    async (dayId: string, activityIds: string[]) => {
      await reorderActivitiesRequest(dayId, activityIds);
      setItinerary((current) =>
        current.map((day) => {
          if (day.id !== dayId) return day;
          const order = new Map(activityIds.map((id, index) => [id, index]));
          return {
            ...day,
            activities: [...day.activities].sort(
              (a, b) =>
                (order.get(a.id) ?? a.sortOrder) -
                (order.get(b.id) ?? b.sortOrder),
            ),
          };
        }),
      );
    },
    [],
  );

  const addPlace = useCallback(async (input: PlaceInput) => {
    const created = await savePlaceRequest(input);
    setPlaces((current) => [created, ...current]);
    return created;
  }, []);

  const updatePlace = useCallback(
    async (placeId: string, updates: Partial<PlaceInput>) => {
      const updated = await updatePlaceRequest(placeId, updates);
      setPlaces((current) =>
        current.map((place) => (place.id === placeId ? updated : place)),
      );
    },
    [],
  );

  const deletePlace = useCallback(async (placeId: string) => {
    await deletePlaceRequest(placeId);
    setPlaces((current) => current.filter((place) => place.id !== placeId));
  }, []);

  const togglePlace = useCallback(
    async (
      placeId: string,
      field: "is_saved" | "is_visited" | "is_favorite",
    ) => {
      const updated = await togglePlaceState(placeId, field);
      setPlaces((current) =>
        current.map((place) => (place.id === placeId ? updated : place)),
      );
    },
    [],
  );

  const toggleSavedPlace = useCallback(
    (placeId: string) => togglePlace(placeId, "is_saved"),
    [togglePlace],
  );
  const toggleFavoritePlace = useCallback(
    (placeId: string) => togglePlace(placeId, "is_favorite"),
    [togglePlace],
  );
  const toggleVisitedPlace = useCallback(
    (placeId: string) => togglePlace(placeId, "is_visited"),
    [togglePlace],
  );

  const isDestinationSaved = useCallback(
    (name: string, _location: string, externalPlaceId?: string) => {
      return places.some(
        (place) =>
          place.tripId === null &&
          place.isSaved &&
          (externalPlaceId
            ? place.externalPlaceId === externalPlaceId ||
              place.name.trim().replace(/\s+/g, " ").toLowerCase() ===
                name.trim().replace(/\s+/g, " ").toLowerCase()
            : place.name.trim().replace(/\s+/g, " ").toLowerCase() ===
              name.trim().replace(/\s+/g, " ").toLowerCase()),
      );
    },
    [places],
  );

  const toggleSavedDestination = useCallback(
    async (destinationId: string) => {
      if (pendingSavedDestinationIds.current.has(destinationId)) return;
      pendingSavedDestinationIds.current.add(destinationId);
      try {
        const catalogueEntry = await destinationCatalog.getById(destinationId);
        if (!catalogueEntry) throw new Error("Destination was not found.");
        const destination = catalogueEntry.destination;
        const location = [destination.state_or_ut, destination.country]
          .filter(Boolean)
          .join(", ");
        const saved = await toggleSavedDestinationRequest({
          externalPlaceId: destination.destination_id,
          name: destination.destination_name,
          location,
          description:
            destination.short_description || destination.description || "",
          category: destination.region,
          imageUrl: toDestinationSummary(catalogueEntry).imageUrl ?? null,
        });
        const normalizedName = destination.destination_name.toLowerCase();
        setPlaces((current) => {
          const currentPlaces = dataOwnerUserId === userId ? current : [];
          const matching = currentPlaces.find(
            (place) =>
              place.tripId === null &&
              (place.externalPlaceId === destination.destination_id ||
                place.name.trim().toLowerCase() === normalizedName),
          );
          if (!saved)
            return currentPlaces.filter((place) => place.id !== matching?.id);
          return matching
            ? currentPlaces.map((place) =>
                place.id === matching.id ? saved : place,
              )
            : [saved, ...currentPlaces];
        });
      } finally {
        pendingSavedDestinationIds.current.delete(destinationId);
      }
    },
    [dataOwnerUserId, userId],
  );

  const refreshExpenses = useCallback(
    async (tripId?: string, options: { includeVoided?: boolean } = {}) => {
      if (!userId) {
        setExpenses([]);
        setExpensesState({ loading: false, error: null });
        return;
      }
      setExpensesState({ loading: true, error: null });
      try {
        const currentTrips = tripId ? [{ id: tripId }] : await fetchTrips();
        const results = await Promise.all(
          currentTrips.map((trip) => fetchExpensesForTrip(trip.id, options)),
        );
        const refreshed = results.flat();
        setExpenses((current) =>
          tripId
            ? [
                ...current.filter((item) => item.tripId !== tripId),
                ...refreshed,
              ]
            : refreshed,
        );
        setExpensesState({ loading: false, error: null });
      } catch (error) {
        setExpensesState({ loading: false, error: errorText(error) });
        throw error;
      }
    },
    [userId],
  );

  const addExpense = useCallback(async (input: ExpenseInput) => {
    const created = await addExpenseRequest(input);
    setExpenses((current) => [...current, created]);
    return created;
  }, []);

  const updateExpense = useCallback(
    async (expenseId: string, updates: Partial<ExpenseInput>) => {
      const updated = await updateExpenseRequest(expenseId, updates);
      setExpenses((current) =>
        current.map((expense) =>
          expense.id === expenseId ? updated : expense,
        ),
      );
    },
    [],
  );

  const deleteExpense = useCallback(async (expenseId: string) => {
    await deleteExpenseRequest(expenseId);
    setExpenses((current) =>
      current.filter((expense) => expense.id !== expenseId),
    );
  }, []);

  const expenseTotals = useCallback(
    (tripId: string) =>
      calculateExpenseTotals(
        dataOwnerUserId === userId
          ? expenses.filter((expense) => expense.tripId === tripId)
          : [],
      ),
    [dataOwnerUserId, expenses, userId],
  );

  const markNotificationRead = useCallback(async (notificationId: string) => {
    const updated = await markNotificationReadRequest(notificationId);
    setNotifications((current) =>
      current.map((notification) =>
        notification.id === notificationId ? updated : notification,
      ),
    );
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    await markAllNotificationsReadRequest();
    setNotifications((current) =>
      current.map((notification) => ({ ...notification, isRead: true })),
    );
  }, []);

  const setUserPreferences = useCallback(
    async (partial: Partial<UserPreferences>) => {
      if (
        partial.currency !== undefined &&
        !isSupportedCurrency(partial.currency)
      ) {
        throw new Error("Choose a supported trip currency.");
      }
      if (
        partial.appLanguage !== undefined &&
        !SUPPORTED_APP_LANGUAGES.includes(partial.appLanguage)
      ) {
        throw new Error("Choose a supported app language.");
      }
      if (!userId) throw new Error("Sign in before saving preferences.");

      const currentPreferences =
        storedPreferences.userId === userId
          ? storedPreferences.value
          : DEFAULT_USER_PREFERENCES;
      const updated = { ...currentPreferences, ...partial };
      setStoredPreferences({
        userId,
        value: updated,
        ready: true,
        error: null,
      });
      try {
        await AsyncStorage.setItem(
          STORAGE_KEYS.preferences(userId),
          JSON.stringify(updated),
        );
      } catch (error) {
        console.error("Failed to save travel preferences:", error);
        setStoredPreferences((current) =>
          current.userId === userId
            ? {
                ...current,
                error: "Currency preference could not be saved to this device.",
              }
            : current,
        );
        throw error;
      }
    },
    [storedPreferences, userId],
  );

  const value = useMemo<TravelContextValue>(
    () => ({
      onboardingComplete,
      onboardingLoaded,
      setOnboardingComplete,
      trips: dataOwnerUserId === userId ? trips : [],
      tripsState:
        dataOwnerUserId === userId
          ? tripsState
          : { loading: !!userId, error: null },
      refreshTrips,
      addTrip,
      updateTrip,
      deleteTrip,
      itinerary: dataOwnerUserId === userId ? itinerary : [],
      itineraryState:
        dataOwnerUserId === userId
          ? itineraryState
          : { loading: !!userId, error: null },
      addItineraryDay,
      updateItineraryDay,
      deleteItineraryDay,
      addActivity,
      updateActivity,
      deleteActivity,
      reorderActivities,
      places:
        dataOwnerUserId === userId || dataOwnerUserId === null ? places : [],
      placesState:
        dataOwnerUserId === userId || dataOwnerUserId === null
          ? placesState
          : { loading: !!userId, error: null },
      refreshPlaces,
      addPlace,
      updatePlace,
      deletePlace,
      toggleSavedPlace,
      toggleFavoritePlace,
      toggleVisitedPlace,
      isDestinationSaved,
      toggleSavedDestination,
      expenses: dataOwnerUserId === userId ? expenses : [],
      expensesState:
        dataOwnerUserId === userId
          ? expensesState
          : { loading: !!userId, error: null },
      refreshExpenses,
      addExpense,
      updateExpense,
      deleteExpense,
      expenseTotals,
      notifications: dataOwnerUserId === userId ? notifications : [],
      notificationsState:
        dataOwnerUserId === userId
          ? notificationsState
          : { loading: !!userId, error: null },
      refreshNotifications,
      markNotificationRead,
      markAllNotificationsRead,
      userPreferences,
      userPreferencesReady,
      userPreferencesError,
      setUserPreferences,
    }),
    [
      addActivity,
      addExpense,
      addItineraryDay,
      addPlace,
      addTrip,
      deleteActivity,
      deleteExpense,
      deleteItineraryDay,
      deletePlace,
      deleteTrip,
      expenses,
      expensesState,
      expenseTotals,
      isDestinationSaved,
      itinerary,
      itineraryState,
      markAllNotificationsRead,
      markNotificationRead,
      notifications,
      notificationsState,
      onboardingComplete,
      onboardingLoaded,
      places,
      placesState,
      refreshExpenses,
      refreshNotifications,
      refreshPlaces,
      refreshTrips,
      reorderActivities,
      setOnboardingComplete,
      setUserPreferences,
      toggleFavoritePlace,
      toggleSavedDestination,
      userId,
      dataOwnerUserId,
      toggleSavedPlace,
      toggleVisitedPlace,
      trips,
      tripsState,
      updateActivity,
      updateExpense,
      updateItineraryDay,
      updatePlace,
      updateTrip,
      userPreferences,
      userPreferencesError,
      userPreferencesReady,
    ],
  );

  return (
    <TravelContext.Provider value={value}>{children}</TravelContext.Provider>
  );
}

export function useTravel() {
  const context = useContext(TravelContext);
  if (!context) throw new Error("useTravel must be used inside TravelProvider");
  return context;
}
