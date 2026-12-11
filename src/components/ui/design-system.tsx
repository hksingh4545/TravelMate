import { forwardRef, useState, type ComponentRef, type PropsWithChildren, type ReactNode } from 'react';
import { SymbolView } from 'expo-symbols';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Animated,
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput as NativeTextInput,
  View,
  type PressableProps,
  type ScrollViewProps,
  type StyleProp,
  type TextInputProps as NativeTextInputProps,
  type TextStyle,
  type ViewProps,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DestinationImage } from '@/components/destination-image';
import { Elevation, Radii, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type Theme = ReturnType<typeof useTheme>;
type ScreenEdge = 'top' | 'right' | 'bottom' | 'left';

export type ScreenProps = PropsWithChildren<
  Omit<ViewProps, 'style'> & {
    style?: StyleProp<ViewStyle>;
    scroll?: boolean;
    contentContainerStyle?: StyleProp<ViewStyle>;
    scrollViewProps?: Omit<ScrollViewProps, 'children' | 'contentContainerStyle'>;
    safeArea?: boolean;
    edges?: ScreenEdge[];
    collapsibleHeader?: CollapsibleHeaderProps;
  }
>;

export function Screen({
  children,
  style,
  scroll = false,
  contentContainerStyle,
  scrollViewProps,
  safeArea = true,
  edges = ['top', 'right', 'bottom', 'left'],
  collapsibleHeader,
  ...viewProps
}: ScreenProps) {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const safeAreaStyle = safeArea
    ? {
        paddingTop: edges.includes('top') ? insets.top : 0,
        paddingRight: edges.includes('right') ? insets.right : 0,
        paddingBottom: edges.includes('bottom') ? insets.bottom : 0,
        paddingLeft: edges.includes('left') ? insets.left : 0,
      }
    : undefined;

  return (
    <View
      {...viewProps}
      style={[
        styles.screen,
        { backgroundColor: theme.background },
        safeAreaStyle,
        collapsibleHeader && styles.screenWithOverlay,
        style,
      ]}
    >
      {scroll ? (
        <Animated.ScrollView
          {...scrollViewProps}
          contentContainerStyle={[styles.scrollContent, contentContainerStyle]}
        >
          {children}
        </Animated.ScrollView>
      ) : (
        children
      )}
      {collapsibleHeader ? (
        <CollapsibleHeaderBar
          {...collapsibleHeader}
          safeAreaTop={safeArea && edges.includes('top')}
        />
      ) : null}
    </View>
  );
}

export type ScreenHeaderProps = {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  backLabel?: string;
  rightAction?: ReactNode;
  style?: StyleProp<ViewStyle>;
};

export type PhotoHeaderProps = ScreenHeaderProps & {
  imageSource?: string | null;
  imageLabel: string;
  imageVariant?: 'trip' | 'destination' | 'place' | 'activity';
  height?: number;
  children?: ReactNode;
  scrollOffset?: Animated.Value;
};

export type CollapsibleHeaderProps = ScreenHeaderProps & {
  scrollOffset: Animated.Value;
};

export function CollapsibleHeaderBar({
  title,
  subtitle,
  onBack,
  backLabel = 'Go back',
  rightAction,
  scrollOffset,
  safeAreaTop = true,
}: CollapsibleHeaderProps & { safeAreaTop?: boolean }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const opacity = scrollOffset.interpolate({
    inputRange: [0, 72],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[
        styles.collapsibleHeader,
        {
          height: insets.top + 64,
          opacity,
          paddingTop: insets.top,
          top: safeAreaTop ? -insets.top : 0,
        },
      ]}
    >
      <LinearGradient
        colors={[theme.header, `${theme.header}00`]}
        pointerEvents="none"
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.collapsibleHeaderRow} pointerEvents="box-none">
        {onBack ? (
          <IconButton
            icon={(
              <SymbolView
                name={{ ios: 'arrow.left', android: 'arrow_back', web: 'arrow_back' }}
                size={20}
                tintColor={theme.onImage}
              />
            )}
            accessibilityLabel={backLabel}
            onPress={onBack}
            style={styles.collapsibleHeaderButton}
          />
        ) : null}
        <View style={styles.collapsibleHeaderCopy}>
          <Text
            accessibilityRole="header"
            numberOfLines={1}
            style={[Typography.label, { color: theme.onImage }]}
          >
            {title}
          </Text>
          {subtitle ? (
            <Text
              numberOfLines={1}
              style={[Typography.caption, styles.collapsibleHeaderSubtitle, { color: theme.onImage }]}
            >
              {subtitle}
            </Text>
          ) : null}
        </View>
        {rightAction ? <View style={styles.headerAction}>{rightAction}</View> : null}
      </View>
    </Animated.View>
  );
}

