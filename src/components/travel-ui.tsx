import { router, usePathname } from "expo-router";
import { SymbolView } from "expo-symbols";
import { ReactNode, useMemo } from "react";
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DestinationImage } from "@/components/destination-image";
import { SavedBookmarkIcon } from "@/components/saved-bookmark-icon";
import {
  Card as DesignCard,
  PrimaryButton as DesignPrimaryButton,
  SecondaryButton as DesignSecondaryButton,
} from "@/components/ui/design-system";
import { Radii, Spacing, Typography } from "@/constants/theme";
import { formatCurrency, type Trip, type TripStatus } from "@/data/travelData";
import { useTheme } from "@/hooks/use-theme";

type Theme = ReturnType<typeof useTheme>;

function getTripStatusColors(status: TripStatus, theme: Theme) {
  if (status === "ONGOING") {
    return {
      backgroundColor: theme.successSurface,
      color: theme.onSuccessSurface,
    };
  }
  if (status === "PAST") {
    return {
      backgroundColor: theme.neutralSurface,
      color: theme.onNeutralSurface,
    };
  }
  return { backgroundColor: theme.infoSurface, color: theme.onInfoSurface };
}

export function AppHeader({
  title,
  subtitle,
  onBack,
  rightAction,
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  rightAction?: ReactNode;
}) {
  const { theme, styles } = useTravelUiStyles();

  return (
    <View style={styles.headerRow}>
      <View style={styles.headerLeft}>
        {onBack ? (
          <Pressable
            accessibilityLabel="Go back"
            accessibilityRole="button"
            onPress={onBack}
            style={styles.backButton}
          >
            <SymbolView
              name={{
                ios: "arrow.left",
                android: "arrow_back",
                web: "arrow_back",
              }}
              size={20}
              tintColor={theme.text}
            />
          </Pressable>
        ) : null}
        <View>
          <Text style={styles.headerTitle}>{title}</Text>
          {subtitle ? (
            <Text style={styles.headerSubtitle}>{subtitle}</Text>
          ) : null}
        </View>
      </View>
      {rightAction}
    </View>
  );
}

export function PrimaryButton({
  title,
  onPress,
  style,
  disabled,
}: {
  title: string;
  onPress?: () => void;
  style?: object;
  disabled?: boolean;
}) {
  const { styles } = useTravelUiStyles();

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.primaryButton,
        disabled && styles.primaryButtonDisabled,
        pressed && !disabled && styles.buttonPressed,
        style,
      ]}
    >
      <Text style={styles.primaryButtonText}>{title}</Text>
    </Pressable>
  );
}

export function SecondaryButton({
  title,
  onPress,
  style,
}: {
  title: string;
  onPress?: () => void;
  style?: object;
}) {
  const { styles } = useTravelUiStyles();

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.secondaryButton,
        pressed && styles.buttonPressed,
        style,
      ]}
    >
      <Text style={styles.secondaryButtonText}>{title}</Text>
    </Pressable>
  );
}

export function SearchInput({
  value,
  onChangeText,
  onSearch,
}: {
  value: string;
  onChangeText: (value: string) => void;
  onSearch: () => void;
}) {
  const { theme, styles } = useTravelUiStyles();

  return (
    <View style={styles.searchWrap}>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder="Search destinations..."
        placeholderTextColor={theme.textMuted}
        style={[styles.searchInput, { color: theme.text }]}
      />
      <Pressable onPress={onSearch} style={styles.searchButton}>
        <Text style={styles.searchButtonText}>Search</Text>
      </Pressable>
    </View>
  );
}

