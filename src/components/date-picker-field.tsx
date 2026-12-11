import DateTimePicker, {
  DateTimePickerAndroid,
} from '@react-native-community/datetimepicker';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { DatePickerFieldProps } from '@/components/date-picker-field.types';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { formatDate } from '@/data/travelData';
import { useTheme } from '@/hooks/use-theme';

function parseDate(value: string | undefined): Date | undefined {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day, 12);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return undefined;
  }
  return date;
}

function formatInputDate(date: Date): string {
  const year = String(date.getFullYear()).padStart(4, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getPickerValue(value: string, minimumDate?: string): Date {
  const selectedDate = parseDate(value) ?? new Date();
  const minDate = parseDate(minimumDate);
  return minDate && selectedDate < minDate ? minDate : selectedDate;
}

export default function DatePickerField({
  label,
  value,
  onChange,
  minimumDate,
}: DatePickerFieldProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [iosPickerVisible, setIosPickerVisible] = useState(false);
  const [draftDate, setDraftDate] = useState(() =>
    getPickerValue(value, minimumDate),
  );
  const pickerValue = getPickerValue(value, minimumDate);
  const minimumDateValue = parseDate(minimumDate);
  const styles = createStyles(theme, insets.bottom);

  const openPicker = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: pickerValue,
        mode: 'date',
        display: 'default',
        minimumDate: minimumDateValue,
        onValueChange: (_event, selectedDate) => {
          onChange(formatInputDate(selectedDate));
        },
      });
      return;
    }

    setDraftDate(pickerValue);
    setIosPickerVisible(true);
  };

  return (
    <>
      <View style={styles.fieldGroup}>
        <Text style={styles.label}>{label}</Text>
        <Pressable
          accessibilityLabel={`${label}: ${value ? formatDate(value) : 'Choose date'}`}
          accessibilityRole="button"
          onPress={openPicker}
          style={({ pressed }) => [
            styles.field,
            pressed && styles.fieldPressed,
          ]}
        >
          <Text
            numberOfLines={1}
            style={[styles.value, !value && styles.placeholder]}
          >
            {value ? formatDate(value) : 'Choose date'}
          </Text>
          <SymbolView
            name={{ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }}
            size={20}
            tintColor={theme.primary}
          />
        </Pressable>
      </View>

      {Platform.OS === 'ios' ? (
        <Modal
          animationType="slide"
          onRequestClose={() => setIosPickerVisible(false)}
          transparent
          visible={iosPickerVisible}
        >
          <View style={styles.modalBackdrop}>
            <Pressable
              accessibilityLabel="Close date picker"
              accessibilityRole="button"
              onPress={() => setIosPickerVisible(false)}
              style={StyleSheet.absoluteFill}
            />
            <View style={styles.pickerSheet}>
              <View style={styles.pickerHeader}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setIosPickerVisible(false)}
                  style={styles.pickerAction}
                >
                  <Text style={styles.cancelText}>Cancel</Text>
                </Pressable>
                <Text style={styles.pickerTitle}>{label}</Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    onChange(formatInputDate(draftDate));
                    setIosPickerVisible(false);
                  }}
                  style={styles.pickerAction}
                >
                  <Text style={styles.doneText}>Done</Text>
                </Pressable>
              </View>
              <DateTimePicker
                display="spinner"
                mode="date"
                minimumDate={minimumDateValue}
                onValueChange={(_event, selectedDate) => setDraftDate(selectedDate)}
                textColor={theme.text}
                value={draftDate}
              />
            </View>
          </View>
        </Modal>
      ) : null}
    </>
  );
}

function createStyles(
  theme: ReturnType<typeof useTheme>,
  bottomInset: number,
) {
  return StyleSheet.create({
    fieldGroup: {
      gap: Spacing.two,
    },
    label: {
      ...Typography.label,
      color: theme.text,
    },
    field: {
      alignItems: 'center',
      backgroundColor: theme.inputBackground,
      borderColor: theme.borderStrong,
      borderRadius: Radii.control,
      borderWidth: 1,
      flexDirection: 'row',
      gap: Spacing.two,
      justifyContent: 'space-between',
      minHeight: 52,
      paddingHorizontal: Spacing.three,
    },
    fieldPressed: {
      backgroundColor: theme.backgroundSelected,
    },
    value: {
      ...Typography.body,
      color: theme.text,
      flex: 1,
    },
    placeholder: {
      color: theme.textMuted,
    },
    modalBackdrop: {
      backgroundColor: theme.overlay,
      flex: 1,
      justifyContent: 'flex-end',
    },
    pickerSheet: {
      backgroundColor: theme.surface,
      borderTopLeftRadius: Radii.large,
      borderTopRightRadius: Radii.large,
      paddingBottom: Math.max(bottomInset, Spacing.three),
      paddingHorizontal: Spacing.medium,
      paddingTop: Spacing.two,
    },
    pickerHeader: {
      alignItems: 'center',
      flexDirection: 'row',
      justifyContent: 'space-between',
      minHeight: 48,
    },
    pickerAction: {
      minWidth: 64,
      paddingVertical: Spacing.two,
    },
    pickerTitle: {
      ...Typography.label,
      color: theme.text,
    },
    cancelText: {
      ...Typography.bodySmall,
      color: theme.textSecondary,
    },
    doneText: {
      ...Typography.label,
      color: theme.primary,
      textAlign: 'right',
    },
  });
}
