import type { CSSProperties } from 'react';
import { Text, View } from 'react-native';

import type { DatePickerFieldProps } from '@/components/date-picker-field.types';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export default function DatePickerField({
  label,
  value,
  onChange,
  minimumDate,
}: DatePickerFieldProps) {
  const theme = useTheme();
  const inputStyle: CSSProperties = {
    backgroundColor: theme.inputBackground,
    border: `1px solid ${theme.borderStrong}`,
    borderRadius: Radii.control,
    boxSizing: 'border-box',
    color: theme.text,
    fontFamily: 'inherit',
    fontSize: 16,
    minHeight: 52,
    padding: `0 ${Spacing.three}px`,
    width: '100%',
  };

  return (
    <View style={{ gap: Spacing.two }}>
      <Text style={{ ...Typography.label, color: theme.text }}>{label}</Text>
      <input
        aria-label={label}
        min={minimumDate}
        onChange={(event) => onChange(event.currentTarget.value)}
        style={inputStyle}
        type="date"
        value={value}
      />
    </View>
  );
}
