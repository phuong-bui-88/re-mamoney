import React, { useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@react-native-vector-icons/ionicons';
import { C } from '@theme/index';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

export interface SelectOption<T extends string> {
  value: T;
  label: string;
  icon?: string;
  color?: string;
}

interface SelectFieldProps<T extends string> {
  value: T;
  options: SelectOption<T>[];
  onChange: (value: T) => void;
  /** Title of the list that opens. */
  title: string;
  testID: string;
  /** Icon-only trigger, for tight rows. */
  compact?: boolean;
  disabled?: boolean;
}

/** A field showing the current choice; tapping it opens a list to pick another one. */
export default function SelectField<T extends string>({
  value,
  options,
  onChange,
  title,
  testID,
  compact = false,
  disabled = false,
}: SelectFieldProps<T>): React.ReactElement {
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value) ?? options[0];

  const icon = current?.icon ? (
    <Ionicons
      name={current.icon as IconName}
      size={compact ? 16 : 18}
      color={current.color ?? C.textMedium}
    />
  ) : null;

  return (
    <>
      <TouchableOpacity
        testID={testID}
        onPress={() => setOpen(true)}
        disabled={disabled}
        activeOpacity={0.7}
        style={[
          compact ? styles.compactTrigger : styles.trigger,
          compact && current?.color ? { borderColor: current.color } : null,
        ]}
        accessibilityRole="button"
        accessibilityLabel={`${title}: ${current?.label ?? ''}`}
      >
        {icon}
        {!compact && (
          <Text style={styles.triggerText} numberOfLines={1}>
            {current?.label}
          </Text>
        )}
        <Ionicons name="chevron-down" size={compact ? 12 : 16} color={C.textLight} />
      </TouchableOpacity>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <TouchableOpacity
          style={styles.overlay}
          onPress={() => setOpen(false)}
          activeOpacity={1}
          testID={`${testID}-overlay`}
        >
          <View style={styles.list} testID={`${testID}-list`}>
            <Text style={styles.title}>{title}</Text>
            <ScrollView>
              {options.map((o) => {
                const selected = o.value === value;
                return (
                  <TouchableOpacity
                    key={o.value}
                    testID={`${testID}-option-${o.value}`}
                    style={[styles.item, selected && styles.itemActive]}
                    onPress={() => {
                      onChange(o.value);
                      setOpen(false);
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                  >
                    <View style={styles.itemLeft}>
                      {o.icon && (
                        <Ionicons
                          name={o.icon as IconName}
                          size={18}
                          color={o.color ?? C.textMedium}
                        />
                      )}
                      <Text style={styles.itemText}>{o.label}</Text>
                    </View>
                    {selected && <Ionicons name="checkmark" size={20} color={C.primary} />}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  compactTrigger: {
    alignItems: 'center',
    borderColor: C.border,
    borderRadius: 10,
    borderWidth: 1.5,
    flexDirection: 'row',
    gap: 2,
    paddingHorizontal: 8,
    paddingVertical: 10,
  },
  item: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  itemActive: {
    backgroundColor: C.primaryLight,
  },
  itemLeft: {
    alignItems: 'center',
    flex: 1,
    flexDirection: 'row',
    gap: 10,
  },
  itemText: {
    color: C.textDark,
    flex: 1,
    fontSize: 15,
  },
  list: {
    backgroundColor: C.white,
    borderRadius: 14,
    maxHeight: '60%',
    paddingVertical: 16,
    width: '80%',
  },
  overlay: {
    alignItems: 'center',
    backgroundColor: C.textDark + '66',
    flex: 1,
    justifyContent: 'center',
  },
  title: {
    color: C.textDark,
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 12,
    textAlign: 'center',
  },
  trigger: {
    alignItems: 'center',
    backgroundColor: C.white,
    borderColor: C.border,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  triggerText: {
    color: C.textDark,
    flex: 1,
    fontSize: 15,
  },
});