export function usePhotoHeaderScroll() {
  const [scrollOffset] = useState(() => new Animated.Value(0));
  const onScroll = Animated.event(
    [{ nativeEvent: { contentOffset: { y: scrollOffset } } }],
    { useNativeDriver: Platform.OS !== 'web' },
  );
  return { scrollOffset, onScroll };
}

export function ParallaxImage({
  children,
  height,
  scrollOffset,
  style,
}: {
  children: ReactNode;
  height: number;
  scrollOffset: Animated.Value;
  style?: StyleProp<ViewStyle>;
}) {
  const translateY = scrollOffset.interpolate({
    inputRange: [-100, 0, height],
    outputRange: [-50, 0, height * 0.35],
    extrapolate: 'clamp',
  });
  const scale = scrollOffset.interpolate({
    inputRange: [-100, 0],
    outputRange: [1.18, 1],
    extrapolate: 'clamp',
  });

  return (
    <Animated.View
      style={[
        style,
        { transform: [{ translateY }, { scale }] },
      ]}
    >
      {children}
    </Animated.View>
  );
}

export function PhotoHeader({
  title,
  subtitle,
  onBack,
  backLabel = 'Go back',
  rightAction,
  imageSource,
  imageLabel,
  imageVariant = 'destination',
  height = 220,
  children,
  style,
  scrollOffset,
}: PhotoHeaderProps) {
  const theme = useTheme();
  const imageTranslateY = scrollOffset
    ? scrollOffset.interpolate({
        inputRange: [-100, 0, height],
        outputRange: [-50, 0, height * 0.35],
        extrapolate: 'clamp',
      })
    : 0;
  const imageScale = scrollOffset
    ? scrollOffset.interpolate({
        inputRange: [-100, 0],
        outputRange: [1.18, 1],
        extrapolate: 'clamp',
      })
    : 1;
  const contentOpacity = scrollOffset
    ? scrollOffset.interpolate({
        inputRange: [0, Math.max(height * 0.28, 60)],
        outputRange: [1, 0],
        extrapolate: 'clamp',
      })
    : 1;

  return (
    <View
      style={[
        styles.photoHeader,
        {
          height,
          marginTop: -Spacing.medium,
          marginLeft: -Spacing.medium,
          marginRight: -Spacing.medium,
          paddingTop: Spacing.two,
          paddingLeft: Spacing.medium,
          paddingRight: Spacing.medium,
        },
        style,
      ]}
    >
      <Animated.View
        style={[
          styles.photoHeaderImage,
          {
            transform: [
              { translateY: imageTranslateY },
              { scale: imageScale },
            ],
          },
        ]}
      >
        <DestinationImage
          accessibilityLabel={imageLabel}
          source={imageSource ?? undefined}
          style={styles.photoHeaderImage}
          variant={imageVariant}
        />
      </Animated.View>
      <View
        pointerEvents="none"
        style={[styles.photoHeaderScrim, { backgroundColor: theme.imageScrim }]}
      />
      <Animated.View
        style={[
          styles.photoHeaderContent,
          { opacity: contentOpacity },
        ]}
      >
        <View style={styles.photoHeaderRow}>
          {onBack ? (
            <IconButton
              icon={(
                <SymbolView
                  name={{ ios: 'arrow.left', android: 'arrow_back', web: 'arrow_back' }}
                  size={20}
                  tintColor={theme.onImage}
                />
              )}
              accessibilityLabel={backLabel}
              onPress={onBack}
              style={[
                styles.headerBackButton,
                styles.photoHeaderBackButton,
                {
                  backgroundColor: 'rgba(255, 255, 255, 0.14)',
                  borderColor: 'rgba(255, 255, 255, 0.3)',
                },
              ]}
            />
          ) : null}
          {title || subtitle ? (
            <View style={styles.photoHeaderCopy}>
              {title ? (
                <Text
                  accessibilityRole="header"
                  numberOfLines={2}
                  style={[Typography.headline, { color: theme.onImage }]}
                >
                  {title}
                </Text>
              ) : null}
              {subtitle ? (
                <Text
                  style={[
                    Typography.bodySmall,
                    { color: theme.onImage, marginTop: Spacing.one, opacity: 0.9 },
                  ]}
                >
                  {subtitle}
                </Text>
              ) : null}
            </View>
          ) : null}
          {rightAction ? <View style={styles.headerAction}>{rightAction}</View> : null}
        </View>
        {children}
      </Animated.View>
    </View>
  );
}

