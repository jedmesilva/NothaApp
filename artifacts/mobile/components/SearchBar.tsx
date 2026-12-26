import React from 'react';
import { View, TextInput, StyleSheet, ViewStyle } from 'react-native';
import { Search } from 'lucide-react-native';
import { palette as C, fonts, fontSize, radii } from '@/constants/theme';

interface Props {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  style?: ViewStyle;
}

export function SearchBar({ value, onChangeText, placeholder = 'Buscar', style }: Props) {
  return (
    <View style={[s.wrap, style]}>
      <Search size={18} color={C.inkFaint} strokeWidth={2} />
      <TextInput
        style={s.input}
        placeholder={placeholder}
        placeholderTextColor={C.inkFaint}
        value={value}
        onChangeText={onChangeText}
      />
    </View>
  );
}

const s = StyleSheet.create({
  wrap:  { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 46, paddingHorizontal: 18, borderRadius: radii.full, backgroundColor: C.card, borderWidth: 1, borderColor: C.line },
  input: { flex: 1, minWidth: 0, fontSize: fontSize.md, color: C.ink, fontFamily: fonts.regular, paddingVertical: 10, outlineWidth: 0 },
});
