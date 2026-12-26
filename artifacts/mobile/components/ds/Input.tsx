/**
 * Input primitives — flat, reusable form fields for the notha design system.
 *
 *  TextField     — standalone labeled input (default 'subtle' bg or 'card' white bg)
 *  PasswordField — TextField with built-in show/hide eye toggle
 *  InlineField   — compact label + borderless input for grouped card rows
 */
import React, { forwardRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  StyleProp,
  ViewStyle,
  TextStyle,
  TextInputProps,
} from 'react-native';
import { XCircle, Eye, EyeOff, type LucideIcon } from 'lucide-react-native';
import { palette as C, fonts, fontSize, radii, spacing } from '@/constants/theme';

export type TextFieldProps = Omit<TextInputProps, 'style'> & {
  label?: string;
  error?: string;
  hint?: string;
  /** 'subtle' = C.bg (inside white cards); 'card' = C.card (directly on C.bg) */
  surface?: 'subtle' | 'card';
  leftIcon?: LucideIcon | string;
  rightSlot?: React.ReactNode;
  clearable?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
  inputWrapStyle?: StyleProp<ViewStyle>;
  inputStyle?: StyleProp<TextStyle>;
};

export const TextField = forwardRef<TextInput, TextFieldProps>(function TextField(
  {
    label,
    error,
    hint,
    surface = 'subtle',
    leftIcon,
    rightSlot,
    clearable = false,
    value,
    onChangeText,
    editable = true,
    onFocus,
    onBlur,
    containerStyle,
    inputWrapStyle,
    inputStyle,
    ...rest
  },
  ref,
) {
  const [focused, setFocused] = useState(false);

  const handleFocus: NonNullable<TextInputProps['onFocus']> = (e) => {
    setFocused(true);
    onFocus?.(e);
  };

  const handleBlur: NonNullable<TextInputProps['onBlur']> = (e) => {
    setFocused(false);
    onBlur?.(e);
  };

  const showClear = clearable && editable && typeof value === 'string' && value.length > 0 && !!onChangeText;

  return (
    <View style={containerStyle}>
      {label ? <Text style={s.label}>{label}</Text> : null}

      <View
        style={[
          s.wrap,
          surface === 'card' ? s.wrapCard : s.wrapSubtle,
          focused && s.wrapFocused,
          !!error && s.wrapError,
          !editable && s.wrapDisabled,
          inputWrapStyle,
        ]}
      >
        {leftIcon ? (
          typeof leftIcon !== 'string' ? (
            React.createElement(leftIcon, {
              size: 16,
              color: focused ? C.ink : C.inkFaint,
              strokeWidth: 2,
              style: s.leftIcon,
            })
          ) : null
        ) : null}

        <TextInput
          ref={ref}
          style={[s.input, !editable && s.inputDisabled, inputStyle]}
          placeholderTextColor={C.inkFaint}
          selectionColor={C.ink}
          value={value}
          onChangeText={onChangeText}
          editable={editable}
          onFocus={handleFocus}
          onBlur={handleBlur}
          {...rest}
        />

        {showClear ? (
          <TouchableOpacity
            onPress={() => onChangeText('')}
            activeOpacity={0.7}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityLabel="Limpar campo"
            style={s.accessoryBtn}
          >
            <XCircle size={16} color={C.inkFaint} strokeWidth={2} />
          </TouchableOpacity>
        ) : null}

        {rightSlot}
      </View>

      {error ? (
        <Text style={s.errorText}>{error}</Text>
      ) : hint ? (
        <Text style={s.hintText}>{hint}</Text>
      ) : null}
    </View>
  );
});

export type PasswordFieldProps = Omit<TextFieldProps, 'secureTextEntry' | 'rightSlot'>;

export const PasswordField = forwardRef<TextInput, PasswordFieldProps>(function PasswordField(
  {
    autoCapitalize = 'none',
    autoCorrect = false,
    ...rest
  },
  ref,
) {
  const [visible, setVisible] = useState(false);

  return (
    <TextField
      ref={ref}
      autoCapitalize={autoCapitalize}
      autoCorrect={autoCorrect}
      secureTextEntry={!visible}
      rightSlot={
        <TouchableOpacity
          style={s.accessoryBtn}
          onPress={() => setVisible((prev) => !prev)}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityLabel={visible ? 'Ocultar senha' : 'Mostrar senha'}
        >
          {visible ? (
            <EyeOff size={18} color={C.inkSoft} strokeWidth={2} />
          ) : (
            <Eye size={18} color={C.inkSoft} strokeWidth={2} />
          )}
        </TouchableOpacity>
      }
      {...rest}
    />
  );
});

export type InlineFieldProps = Omit<TextInputProps, 'style'> & {
  label: string;
  readOnly?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
  inputStyle?: StyleProp<TextStyle>;
};

export const InlineField = forwardRef<TextInput, InlineFieldProps>(function InlineField(
  { label, readOnly = false, editable, containerStyle, inputStyle, ...rest },
  ref,
) {
  const isEditable = !readOnly && editable !== false;

  return (
    <View style={[s.inlineWrap, containerStyle]}>
      <Text style={s.inlineLabel}>{label}</Text>
      <TextInput
        ref={ref}
        style={[s.inlineInput, !isEditable && s.inlineInputReadOnly, inputStyle]}
        placeholderTextColor={C.inkFaint}
        selectionColor={C.ink}
        editable={isEditable}
        {...rest}
      />
    </View>
  );
});

const s = StyleSheet.create({
  label: {
    fontFamily: fonts.semibold,
    fontSize: fontSize.sm,
    color: C.inkFaint,
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    includeFontPadding: false,
  },
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radii.lg,
    minHeight: 48,
    paddingHorizontal: spacing[4],
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  wrapSubtle: {
    backgroundColor: C.bg,
  },
  wrapCard: {
    backgroundColor: C.card,
  },
  wrapFocused: {
    borderColor: C.ink,
  },
  wrapError: {
    borderColor: C.red,
  },
  wrapDisabled: {
    opacity: 0.7,
  },
  leftIcon: {
    marginRight: spacing[3],
    flexShrink: 0,
  },
  input: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 14,
    fontSize: fontSize.base,
    fontFamily: fonts.regular,
    color: C.ink,
  },
  inputDisabled: {
    color: C.inkSoft,
  },
  accessoryBtn: {
    paddingLeft: spacing[2],
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  errorText: {
    marginTop: 6,
    fontFamily: fonts.regular,
    fontSize: fontSize.xs,
    color: C.red,
  },
  hintText: {
    marginTop: 6,
    fontFamily: fonts.regular,
    fontSize: fontSize.xs,
    color: C.inkSoft,
  },

  inlineWrap: {
    paddingHorizontal: spacing[5],
    paddingVertical: 14,
  },
  inlineLabel: {
    fontFamily: fonts.medium,
    fontSize: fontSize.sm,
    color: C.inkFaint,
    marginBottom: 4,
    includeFontPadding: false,
  },
  inlineInput: {
    fontFamily: fonts.semibold,
    fontSize: fontSize['base+'],
    color: C.ink,
    padding: 0,
  },
  inlineInputReadOnly: {
    color: C.inkSoft,
  },
});