export function ScreenHeader({
  title,
  subtitle,
  onBack,
  backLabel = 'Go back',
  rightAction,
  style,
}: ScreenHeaderProps) {
  const theme = useTheme();

  return (
    <View style={[styles.header, { backgroundColor: theme.header }, style]}>
      {onBack ? (
        <IconButton
          icon={
            <SymbolView
              name={{ ios: 'arrow.left', android: 'arrow_back', web: 'arrow_back' }}
              size={20}
              tintColor={theme.onImage}
            />
          }
          accessibilityLabel={backLabel}
          onPress={onBack}
          style={[
            styles.headerBackButton,
            {
              backgroundColor: 'rgba(255, 255, 255, 0.12)',
              borderColor: 'rgba(255, 255, 255, 0.24)',
            },
          ]}
        />
      ) : null}
      <View style={styles.headerCopy}>
        <Text accessibilityRole="header" numberOfLines={2} style={[Typography.headline, { color: theme.onImage }]}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={[Typography.bodySmall, { color: theme.onImage, marginTop: Spacing.one, opacity: 0.82 }]}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {rightAction ? <View style={styles.headerAction}>{rightAction}</View> : null}
    </View>
  );
}

type ActionButtonProps = {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  leadingIcon?: ReactNode;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
};

type PrimaryButtonProps = ActionButtonProps & {
  tone?: 'primary' | 'danger';
};

function ActionButton({
  title,
  onPress,
  disabled = false,
  loading = false,
  leadingIcon,
  accessibilityLabel,
  accessibilityHint,
  style,
  textStyle,
  appearance,
}: ActionButtonProps & { appearance: 'primary' | 'secondary' | 'danger' }) {
  const theme = useTheme();
  const unavailable = disabled || loading;
  const primary = appearance === 'primary';
  const danger = appearance === 'danger';
  const backgroundColor = unavailable
    ? theme.disabledSurface
    : danger
      ? theme.danger
      : primary
        ? theme.primary
        : theme.surface;
  const foregroundColor = unavailable
    ? theme.disabledText
    : danger
      ? theme.onDanger
      : primary
        ? theme.onPrimary
        : theme.primary;

  return (
    <Pressable
      accessibilityHint={accessibilityHint}
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityRole="button"
      accessibilityState={{ busy: loading, disabled: unavailable }}
      disabled={unavailable}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor,
          borderColor: primary || danger ? backgroundColor : theme.borderStrong,
          borderWidth: primary || danger ? 0 : 1,
        },
        pressed && !unavailable && styles.pressed,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={foregroundColor} size="small" />
      ) : leadingIcon ? (
        <View accessible={false} style={styles.buttonIcon}>{leadingIcon}</View>
      ) : null}
      <Text numberOfLines={1} style={[Typography.label, { color: foregroundColor }, textStyle]}>
        {title}
      </Text>
    </Pressable>
  );
}

export function PrimaryButton(props: PrimaryButtonProps) {
  return <ActionButton {...props} appearance={props.tone === 'danger' ? 'danger' : 'primary'} />;
}

export function SecondaryButton(props: ActionButtonProps) {
  return <ActionButton {...props} appearance="secondary" />;
}

