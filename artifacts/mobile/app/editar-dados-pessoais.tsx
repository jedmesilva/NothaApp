import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  StyleSheet,
  Platform,
  KeyboardAvoidingView,
  TextInput,
  Keyboard,
} from 'react-native';
import { router } from 'expo-router';
import { spacing, type AppPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/ThemeContext';
import {
  CollapsingScreen,
  LightCard,
  InlineField,
  AlertBanner,
  DarkButton,
  FormSkeleton,
} from '@/components/ds';
import { useToast } from '@/contexts/ToastContext';
import { useProfile, useUpdateProfile } from '@/hooks/useProfile';

export default function EditarDadosPessoaisScreen() {
  const { colors: C } = useTheme();
  const s = useThemedStyles(makeStyles);
  const { showToast } = useToast();
  const { data, isLoading } = useProfile();
  const updateProfile = useUpdateProfile();

  const cpfRef = useRef<TextInput>(null);
  const birthRef = useRef<TextInput>(null);

  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [cpf, setCpf] = useState('');
  const [dataNascimento, setDataNascimento] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!data) return;
    setNome(data.user.name ?? '');
    setEmail(data.user.email ?? '');
    setCpf(data.profile?.cpf ?? '');
    setDataNascimento(data.profile?.birthDate ?? '');
  }, [data]);

  const handleSave = async () => {
    if (updateProfile.isPending) return;
    if (nome.trim().length < 2) {
      setError('Informe seu nome completo.');
      return;
    }
    Keyboard.dismiss();
    setError('');
    try {
      await updateProfile.mutateAsync({
        name: nome.trim(),
        cpf: cpf.trim() || undefined,
        birthDate: dataNascimento.trim() || undefined,
      });
      showToast({ title: 'Dados pessoais atualizados', duration: 3000 });
    } catch (e: any) {
      setError(e?.message ?? 'Erro ao salvar. Tente novamente.');
    }
  };

  if (isLoading) {
    return (
      <CollapsingScreen
        title="Dados pessoais"
        subtitle="Mantenha suas informações cadastrais atualizadas"
        onBack={() => router.back()}
        scrollContentStyle={s.scrollContent}
      >
        <FormSkeleton rows={4} />
      </CollapsingScreen>
    );
  }

  return (
    <KeyboardAvoidingView style={s.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <CollapsingScreen
        title="Dados pessoais"
        subtitle="Mantenha suas informações cadastrais atualizadas"
        onBack={() => router.back()}
        keyboardShouldPersistTaps="handled"
        scrollContentStyle={s.scrollContent}
      >
        <View style={s.body}>
            <LightCard style={s.fieldCard}>
              <InlineField
                label="Nome completo"
                value={nome}
                onChangeText={setNome}
                placeholder="Seu nome completo"
                autoCapitalize="words"
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={() => cpfRef.current?.focus()}
                containerStyle={s.rowBorder}
              />
              <InlineField
                label="E-mail"
                value={email}
                placeholder="seu@email.com"
                readOnly
                containerStyle={s.rowBorder}
              />
              <InlineField
                ref={cpfRef}
                label="CPF"
                value={cpf}
                onChangeText={setCpf}
                placeholder="000.000.000-00"
                keyboardType="numeric"
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={() => birthRef.current?.focus()}
                containerStyle={s.rowBorder}
              />
              <InlineField
                ref={birthRef}
                label="Data de nascimento"
                value={dataNascimento}
                onChangeText={setDataNascimento}
                placeholder="DD/MM/AAAA"
                keyboardType="numeric"
                returnKeyType="done"
                submitBehavior="blurAndSubmit"
                onSubmitEditing={handleSave}
              />
            </LightCard>

            {error ? (
              <AlertBanner variant="error" message={error} style={s.errorBanner} />
            ) : null}

            <DarkButton
              label="Salvar dados pessoais"
              onPress={handleSave}
              loading={updateProfile.isPending}
              style={s.saveBtn}
            />
        </View>
      </CollapsingScreen>
    </KeyboardAvoidingView>
  );
}

const makeStyles = (C: AppPalette) => StyleSheet.create({
  flex:          { flex: 1 },
  centered:      { alignItems: 'center', justifyContent: 'center' },
  scrollContent: { paddingBottom: 48 },
  body:          { paddingHorizontal: spacing[4], paddingTop: spacing[1] },
  fieldCard:     { marginHorizontal: 0, marginBottom: 0, padding: 0, overflow: 'hidden' },
  rowBorder:     { borderBottomWidth: 1, borderBottomColor: C.line },
  errorBanner:   { marginTop: spacing[4] },
  saveBtn:       { marginTop: spacing[5] },
});
