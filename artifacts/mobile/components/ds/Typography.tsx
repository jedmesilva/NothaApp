/**
 * Typography primitives — encode the recurring text patterns so each
 * screen doesn't redeclare them.
 *
 *  Eyebrow      — 12 / semibold / letterSpacing 0.3 (dark or light surface)
 *  BigValue     — SpaceGrotesk hero number (42 default, white on dark)
 *  SectionTitle — SpaceGrotesk 15 section header (used inside cards)
 *  PageTitle    — SpaceGrotesk 22-24 screen/tab header
 *  ScreenTitle  — SpaceGrotesk 18 back-button page header
 *  BodyText     — regular body copy with color variant
 *  DetailLabel  — 11.5 uppercase caption for field/section labels
 *                 ("Pagamento", "Propósito declarado", "Investimento" etc.)
 *                 No default marginBottom — each caller sets its own via style.
 */
import React from 'react';
import { Text, StyleSheet, TextStyle, StyleProp, TextProps as RNTextProps } from 'react-native';
import { palette as C, fontSize, fonts, spacing } from '@/constants/theme';

type TextProps = Omit<RNTextProps, 'style'> & {
  children: React.ReactNode;
  style?: StyleProp<TextStyle>;
};

// ---------------------------------------------------------------------------
// Eyebrow — tiny uppercase descriptor above a value
// ---------------------------------------------------------------------------
export function Eyebrow({
  children,
  context = 'light',
  style,
  ...rest
}: TextProps & { context?: 'light' | 'dark' }) {
  const color = context === 'dark' ? C.onDarkSoft : C.inkFaint;
  return <Text {...rest} style={[t.baseText, t.eyebrow, { color }, style]}>{children}</Text>;
}

// ---------------------------------------------------------------------------
// BigValue — large SpaceGrotesk number (hero)
// ---------------------------------------------------------------------------
export function BigValue({
  children,
  context = 'dark',
  size = 'hero',
  style,
  ...rest
}: TextProps & { context?: 'light' | 'dark'; size?: 'hero' | 'display' | 'mega' }) {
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

// ---------------------------------------------------------------------------
// SectionTitle — SpaceGrotesk card/section header
// ---------------------------------------------------------------------------
export function SectionTitle({ children, style, ...rest }: TextProps) {
  return <Text {...rest} style={[t.baseText, t.sectionTitle, style]}>{children}</Text>;
}

// ---------------------------------------------------------------------------
// PageTitle — screen-level tab header (larger)
// ---------------------------------------------------------------------------
export function PageTitle({
  children,
  size = 22,
  style,
  ...rest
}: TextProps & { size?: number }) {
  return <Text {...rest} style={[t.baseText, t.pageTitle, { fontSize: size }, style]}>{children}</Text>;
}

// ---------------------------------------------------------------------------
// ScreenTitle — used next to BackButton in sub-screens
// ---------------------------------------------------------------------------
export function ScreenTitle({ children, style, ...rest }: TextProps) {
  return <Text {...rest} style={[t.baseText, t.screenTitle, style]}>{children}</Text>;
}

// ---------------------------------------------------------------------------
// BodyText — body copy with optional color
// ---------------------------------------------------------------------------
export function BodyText({
  children,
  color = C.inkSoft,
  size,
  style,
  ...rest
}: TextProps & { color?: string; size?: number }) {
  return (
    <Text {...rest} style={[t.baseText, t.body, { color, fontSize: size ?? fontSize['base+'] }, style]}>
      {children}
    </Text>
  );
}

// ---------------------------------------------------------------------------
// DetailLabel — xs uppercase caption for field/section labels
// ---------------------------------------------------------------------------
export function DetailLabel({ children, style, ...rest }: TextProps) {
  return <Text {...rest} style={[t.baseText, t.detailLabel, style]}>{children}</Text>;
}

const t = StyleSheet.create({
  baseText: {
    includeFontPadding: false,
  },
  eyebrow: {
    fontSize: fontSize.sm,
    fontFamily: fonts.semibold,
    letterSpacing: 0.3,
    marginBottom: 10,
  },
  detailLabel: {
    fontSize: fontSize.xs,
    fontFamily: fonts.semibold,
    letterSpacing: 0.2,
    textTransform: 'uppercase',
    color: C.inkFaint,
    marginBottom: spacing[2], // DS standard: 8px between a section label and its content
  },
  bigValue: {
    fontFamily: fonts.display,
    letterSpacing: -1,
    lineHeight: 48,
  },
  sectionTitle: {
    fontFamily: fonts.display,
    fontSize: fontSize.lg,
    color: C.ink,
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
    letterSpacing: -0.2,
  },
  body: {
    fontFamily: fonts.regular,
  },
});