export type IconButtonProps = {
  icon: ReactNode;
  accessibilityLabel: string;
  onPress: NonNullable<PressableProps['onPress']>;
  disabled?: boolean;
  variant?: 'surface' | 'primary' | 'ghost';
  size?: 'small' | 'medium' | 'large';
  style?: StyleProp<ViewStyle>;
};

export function IconButton({
  icon,
  accessibilityLabel,
  onPress,
  disabled = false,
  variant = 'surface',
  size = 'medium',
  style,
}: IconButtonProps) {
  const theme = useTheme();
  const backgroundColor =
    variant === 'primary'
      ? theme.primary
      : variant === 'surface'
        ? theme.surface
        : 'transparent';

  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.iconButton,
        styles[`iconButton_${size}`],
        {
          backgroundColor: disabled ? theme.disabledSurface : backgroundColor,
          borderColor: variant === 'surface' ? theme.border : 'transparent',
        },
        pressed &&
          !disabled && {
            backgroundColor:
              variant === 'primary' ? theme.primaryPressed : theme.backgroundSelected,
          },
        pressed && !disabled && styles.pressed,
        style,
      ]}
    >
      <View accessible={false}>{icon}</View>
    </Pressable>
  );
}

export type TextInputFieldProps = NativeTextInputProps & {
  label?: string;
  hint?: string;
  error?: string;
  leadingElement?: ReactNode;
  trailingElement?: ReactNode;
  containerStyle?: StyleProp<ViewStyle>;
};

export const TextInput = forwardRef<ComponentRef<typeof NativeTextInput>, TextInputFieldProps>(
  function TextInputField(
    {
      label,
      hint,
      error,
      leadingElement,
      trailingElement,
      containerStyle,
      style,
      editable = true,
      accessibilityLabel,
      onFocus,
      onBlur,
      placeholderTextColor,
      ...inputProps
    },
    ref,
  ) {
    const theme = useTheme();
    const [focused, setFocused] = useState(false);

    return (
      <View style={containerStyle}>
        {label ? (
          <Text style={[Typography.label, { color: theme.text, marginBottom: Spacing.two }]}>
            {label}
          </Text>
        ) : null}
        <View
          style={[
            styles.inputShell,
            {
              backgroundColor: editable ? theme.inputBackground : theme.disabledSurface,
              borderColor: error ? theme.danger : focused ? theme.primary : theme.borderStrong,
            },
            focused && !error && styles.inputFocused,
          ]}
        >
          {leadingElement ? (
            <View accessible={false} style={styles.inputElement}>{leadingElement}</View>
          ) : null}
          <NativeTextInput
            {...inputProps}
            ref={ref}
            accessibilityLabel={accessibilityLabel ?? label}
            editable={editable}
            onBlur={(event) => {
              setFocused(false);
              onBlur?.(event);
            }}
            onFocus={(event) => {
              setFocused(true);
              onFocus?.(event);
            }}
            placeholderTextColor={placeholderTextColor ?? theme.textMuted}
            style={[styles.input, { color: editable ? theme.text : theme.textSecondary }, style]}
          />
          {trailingElement ? (
            <View accessible={false} style={styles.inputElement}>{trailingElement}</View>
          ) : null}
        </View>
        {error ? (
          <Text accessibilityLiveRegion="polite" style={[Typography.bodySmall, { color: theme.danger, marginTop: Spacing.two }]}>
            {error}
          </Text>
        ) : hint ? (
          <Text style={[Typography.bodySmall, { color: theme.textSecondary, marginTop: Spacing.two }]}>
            {hint}
          </Text>
        ) : null}
      </View>
    );
  },
);

export type SearchInputProps = NativeTextInputProps & {
  onSearch?: () => void;
  searchLabel?: string;
  containerStyle?: StyleProp<ViewStyle>;
};