export function TripCard({
  trip,
  onPress,
}: {
  trip: Trip;
  onPress: () => void;
}) {
  const { theme, styles } = useTravelUiStyles();
  const statusColors = getTripStatusColors(trip.status, theme);

  return (
    <Pressable onPress={onPress} style={styles.tripCard}>
      <DestinationImage
        accessibilityLabel={`${trip.destination} trip`}
        source={trip.coverImageUrl?.trim() || undefined}
        style={styles.tripImage}
        variant="trip"
      />
      <View style={styles.tripCardBody}>
        <View style={styles.tripHeaderRow}>
          <Text style={styles.tripTitle}>{trip.title}</Text>
          <View
            style={[
              styles.statusBadge,
              { backgroundColor: statusColors.backgroundColor },
            ]}
          >
            <Text style={[styles.statusText, { color: statusColors.color }]}>
              {trip.status.toLowerCase()}
            </Text>
          </View>
        </View>
        <Text style={styles.tripMeta}>
          {trip.country
            ? `${trip.destination}, ${trip.country}`
            : trip.destination}
        </Text>
        <Text style={styles.tripMeta}>
          {trip.startDate} - {trip.endDate}
        </Text>
        <Text style={styles.tripMeta}>
          {trip.memberCount !== undefined
            ? `${trip.memberCount} active ${trip.memberCount === 1 ? "member" : "members"}`
            : `${trip.travelers} planned ${trip.travelers === 1 ? "traveler" : "travelers"}`}
        </Text>
        <Text style={styles.tripBudget}>
          {formatCurrency(trip.estimatedBudget, trip.currency)}
        </Text>
      </View>
    </Pressable>
  );
}

