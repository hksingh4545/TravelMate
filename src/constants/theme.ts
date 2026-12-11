/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://unistyl.es/), etc.
 */

import '@/global.css';

import { Platform, type TextStyle, type ViewStyle } from 'react-native';

export const Colors = {
  light: {
    text: '#172B3A',
    header: '#172B3A',
    background: '#F6F3EC',
    backgroundElement: '#FFFFFF',
    backgroundSelected: '#EDEAE2',
    textSecondary: '#687681',
    textMuted: '#7D8991',
    surface: '#FFFFFF',
    surfaceElevated: '#FFFFFF',
    border: '#E5E0D6',
    borderStrong: '#CEC7B9',
    divider: '#E5E0D6',
    primary: '#2675A6',
    primaryPressed: '#1E628C',
    onPrimary: '#FFFFFF',
    imageScrim: 'rgba(16, 28, 39, 0.64)',
    onImage: '#FFFFFF',
    accent: '#2675A6',
    accentSurface: '#E1EEF5',
    inputBackground: '#FFFFFF',
    disabledSurface: '#EDEAE2',
    disabledText: '#818C94',
    success: '#34785D',
    successSurface: '#E7F2EB',
    onSuccessSurface: '#245A43',
    warning: '#9A5E25',
    warningSurface: '#F8EDDD',
    onWarningSurface: '#724515',
    danger: '#B6534D',
    dangerPressed: '#963E39',
    onDanger: '#FFFFFF',
    dangerSurface: '#F9E9E7',
    onDangerSurface: '#843D38',
    info: '#426D85',
    infoSurface: '#E8F0F4',
    onInfoSurface: '#34586D',
    neutralSurface: '#EDEAE2',
    onNeutralSurface: '#505D67',
    shadow: '#172B3A',
    overlay: 'rgba(16, 28, 39, 0.48)',
  },
  dark: {
    text: '#F3F5F6',
    header: '#192A38',
    background: '#101C27',
    backgroundElement: '#192A38',
    backgroundSelected: '#223443',
    textSecondary: '#AAB8C3',
    textMuted: '#91A0AC',
    surface: '#192A38',
    surfaceElevated: '#203444',
    border: '#344554',
    borderStrong: '#4A5E6E',
    divider: '#344554',
    primary: '#55A9D1',
    primaryPressed: '#72BCDF',
    onPrimary: '#101C27',
    imageScrim: 'rgba(0, 0, 0, 0.64)',
    onImage: '#FFFFFF',
    accent: '#55A9D1',
    accentSurface: '#223443',
    inputBackground: '#192A38',
    disabledSurface: '#263744',
    disabledText: '#91A0AC',
    success: '#82C5A3',
    successSurface: '#203A2E',
    onSuccessSurface: '#A5D7BB',
    warning: '#E5B273',
    warningSurface: '#3C3020',
    onWarningSurface: '#F0CB98',
    danger: '#E28D83',
    dangerPressed: '#F0AAA1',
    onDanger: '#301715',
    dangerSurface: '#3E2523',
    onDangerSurface: '#F0B0A8',
    info: '#8DBAD0',
    infoSurface: '#203440',
    onInfoSurface: '#B2D3E2',
    neutralSurface: '#2A3B47',
    onNeutralSurface: '#C4D0D9',
    shadow: '#000000',
    overlay: 'rgba(0, 0, 0, 0.64)',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Typography = {
  display: {
    fontFamily: Fonts?.sans ?? 'sans-serif',
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  headline: {
    fontFamily: Fonts?.sans ?? 'sans-serif',
    fontSize: 26,
    lineHeight: 32,
    fontWeight: '600',
    letterSpacing: -0.25,
  },
  title: {
    fontFamily: Fonts?.sans ?? 'sans-serif',
    fontSize: 18,
    lineHeight: 26,
    fontWeight: '600',
  },
  body: {
    fontFamily: Fonts?.sans ?? 'sans-serif',
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '400',
  },
  bodySmall: {
    fontFamily: Fonts?.sans ?? 'sans-serif',
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '400',
  },
  label: {
    fontFamily: Fonts?.sans ?? 'sans-serif',
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '600',
  },
  caption: {
    fontFamily: Fonts?.sans ?? 'sans-serif',
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '500',
  },
} satisfies Record<string, TextStyle>;

export const Spacing = {
  none: 0,
  half: 2,
  one: 4,
  two: 8,
  small: 12,
  three: 16,
  medium: 20,
  four: 24,
  five: 32,
  large: 40,
  xlarge: 48,
  six: 64,
} as const;

export const Radii = {
  small: 8,
  control: 12,
  card: 20,
  large: 20,
  hero: 24,
  pill: 999,
} as const;

export const Elevation: Record<'none' | 'card' | 'floating', ViewStyle> = {
  none: {
    elevation: 0,
    shadowOpacity: 0,
    shadowRadius: 0,
    shadowOffset: { width: 0, height: 0 },
  },
  card: {
    elevation: 2,
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
  },
  floating: {
    elevation: 8,
    shadowOpacity: 0.14,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
  },
};

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