export function SearchInput({
  onSearch,
  searchLabel = 'Search',
  containerStyle,
  style,
  placeholder = 'Search destinations',
  accessibilityLabel = 'Search',
  onSubmitEditing,
  ...inputProps
}: SearchInputProps) {
  const theme = useTheme();

  return (
    <View
      style={[
        styles.searchInputContainer,
        { backgroundColor: theme.surface, borderColor: theme.border },
        containerStyle,
      ]}
    >
      <TextInput
        {...inputProps}
        accessibilityLabel={accessibilityLabel}
        onSubmitEditing={onSubmitEditing ?? (onSearch ? () => onSearch() : undefined)}
        placeholder={placeholder}
        returnKeyType={inputProps.returnKeyType ?? 'search'}
        leadingElement={
          <SymbolView
            name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }}
            size={19}
            tintColor={theme.textSecondary}
          />
        }
        style={[styles.searchText, { color: theme.text }, style]}
        containerStyle={styles.searchField}
      />
      {onSearch ? (
        <Pressable
          accessibilityLabel={searchLabel}
          accessibilityRole="button"
          onPress={onSearch}
          style={({ pressed }) => [
            styles.searchAction,
            { backgroundColor: theme.primary },
            pressed && styles.pressed,
          ]}
        >
          <Text style={[Typography.label, { color: theme.onPrimary }]}>{searchLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export type CardProps = PropsWithChildren<
  Omit<ViewProps, 'style'> & {
    style?: StyleProp<ViewStyle>;
    variant?: 'standard' | 'raised' | 'outlined';
  }
>;

export function Card({ children, style, variant = 'standard', ...viewProps }: CardProps) {
  const theme = useTheme();
  const elevated = variant === 'raised';

  return (
    <View
      {...viewProps}
      style={[
        styles.card,
        {
          backgroundColor: elevated ? theme.surfaceElevated : theme.surface,
          borderColor: theme.border,
        },
        elevated ? [Elevation.card, { shadowColor: theme.shadow }] : Elevation.none,
        variant === 'outlined' && { backgroundColor: 'transparent' },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export type ChipProps = {
  label: string;
  selected?: boolean;
  disabled?: boolean;
  onPress?: () => void;
  leadingIcon?: ReactNode;
  style?: StyleProp<ViewStyle>;
};

export function Chip({
  label,
  selected = false,
  disabled = false,
  onPress,
  leadingIcon,
  style,
}: ChipProps) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityState={{ disabled, selected }}
      disabled={disabled || !onPress}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: selected ? theme.primary : theme.surface,
          borderColor: selected ? theme.primary : theme.border,
        },
        disabled && { backgroundColor: theme.disabledSurface },
        pressed && !disabled && styles.pressed,
        style,
      ]}
    >
      {leadingIcon ? <View accessible={false}>{leadingIcon}</View> : null}
      <Text
        style={[
          Typography.label,
          { color: disabled ? theme.disabledText : selected ? theme.onPrimary : theme.textSecondary },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export type StatusTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'brand';

function getStatusColors(theme: Theme, tone: StatusTone) {
  switch (tone) {
    case 'success':
      return { color: theme.onSuccessSurface, backgroundColor: theme.successSurface };
    case 'warning':
      return { color: theme.onWarningSurface, backgroundColor: theme.warningSurface };
    case 'danger':
      return { color: theme.onDangerSurface, backgroundColor: theme.dangerSurface };
    case 'info':
      return { color: theme.onInfoSurface, backgroundColor: theme.infoSurface };
    case 'brand':
      return { color: theme.primary, backgroundColor: theme.backgroundSelected };
    case 'neutral':
    default:
      return { color: theme.onNeutralSurface, backgroundColor: theme.neutralSurface };
  }
}

export function StatusBadge({
  label,
  tone = 'neutral',
  style,
}: {
  label: string;
  tone?: StatusTone;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  const colors = getStatusColors(theme, tone);

  return (
    <View style={[styles.statusBadge, colors, style]}>
      <Text style={[Typography.caption, styles.statusText, { color: colors.color }]}>{label}</Text>
    </View>
  );
}

export type SectionHeadingProps = {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  style?: StyleProp<ViewStyle>;
};

export function SectionHeading({ title, subtitle, action, style }: SectionHeadingProps) {
  const theme = useTheme();

  return (
    <View style={[styles.sectionHeading, style]}>
      <View style={styles.sectionCopy}>
        <Text
          accessibilityRole="header"
          style={[Typography.title, { color: theme.text, fontSize: 22, lineHeight: 28 }]}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text style={[Typography.bodySmall, { color: theme.textSecondary, marginTop: Spacing.one }]}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {action ? <View>{action}</View> : null}
    </View>
  );
}

export function LoadingState({
  label = 'Loading',
  fullScreen = false,
  style,
}: {
  label?: string;
  fullScreen?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();

  return (
    <View
      accessibilityLiveRegion="polite"
      style={[styles.feedbackState, fullScreen && styles.feedbackFullScreen, style]}
    >
      <ActivityIndicator accessibilityLabel={label} color={theme.primary} size="small" />
      <Text style={[Typography.bodySmall, { color: theme.textSecondary }]}>{label}</Text>
    </View>
  );
}

export type EmptyStateProps = {
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: ReactNode;
  style?: StyleProp<ViewStyle>;
};

export function EmptyState({
  title,
  message,
  actionLabel,
  onAction,
  icon,
  style,
}: EmptyStateProps) {
  const theme = useTheme();

  return (
    <View
      style={[
        styles.feedbackState,
        styles.emptyState,
        { backgroundColor: theme.surface, borderColor: theme.border },
        style,
      ]}
    >
      {icon ? <View accessible={false} style={styles.emptyIcon}>{icon}</View> : null}
      <Text accessibilityRole="header" style={[Typography.title, { color: theme.text, textAlign: 'center' }]}>
        {title}
      </Text>
      <Text style={[Typography.bodySmall, { color: theme.textSecondary, textAlign: 'center' }]}>
        {message}
      </Text>
      {actionLabel && onAction ? (
        <PrimaryButton title={actionLabel} onPress={onAction} style={styles.feedbackAction} />
      ) : null}
    </View>
  );
}

export type ErrorStateProps = {
  title?: string;
  message: string;
  retryLabel?: string;
  onRetry?: () => void;
  style?: StyleProp<ViewStyle>;
};

export function ErrorState({
  title = 'Something went wrong',
  message,
  retryLabel = 'Try again',
  onRetry,
  style,
}: ErrorStateProps) {
  const theme = useTheme();

  return (
    <View
      style={[
        styles.feedbackState,
        styles.errorState,
        { backgroundColor: theme.surface, borderColor: theme.dangerSurface },
        style,
      ]}
    >
      <Text accessibilityRole="header" style={[Typography.title, { color: theme.danger, textAlign: 'center' }]}>
        {title}
      </Text>
      <Text accessibilityLiveRegion="polite" style={[Typography.bodySmall, { color: theme.textSecondary, textAlign: 'center' }]}>
        {message}
      </Text>
      {onRetry ? (
        <SecondaryButton title={retryLabel} onPress={onRetry} style={styles.feedbackAction} />
      ) : null}
    </View>
  );
}

export type ConfirmationDialogProps = {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

export function ConfirmationDialog({
  visible,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmationDialogProps) {
  const theme = useTheme();

  return (
    <Modal
      animationType="fade"
      onRequestClose={onCancel}
      transparent
      visible={visible}
    >
      <View style={[styles.dialogBackdrop, { backgroundColor: theme.overlay }]}>
        <View
          accessibilityViewIsModal
          style={[
            styles.dialog,
            {
              backgroundColor: theme.surfaceElevated,
              borderColor: theme.border,
              shadowColor: theme.shadow,
            },
            Elevation.floating,
          ]}
        >
          <Text accessibilityRole="header" style={[Typography.title, { color: theme.text }]}>
            {title}
          </Text>
          <Text style={[Typography.body, { color: theme.textSecondary, marginTop: Spacing.two }]}>
            {message}
          </Text>
          <View style={styles.dialogActions}>
            <SecondaryButton
              title={cancelLabel}
              onPress={onCancel}
              disabled={busy}
              style={styles.dialogButton}
            />
            <PrimaryButton
              title={confirmLabel}
              onPress={onConfirm}
              disabled={busy}
              loading={busy}
              tone={destructive ? 'danger' : 'primary'}
              style={styles.dialogButton}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  screenWithOverlay: {
    position: 'relative',
  },
  scrollContent: {
    flexGrow: 1,
  },
  collapsibleHeader: {
    alignItems: 'stretch',
    left: 0,
    paddingHorizontal: Spacing.medium,
    position: 'absolute',
    right: 0,
    zIndex: 10,
    elevation: 10,
  },
  collapsibleHeaderRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: Spacing.two,
    minHeight: 64,
  },
  collapsibleHeaderCopy: {
    flex: 1,
    justifyContent: 'center',
    minWidth: 0,
  },
  collapsibleHeaderSubtitle: {
    marginTop: 1,
    opacity: 0.8,
  },
  collapsibleHeaderButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    marginBottom: Spacing.three,
    marginHorizontal: -Spacing.medium,
    marginTop: -Spacing.medium,
    minHeight: 68,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.two,
    borderBottomLeftRadius: Radii.large,
    borderBottomRightRadius: Radii.large,
  },
  photoHeader: {
    justifyContent: 'flex-end',
    marginBottom: Spacing.three,
    overflow: 'hidden',
    position: 'relative',
  },
  photoHeaderImage: {
    ...StyleSheet.absoluteFill,
  },
  photoHeaderScrim: {
    ...StyleSheet.absoluteFill,
  },
  photoHeaderContent: {
    flex: 1,
    justifyContent: 'space-between',
    paddingBottom: Spacing.three,
    paddingTop: Spacing.two,
  },
  photoHeaderRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: Spacing.two,
  },
  photoHeaderCopy: {
    flex: 1,
    minWidth: 0,
  },
  photoHeaderBackButton: {
    borderWidth: 1,
  },
  headerCopy: {
    flex: 1,
    minWidth: 0,
  },
  headerAction: {
    flexShrink: 0,
  },
  headerBackButton: {
    flexShrink: 0,
  },
  button: {
    minHeight: 48,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
    borderRadius: Radii.control,
  },
  buttonIcon: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.82,
  },
  iconButton: {
    width: 48,
    height: 48,
    borderRadius: Radii.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  iconButton_small: {
    width: 44,
    height: 44,
  },
  iconButton_medium: {
    width: 48,
    height: 48,
  },
  iconButton_large: {
    width: 56,
    height: 56,
  },
  inputShell: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: Radii.control,
    paddingHorizontal: Spacing.three,
  },
  inputFocused: {
    borderWidth: 2,
  },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 48,
    paddingVertical: Spacing.two,
    fontSize: Typography.body.fontSize,
    lineHeight: Typography.body.lineHeight,
  },
  inputElement: {
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.two,
  },
  searchInputContainer: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: Radii.card,
    padding: Spacing.one,
  },
  searchField: {
    flex: 1,
    minWidth: 0,
  },
  searchText: {
    paddingVertical: Spacing.two,
  },
  searchAction: {
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Spacing.three,
    borderRadius: Radii.control,
    marginLeft: Spacing.one,
  },
  card: {
    borderWidth: 1,
    borderRadius: Radii.card,
    padding: Spacing.three,
  },
  chip: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    borderWidth: 1,
    borderRadius: Radii.pill,
  },
  statusBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
    borderRadius: Radii.pill,
  },
  statusText: {
    textTransform: 'capitalize',
  },
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
    marginBottom: Spacing.three,
  },
  sectionCopy: {
    flex: 1,
    minWidth: 0,
  },
  feedbackState: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    padding: Spacing.four,
  },
  feedbackFullScreen: {
    flex: 1,
  },
  emptyState: {
    borderWidth: 1,
    borderRadius: Radii.hero,
  },
  emptyIcon: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.one,
  },
  errorState: {
    borderWidth: 1,
    borderRadius: Radii.card,
  },
  feedbackAction: {
    alignSelf: 'stretch',
    marginTop: Spacing.two,
  },
  dialogBackdrop: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
  },
  dialog: {
    width: '100%',
    maxWidth: 440,
    borderWidth: 1,
    borderRadius: Radii.hero,
    padding: Spacing.four,
  },
  dialogActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: Spacing.two,
    marginTop: Spacing.four,
  },
  dialogButton: {
    flex: 1,
  },
});