export function BottomTabBar() {
  const insets = useSafeAreaInsets();
  const { theme, styles } = useTravelUiStyles();
  const pathname = usePathname();
  const tabs = [
    {
      key: "home",
      label: "Home",
      icon: { ios: "house.fill", android: "home", web: "home" },
    },
    {
      key: "trips",
      label: "Trips",
      icon: { ios: "map.fill", android: "map", web: "map" },
    },
    {
      key: "finance",
      label: "Finance",
      icon: { ios: "chart.bar.fill", android: "bar_chart", web: "bar_chart" },
    },
    {
      key: "explore",
      label: "Explore",
      icon: { ios: "safari", android: "travel_explore", web: "travel_explore" },
    },
    {
      key: "profile",
      label: "Profile",
      icon: {
        ios: "person.crop.circle.fill",
        android: "person",
        web: "person",
      },
    },
  ] as const;

  if (["/home", "/explore", "/budget", "/trips", "/profile"].includes(pathname))
    return null;
  const active =
    pathname.startsWith("/destination") || pathname.startsWith("/search")
      ? "explore"
      : pathname.startsWith("/budget") ||
          pathname.startsWith("/budget-details") ||
          pathname.startsWith("/trip-budget") ||
          pathname.startsWith("/all-expenses") ||
          pathname.startsWith("/expense-details") ||
          pathname.startsWith("/add-expense")
        ? "finance"
        : pathname.startsWith("/profile") ||
          pathname.startsWith("/settings") ||
          pathname.startsWith("/edit-profile") ||
          pathname.startsWith("/feedback") ||
          pathname.startsWith("/help") ||
          pathname.startsWith("/notifications") ||
          pathname.startsWith("/saved") ||
          pathname.startsWith("/privacy-and-security") ||
          pathname.startsWith("/about-travelmate") ||
          pathname.startsWith("/language-and-currency")
        ? "profile"
        : pathname.startsWith("/invitations") ||
            pathname.startsWith("/accept-invitation") ||
            pathname.startsWith("/trip-members") ||
            pathname.startsWith("/invite-members") ||
            pathname.startsWith("/trip-details")
          ? "trips"
          : "trips";

  return (
    <View
      style={[
        styles.bottomBar,
        {
          backgroundColor: theme.surface,
          borderColor: theme.border,
          paddingTop: Spacing.two,
          paddingBottom: Math.max(Spacing.two, insets.bottom),
          paddingLeft: 10 + insets.left,
          paddingRight: 10 + insets.right,
        },
      ]}
    >
      {tabs.map((tab) => (
        <Pressable
          key={tab.key}
          accessibilityRole="tab"
          accessibilityState={{ selected: active === tab.key }}
          accessibilityLabel={`${tab.label} tab`}
          onPress={() => {
            if (tab.key === "home") router.push("/home" as any);
            if (tab.key === "explore") router.push("/explore" as any);
            if (tab.key === "finance") router.push("/budget" as any);
            if (tab.key === "trips") router.push("/trips" as any);
            if (tab.key === "profile") router.push("/profile" as any);
          }}
          style={[styles.tabButton]}
        >
          <SymbolView
            name={tab.icon}
            size={19}
            tintColor={active === tab.key ? theme.primary : theme.textSecondary}
          />
          <Text
            style={[
              styles.tabText,
              Typography.caption,
              {
                color: active === tab.key ? theme.primary : theme.textSecondary,
              },
            ]}
          >
            {tab.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

export function QuickAction({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  const { styles } = useTravelUiStyles();

  return (
    <Pressable onPress={onPress} style={styles.quickAction}>
      <Text style={styles.quickActionText}>{label}</Text>
    </Pressable>
  );
}

export function EmptyState({
  title,
  message,
  actionText,
  onAction,
}: {
  title: string;
  message: string;
  actionText: string;
  onAction: () => void;
}) {
  const { styles } = useTravelUiStyles();

  return (
    <View style={styles.emptyState}>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyMessage}>{message}</Text>
      <PrimaryButton title={actionText} onPress={onAction} />
    </View>
  );
}

export function DestinationCard({
  destination,
  saved,
  onToggleSave,
  onPress,
}: {
  destination: {
    id: string;
    name: string;
    location: string;
    description: string;
    image: string;
  };
  saved: boolean;
  onToggleSave: () => void;
  onPress: () => void;
}) {
  const { theme, styles } = useTravelUiStyles();

  return (
    <Pressable onPress={onPress} style={styles.destinationCard}>
      <DestinationImage
        accessibilityLabel={`${destination.name}, ${destination.location}`}
        source={destination.image || undefined}
        style={styles.destinationImage}
        variant="destination"
      />
      <View style={styles.destinationBody}>
        <View style={styles.destinationRow}>
          <Text style={styles.destinationTitle}>{destination.name}</Text>
          <Pressable
            accessibilityLabel={
              saved
                ? `Remove ${destination.name} from saved places`
                : `Save ${destination.name}`
            }
            accessibilityRole="button"
            onPress={onToggleSave}
            style={styles.saveButton}
          >
            <SavedBookmarkIcon
              saved={saved}
              color={theme.primary}
              size={19}
            />
          </Pressable>
        </View>
        <Text style={styles.destinationLocation}>{destination.location}</Text>
        <Text style={styles.destinationDescription}>
          {destination.description}
        </Text>
      </View>
    </Pressable>
  );
}

export function SearchBar({
  value,
  onChangeText,
  onSearch,
  placeholder = "Search destinations...",
  style,
}: {
  value: string;
  onChangeText: (value: string) => void;
  onSearch?: () => void;
  placeholder?: string;
  style?: object;
}) {
  const { theme, styles } = useTravelUiStyles();

  return (
    <View style={[styles.searchWrap, style]}>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.textMuted}
        style={[styles.searchInput, { color: theme.text }]}
      />
      {onSearch ? (
        <Pressable onPress={onSearch} style={styles.searchButton}>
          <Text style={styles.searchButtonText}>Search</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function CategoryChip({
  label,
  active,
  selected,
  onPress,
}: {
  label: string;
  active?: boolean;
  selected?: boolean;
  onPress?: () => void;
}) {
  const { styles } = useTravelUiStyles();
  const isActive = active ?? selected ?? false;
  return (
    <Pressable
      onPress={onPress}
      style={[styles.categoryChip, isActive && styles.categoryChipActive]}
    >
      <Text
        style={[
          styles.categoryChipText,
          isActive && styles.categoryChipTextActive,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function ConfirmationModal({
  visible,
  title,
  message,
  primaryText,
  secondaryText,
  onPrimary,
  onSecondary,
}: {
  visible: boolean;
  title: string;
  message: string;
  primaryText: string;
  secondaryText: string;
  onPrimary: () => void;
  onSecondary: () => void;
}) {
  const { theme, styles } = useTravelUiStyles();

  return (
    <Modal
      animationType="fade"
      onRequestClose={onSecondary}
      transparent
      visible={visible}
    >
      <View
        style={[
          styles.confirmationBackdrop,
          { backgroundColor: theme.overlay },
        ]}
      >
        <DesignCard style={styles.confirmationCard}>
          <Text
            accessibilityRole="header"
            style={[Typography.title, { color: theme.text }]}
          >
            {title}
          </Text>
          <Text style={[Typography.bodySmall, { color: theme.textSecondary }]}>
            {message}
          </Text>
          <View style={styles.confirmationActions}>
            <DesignSecondaryButton
              onPress={onSecondary}
              style={styles.confirmationButton}
              title={secondaryText}
            />
            <DesignPrimaryButton
              onPress={onPrimary}
              style={styles.confirmationButton}
              title={primaryText}
              tone="danger"
            />
          </View>
        </DesignCard>
      </View>
    </Modal>
  );
}

export function DateRangeSelector({
  startDate,
  endDate,
  onChange,
  onChangeStart,
  onChangeEnd,
}: {
  startDate: string;
  endDate: string;
  onChange?: (nextStart: string, nextEnd: string) => void;
  onChangeStart?: (value: string) => void;
  onChangeEnd?: (value: string) => void;
}) {
  const { theme, styles } = useTravelUiStyles();

  return (
    <View style={styles.fieldRow}>
      <View style={styles.inputGroupFlex}>
        <Text style={styles.label}>Start date</Text>
        <TextInput
          value={startDate}
          onChangeText={(value) => {
            onChangeStart?.(value);
            onChange?.(value, endDate);
          }}
          style={styles.input}
          placeholder="YYYY-MM-DD"
          placeholderTextColor={theme.textMuted}
        />
      </View>
      <View style={styles.inputGroupFlex}>
        <Text style={styles.label}>End date</Text>
        <TextInput
          value={endDate}
          onChangeText={(value) => {
            onChangeEnd?.(value);
            onChange?.(startDate, value);
          }}
          style={styles.input}
          placeholder="YYYY-MM-DD"
          placeholderTextColor={theme.textMuted}
        />
      </View>
    </View>
  );
}

export function GuestCounter({
  value,
  onChange,
  onDecrease,
  onIncrease,
}: {
  value: number;
  onChange?: (count: number) => void;
  onDecrease?: () => void;
  onIncrease?: () => void;
}) {
  const { styles } = useTravelUiStyles();

  return (
    <View style={styles.counterRow}>
      <Text style={styles.label}>Travelers</Text>
      <View style={styles.counterBox}>
        <Pressable
          onPress={() => {
            onDecrease?.();
            onChange?.(Math.max(1, value - 1));
          }}
          style={styles.counterButton}
        >
          <Text style={styles.counterText}>−</Text>
        </Pressable>
        <Text style={styles.counterValue}>{value}</Text>
        <Pressable
          onPress={() => {
            onIncrease?.();
            onChange?.(value + 1);
          }}
          style={styles.counterButton}
        >
          <Text style={styles.counterText}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}

export function PriceSummary({
  total,
  title = "Trip total",
  pricePerPerson,
  guests,
  totalAmount,
}: {
  total?: number;
  title?: string;
  pricePerPerson?: number;
  guests?: number;
  totalAmount?: number;
}) {
  const { styles } = useTravelUiStyles();

  const finalTotal = total ?? totalAmount ?? 0;
  return (
    <View style={styles.summaryBox}>
      <Text style={styles.summaryTitle}>{title}</Text>
      <Text style={styles.summaryValue}>₹{finalTotal}</Text>
      {typeof pricePerPerson === "number" && typeof guests === "number" ? (
        <Text style={styles.summaryMeta}>
          ₹{pricePerPerson} × {guests} guests
        </Text>
      ) : null}
    </View>
  );
}

function useTravelUiStyles() {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  return { theme, styles };
}

function createStyles(theme: Theme) {
  return StyleSheet.create({
    headerRow: {
      alignItems: "center",
      flexDirection: "row",
      justifyContent: "space-between",
      marginBottom: Spacing.three,
    },
    headerLeft: {
      alignItems: "center",
      flexDirection: "row",
      gap: Spacing.three,
    },
    backButton: {
      alignItems: "center",
      backgroundColor: theme.backgroundSelected,
      borderRadius: Radii.pill,
      height: 44,
      justifyContent: "center",
      width: 44,
    },
    headerTitle: {
      ...Typography.headline,
      color: theme.text,
    },
    headerSubtitle: {
      ...Typography.caption,
      color: theme.textSecondary,
    },
    primaryButton: {
      alignItems: "center",
      backgroundColor: theme.primary,
      borderRadius: Radii.control,
      justifyContent: "center",
      minHeight: 48,
      paddingHorizontal: Spacing.three,
      paddingVertical: Spacing.two,
    },
    primaryButtonDisabled: {
      backgroundColor: theme.disabledSurface,
    },
    primaryButtonText: {
      ...Typography.label,
      color: theme.onPrimary,
    },
    secondaryButton: {
      alignItems: "center",
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderRadius: Radii.control,
      borderWidth: 1,
      justifyContent: "center",
      minHeight: 48,
      paddingHorizontal: Spacing.three,
      paddingVertical: Spacing.two,
    },
    secondaryButtonText: {
      ...Typography.label,
      color: theme.primary,
    },
    buttonPressed: {
      opacity: 0.82,
    },
    searchWrap: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderRadius: Radii.card,
      borderWidth: 1,
      flexDirection: "row",
      marginBottom: Spacing.three,
      overflow: "hidden",
    },
    searchInput: {
      flex: 1,
      fontFamily: Typography.body.fontFamily,
      fontSize: Typography.body.fontSize,
      paddingHorizontal: Spacing.three,
      paddingVertical: Spacing.three,
    },
    searchButton: {
      backgroundColor: theme.primary,
      justifyContent: "center",
      paddingHorizontal: Spacing.three,
    },
    searchButtonText: {
      ...Typography.label,
      color: theme.onPrimary,
    },
    tripCard: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderRadius: Radii.card,
      borderWidth: 1,
      marginBottom: Spacing.three,
      overflow: "hidden",
    },
    tripImage: {
      height: 150,
      width: "100%",
    },
    tripCardBody: {
      padding: Spacing.three,
    },
    tripHeaderRow: {
      alignItems: "center",
      flexDirection: "row",
      justifyContent: "space-between",
      marginBottom: Spacing.one,
    },
    tripTitle: {
      ...Typography.title,
      color: theme.text,
    },
    tripMeta: {
      ...Typography.bodySmall,
      color: theme.textSecondary,
      marginBottom: Spacing.half,
    },
    tripBudget: {
      ...Typography.label,
      color: theme.primary,
      marginTop: Spacing.two,
    },
    statusBadge: {
      borderRadius: Radii.pill,
      paddingHorizontal: Spacing.two,
      paddingVertical: Spacing.one,
    },
    statusText: {
      ...Typography.caption,
      fontWeight: "600",
      textTransform: "capitalize",
    },
    bottomBar: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderTopWidth: 1,
      borderTopLeftRadius: Radii.large,
      borderTopRightRadius: Radii.large,
      flexDirection: "row",
      minHeight: 68,
      paddingHorizontal: Spacing.two,
      paddingTop: Spacing.two,
      paddingBottom: Spacing.two,
    },
    tabButton: {
      alignItems: "center",
      borderRadius: Radii.control,
      flex: 1,
      gap: Spacing.one,
      justifyContent: "center",
      minHeight: 52,
      paddingVertical: Spacing.one,
    },
    tabText: {
      ...Typography.caption,
      color: theme.textSecondary,
      fontWeight: "600",
    },
    quickAction: {
      alignItems: "center",
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderRadius: Radii.card,
      borderWidth: 1,
      minHeight: 72,
      justifyContent: "center",
      paddingHorizontal: Spacing.three,
      paddingVertical: Spacing.three,
      width: "48%",
    },
    quickActionText: {
      ...Typography.label,
      color: theme.text,
    },
    emptyState: {
      alignItems: "center",
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderRadius: Radii.hero,
      borderWidth: 1,
      padding: Spacing.three,
    },
    emptyTitle: {
      ...Typography.title,
      color: theme.text,
      marginBottom: Spacing.two,
    },
    emptyMessage: {
      ...Typography.bodySmall,
      color: theme.textSecondary,
      marginBottom: Spacing.three,
      textAlign: "center",
    },
    destinationCard: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderRadius: Radii.card,
      borderWidth: 1,
      marginBottom: Spacing.three,
      overflow: "hidden",
    },
    destinationImage: {
      height: 150,
      width: "100%",
    },
    destinationBody: {
      padding: Spacing.three,
    },
    destinationRow: {
      alignItems: "center",
      flexDirection: "row",
      justifyContent: "space-between",
    },
    destinationTitle: {
      ...Typography.title,
      color: theme.text,
    },
    destinationLocation: {
      ...Typography.bodySmall,
      color: theme.textSecondary,
      marginTop: Spacing.one,
    },
    destinationDescription: {
      ...Typography.bodySmall,
      color: theme.textSecondary,
      marginTop: Spacing.two,
    },
    saveButton: {
      alignItems: "center",
      backgroundColor: theme.backgroundSelected,
      borderRadius: Radii.pill,
      height: 44,
      justifyContent: "center",
      width: 44,
    },
    categoryChip: {
      backgroundColor: theme.backgroundSelected,
      borderRadius: Radii.pill,
      marginRight: Spacing.two,
      paddingHorizontal: Spacing.three,
      paddingVertical: Spacing.two,
    },
    categoryChipActive: {
      backgroundColor: theme.primary,
    },
    categoryChipText: {
      ...Typography.label,
      color: theme.primary,
    },
    categoryChipTextActive: {
      color: theme.onPrimary,
    },
    modalBackdrop: {
      ...StyleSheet.absoluteFill,
      alignItems: "center",
      backgroundColor: theme.overlay,
      justifyContent: "center",
    },
    modalCard: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderRadius: Radii.hero,
      borderWidth: 1,
      padding: Spacing.medium,
      width: "84%",
    },
    modalTitle: {
      ...Typography.title,
      color: theme.text,
      marginBottom: Spacing.two,
    },
    modalMessage: {
      ...Typography.body,
      color: theme.textSecondary,
      lineHeight: 22,
      marginBottom: Spacing.three,
    },
    modalActions: {
      flexDirection: "row",
      gap: Spacing.two,
      justifyContent: "flex-end",
    },
    modalButton: {
      minHeight: 44,
      minWidth: 120,
    },
    confirmationBackdrop: {
      ...StyleSheet.absoluteFill,
      alignItems: "center",
      justifyContent: "center",
      padding: Spacing.medium,
    },
    confirmationCard: {
      borderRadius: Radii.hero,
      gap: Spacing.three,
      maxWidth: 480,
      padding: Spacing.three,
      width: "100%",
    },
    confirmationActions: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: Spacing.two,
      justifyContent: "flex-end",
    },
    confirmationButton: {
      flexGrow: 1,
      minWidth: 112,
    },
    fieldRow: {
      flexDirection: "row",
      gap: Spacing.three,
      marginBottom: Spacing.three,
    },
    inputGroupFlex: {
      flex: 1,
    },
    label: {
      ...Typography.caption,
      color: theme.textSecondary,
      marginBottom: Spacing.two,
      fontWeight: "600",
    },
    input: {
      backgroundColor: theme.inputBackground,
      borderColor: theme.borderStrong,
      borderRadius: Radii.control,
      borderWidth: 1,
      color: theme.text,
      fontFamily: Typography.body.fontFamily,
      fontSize: Typography.body.fontSize,
      paddingHorizontal: Spacing.three,
      paddingVertical: Spacing.two,
    },
    counterRow: {
      alignItems: "center",
      flexDirection: "row",
      justifyContent: "space-between",
      marginBottom: Spacing.three,
    },
    counterBox: {
      alignItems: "center",
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderRadius: Radii.control,
      borderWidth: 1,
      flexDirection: "row",
      overflow: "hidden",
    },
    counterButton: {
      alignItems: "center",
      backgroundColor: theme.backgroundSelected,
      height: 44,
      justifyContent: "center",
      width: 44,
    },
    counterText: {
      ...Typography.title,
      color: theme.primary,
    },
    counterValue: {
      ...Typography.title,
      color: theme.text,
      minWidth: 44,
      textAlign: "center",
    },
    summaryBox: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderRadius: Radii.card,
      borderWidth: 1,
      marginBottom: Spacing.three,
      padding: Spacing.three,
    },
    summaryTitle: {
      ...Typography.caption,
      color: theme.textSecondary,
      fontWeight: "600",
    },
    summaryValue: {
      ...Typography.headline,
      color: theme.primary,
      marginTop: Spacing.two,
    },
    summaryMeta: {
      ...Typography.bodySmall,
      color: theme.textSecondary,
      marginTop: Spacing.two,
    },
  });
}
