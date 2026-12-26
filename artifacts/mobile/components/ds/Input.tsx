/**
 * Input primitives — Notha DS v2.1 form fields (light & dark themes).
 */
import React, { forwardRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Platform,
  StyleSheet,
  StyleProp,
  ViewStyle,
  TextStyle,
  TextInputProps,
} from 'react-native';
import { XCircle, Eye, EyeOff, type LucideIcon } from 'lucide-react-native';
import { fonts, fontSize, radii, spacing, layout, type AppPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/ThemeContext';
import { ScalePressable } from './ScalePressable';

export type TextFieldProps = Omit<TextInputProps, 'style'> & {
  label?: string;
  error?: string;
  hint?: string;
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
    surface = 'card',
    leftIcon,
    rightSlot,
    clearable = false,
    value,
    onChangeText,
    editable = true,
    onFocus,
    onBlur,
    multiline,
    containerStyle,
    inputWrapStyle,
    inputStyle,
    ...rest
  },
  ref,
) {
  const { colors: C } = useTheme();
  const s = useThemedStyles(makeStyles);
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
    <View style={[!editable && s.disabledWrap, containerStyle]}>
      {label ? <Text style={s.label}>{label}</Text> : null}

      <View
        style={[
          s.wrap,
          multiline ? s.wrapMultiline : s.wrapPill,
          surface === 'subtle' ? s.wrapSubtle : s.wrapCard,
          focused && s.wrapFocused,
          !!error && s.wrapError,
          inputWrapStyle,
        ]}
      >
        {leftIcon && typeof leftIcon !== 'string' ? (
          <View style={s.leftIconWrap}>
            {React.createElement(leftIcon, {
              size: 19,
              color: error ? C.red : focused ? C.ink : C.inkSoft,
              strokeWidth: 2,
            })}
          </View>
        ) : null}

        <TextInput
          ref={ref}
          style={[
            s.input,
            multiline ? s.inputMultiline : s.inputSingleLine,
            !editable && s.inputDisabled,
            inputStyle,
          ]}
          placeholderTextColor={C.inkFaint}
          selectionColor={C.ink}
          value={value}
          onChangeText={onChangeText}
          editable={editable}
          multiline={Boolean(multiline)}
          numberOfLines={multiline ? undefined : 1}
          onFocus={handleFocus}
          onBlur={handleBlur}
          {...rest}
        />

        {showClear ? (
          <ScalePressable
            variant="small"
            onPress={() => onChangeText('')}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityLabel="Limpar campo"
            accessibilityRole="button"
            style={s.accessoryBtn}
          >
            <XCircle size={18} color={C.inkFaint} strokeWidth={2} />
          </ScalePressable>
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
  const { colors: C } = useTheme();
  const s = useThemedStyles(makeStyles);
  const [visible, setVisible] = useState(false);

  return (
    <TextField
      ref={ref}
      autoCapitalize={autoCapitalize}
      autoCorrect={autoCorrect}
      secureTextEntry={!visible}
      rightSlot={
        <ScalePressable
          variant="small"
          style={s.accessoryBtn}
          onPress={() => setVisible((prev) => !prev)}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityLabel={visible ? 'Ocultar senha' : 'Mostrar senha'}
          accessibilityRole="button"
        >
          {visible ? (
            <EyeOff size={18} color={C.inkSoft} strokeWidth={2} />
          ) : (
            <Eye size={18} color={C.inkSoft} strokeWidth={2} />
          )}
        </ScalePressable>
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
  const { colors: C } = useTheme();
  const s = useThemedStyles(makeStyles);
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
        multiline={false}
        numberOfLines={1}
        {...rest}
      />
    </View>
  );
});

const makeStyles = (C: AppPalette) => StyleSheet.create({
  disabledWrap: {
    opacity: 0.45,
  },
  label: {
    fontFamily: fonts.medium,
    fontSize: fontSize['sm+'],
    color: C.inkSoft,
    marginBottom: 6,
    paddingLeft: 4,
    includeFontPadding: false,
  },
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    borderWidth: 1,
    borderColor: C.line,
  },
  wrapPill: {
    height: layout.buttonHeight,
    borderRadius: radii.full,
  },
  wrapMultiline: {
    minHeight: layout.buttonHeight,
    borderRadius: radii.card,
    alignItems: 'flex-start',
    paddingVertical: 12,
  },
  wrapSubtle: {
    backgroundColor: C.inputBg,
  },
  wrapCard: {
    backgroundColor: C.inputBg,
  },
  wrapFocused: {
    borderColor: C.focus,
  },
  wrapError: {
    borderColor: C.red,
  },
  leftIconWrap: {
    width: 20,
    height: 20,
    marginRight: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  input: {
    flex: 1,
    minWidth: 0,
    fontSize: fontSize.lg,
    fontFamily: fonts.regular,
    color: C.ink,
    margin: 0,
    includeFontPadding: false,
    outlineWidth: 0,
  } as any,
  inputSingleLine: {
    height: '100%',
    paddingVertical: 0,
    textAlignVertical: 'center',
    ...(Platform.OS === 'web'
      ? {
          overflow: 'hidden',
          whiteSpace: 'nowrap',
          textOverflow: 'ellipsis',
        }
      : null),
  } as any,
  inputMultiline: {
    paddingVertical: 0,
    textAlignVertical: 'top',
  },
  inputDisabled: {
    color: C.inkSoft,
  },
  accessoryBtn: {
    width: 36,
    height: 36,
    marginLeft: spacing[1],
    marginRight: -6,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  errorText: {
    marginTop: 6,
    paddingLeft: 18,
    fontFamily: fonts.regular,
    fontSize: fontSize['sm+'],
    color: C.red,
  },
  hintText: {
    marginTop: 6,
    paddingLeft: 18,
    fontFamily: fonts.regular,
    fontSize: fontSize['sm+'],
    color: C.inkSoft,
  },

  inlineWrap: {
    paddingHorizontal: spacing[5],
    paddingVertical: 14,
  },
  inlineLabel: {
    fontFamily: fonts.medium,
    fontSize: fontSize['sm+'],
    color: C.inkSoft,
    marginBottom: 4,
    includeFontPadding: false,
  },
  inlineInput: {
    fontFamily: fonts.semibold,
    fontSize: fontSize.lg,
    color: C.ink,
    padding: 0,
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
  inlineInputReadOnly: {
    color: C.inkSoft,
  },
});
