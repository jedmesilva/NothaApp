/**
 * Typography primitives — dynamic light & dark theme colors.
 */
import React from 'react';
import { Text, StyleSheet, TextStyle, StyleProp, TextProps as RNTextProps } from 'react-native';
import { fontSize, fonts, spacing, type AppPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/ThemeContext';

type TextProps = Omit<RNTextProps, 'style'> & {
  children: React.ReactNode;
  style?: StyleProp<TextStyle>;
};

export function Eyebrow({
  children,
  context = 'light',
  style,
  ...rest
}: TextProps & { context?: 'light' | 'dark' }) {
  const { colors: C } = useTheme();
  const t = useThemedStyles(makeStyles);
  const color = context === 'dark' ? C.onDarkSoft : C.inkFaint;
  return <Text {...rest} style={[t.baseText, t.eyebrow, { color }, style]}>{children}</Text>;
}

export function BigValue({
  children,
  context = 'dark',
  size = 'hero',
  style,
  ...rest
}: TextProps & { context?: 'light' | 'dark'; size?: 'hero' | 'display' | 'mega' }) {
  const { colors: C } = useTheme();
  const t = useThemedStyles(makeStyles);
  const color = context === 'dark' ? '#fff' : C.ink;
  const fs = size === 'hero' ? fontSize.hero : size === 'display' ? fontSize.display : fontSize.mega;
  return (
    <Text
      minimumFontScale={0.72}
      {...rest}
      style={[t.baseText, t.bigValue, { color, fontSize: fs }, style]}
    >
      {children}
    </Text>
  );
}

export function SectionTitle({ children, style, ...rest }: TextProps) {
  const t = useThemedStyles(makeStyles);
  return <Text {...rest} style={[t.baseText, t.sectionTitle, style]}>{children}</Text>;
}

export function PageTitle({
  children,
  size = 22,
  style,
  ...rest
}: TextProps & { size?: number }) {
  const t = useThemedStyles(makeStyles);
  return <Text {...rest} style={[t.baseText, t.pageTitle, { fontSize: size }, style]}>{children}</Text>;
}

export function ScreenTitle({ children, style, ...rest }: TextProps) {
  const t = useThemedStyles(makeStyles);
  return <Text {...rest} style={[t.baseText, t.screenTitle, style]}>{children}</Text>;
}

export function BodyText({
  children,
  color,
  size,
  style,
  ...rest
}: TextProps & { color?: string; size?: number }) {
  const { colors: C } = useTheme();
  const t = useThemedStyles(makeStyles);
  return (
    <Text {...rest} style={[t.baseText, t.body, { color: color ?? C.inkSoft, fontSize: size ?? fontSize['base+'] }, style]}>
      {children}
    </Text>
  );
}

export function DetailLabel({ children, style, ...rest }: TextProps) {
  const t = useThemedStyles(makeStyles);
  return <Text {...rest} style={[t.baseText, t.detailLabel, style]}>{children}</Text>;
}

const makeStyles = (C: AppPalette) => StyleSheet.create({
  baseText: {
    includeFontPadding: false,
  },
  eyebrow: {
    fontSize: fontSize.base,
    fontFamily: fonts.medium,
    letterSpacing: 0,
    marginBottom: 8,
  },
  detailLabel: {
    fontSize: fontSize.xs,
    fontFamily: fonts.semibold,
    letterSpacing: 0.2,
    textTransform: 'uppercase',
    color: C.inkSoft,
    marginBottom: spacing[2],
  },
  bigValue: {
    fontFamily: fonts.display,
    letterSpacing: -1.1,
    lineHeight: 50,
  },
  sectionTitle: {
    fontFamily: fonts.display,
    fontSize: fontSize['3xl'],
    color: C.ink,
    letterSpacing: -0.4,
    marginBottom: 4,
  },
  pageTitle: {
    fontFamily: fonts.display,
    color: C.ink,
    letterSpacing: -0.4,
  },
  screenTitle: {
    fontFamily: fonts.display,
    fontSize: fontSize['3xl'],
    color: C.ink,
    letterSpacing: -0.3,
  },
  body: {
    fontFamily: fonts.regular,
  },
});
