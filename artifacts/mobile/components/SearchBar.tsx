import React from 'react';
import { View, TextInput, StyleSheet, Platform, type StyleProp, type ViewStyle } from 'react-native';
import { Search } from 'lucide-react-native';
import { palette as C, fonts, fontSize, radii } from '@/constants/theme';

interface Props {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  style?: StyleProp<ViewStyle>;
}

export function SearchBar({ value, onChangeText, placeholder = 'Buscar', style }: Props) {
  return (
    <View style={[s.wrap, style]}>
      <View style={s.iconWrap}>
        <Search size={18} color={C.inkFaint} strokeWidth={2} />
      </View>
      <TextInput
        style={s.input}
        placeholder={placeholder}
        placeholderTextColor={C.inkFaint}
        selectionColor={C.ink}
        value={value}
        onChangeText={onChangeText}
        multiline={false}
        numberOfLines={1}
      />
    </View>
  );
}

const s = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 46,
    paddingHorizontal: 16,
    borderRadius: radii.full,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.line,
  },
  iconWrap: {
    width: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  input: {
    flex: 1,
    minWidth: 0,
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
