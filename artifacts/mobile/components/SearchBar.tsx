import React from 'react';
import { View, Text, TextInput, StyleSheet, Platform, type StyleProp, type ViewStyle } from 'react-native';
import { BuscarIcon } from '@/components/icons/NothaIcons';
import { fonts, fontSize, radii, type AppPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/ThemeContext';

interface Props {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  style?: StyleProp<ViewStyle>;
}

export function SearchBar({ value, onChangeText, placeholder = 'Buscar', style }: Props) {
  const { colors: C } = useTheme();
  const s = useThemedStyles(makeStyles);
  return (
    <View style={[s.wrap, style]}>
      <View style={s.iconWrap}>
        <BuscarIcon size={18} color={C.inkFaint} strokeWidth={2} />
      </View>
      <View style={s.inputWrap}>
        {value.length === 0 && (
          <View style={s.placeholderWrap} pointerEvents="none">
            <Text style={s.placeholderText} numberOfLines={1} ellipsizeMode="tail">
              {placeholder}
            </Text>
          </View>
        )}
        <TextInput
          style={s.input}
          selectionColor={C.ink}
          value={value}
          onChangeText={onChangeText}
          multiline={false}
          accessibilityLabel={placeholder}
        />
      </View>
    </View>
  );
}

const makeStyles = (C: AppPalette) => StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 46,
    paddingHorizontal: 16,
    borderRadius: radii.full,
    backgroundColor: C.inputBg,
    borderWidth: 1,
    borderColor: C.line,
    overflow: 'hidden',
  },
  iconWrap: {
    width: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  inputWrap: {
    flex: 1,
    minWidth: 0,
    height: '100%',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  placeholderWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
  },
  placeholderText: {
    fontSize: fontSize.md,
    color: C.inkFaint,
    fontFamily: fonts.regular,
    includeFontPadding: false,
  },
  input: {
    width: '100%',
    height: '100%',
    fontSize: fontSize.md,
    color: C.ink,
    fontFamily: fonts.regular,
    paddingVertical: 0,
    margin: 0,
    includeFontPadding: false,
    textAlignVertical: 'center',
    outlineWidth: 0,
    ...(Platform.OS === 'web'
      ? {
          overflow: 'hidden',
          whiteSpace: 'nowrap',
          textOverflow: 'ellipsis',
        }
      : null),
  } as any,
});
