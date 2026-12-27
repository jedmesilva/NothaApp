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

export default function EnderecoScreen() {
  const { colors: C } = useTheme();
  const s = useThemedStyles(makeStyles);
  const { showToast } = useToast();
  const { data, isLoading } = useProfile();
  const updateProfile = useUpdateProfile();

  const logradouroRef = useRef<TextInput>(null);
  const numeroRef = useRef<TextInput>(null);
  const complementoRef = useRef<TextInput>(null);
  const bairroRef = useRef<TextInput>(null);
  const cidadeRef = useRef<TextInput>(null);
  const estadoRef = useRef<TextInput>(null);

  const [cep, setCep] = useState('');
  const [logradouro, setLogradouro] = useState('');
  const [numero, setNumero] = useState('');
  const [complemento, setComplemento] = useState('');
  const [bairro, setBairro] = useState('');
  const [cidade, setCidade] = useState('');
  const [estado, setEstado] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!data?.profile) return;
    const p = data.profile;
    setCep(p.zipCode ?? '');
    setLogradouro(p.street ?? '');
    setNumero(p.streetNumber ?? '');
    setComplemento(p.complement ?? '');
    setBairro(p.neighborhood ?? '');
    setCidade(p.city ?? '');
    setEstado(p.state ?? '');
  }, [data]);

  const handleSave = async () => {
    if (updateProfile.isPending) return;
    const uf = estado.trim().toUpperCase();
    if (uf && uf.length !== 2) {
      setError('O estado (UF) deve ter 2 letras.');
      return;
    }
    Keyboard.dismiss();
    setError('');
    try {
      await updateProfile.mutateAsync({
        zipCode: cep.trim() || undefined,
        street: logradouro.trim() || undefined,
        streetNumber: numero.trim() || undefined,
        complement: complemento.trim() || undefined,
        neighborhood: bairro.trim() || undefined,
        city: cidade.trim() || undefined,
        state: uf || undefined,
      });
      showToast({ title: 'Endereço atualizado', duration: 3000 });
    } catch (e: any) {
      setError(e?.message ?? 'Erro ao salvar endereço. Tente novamente.');
    }
  };

  if (isLoading) {
    return (
      <CollapsingScreen
        title="Endereço"
        subtitle="Endereço residencial vinculado à sua conta"
        onBack={() => router.back()}
        scrollContentStyle={s.scrollContent}
      >
        <FormSkeleton rows={6} />
      </CollapsingScreen>
    );
  }

  return (
    <KeyboardAvoidingView style={s.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <CollapsingScreen
        title="Endereço"
        subtitle="Endereço residencial vinculado à sua conta"
        onBack={() => router.back()}
        keyboardShouldPersistTaps="handled"
        scrollContentStyle={s.scrollContent}
      >
        <View style={s.body}>
            <LightCard style={s.fieldCard}>
              <InlineField
                label="CEP"
                value={cep}
                onChangeText={setCep}
                placeholder="00000-000"
                keyboardType="numeric"
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={() => logradouroRef.current?.focus()}
                containerStyle={s.rowBorder}
              />
              <InlineField
                ref={logradouroRef}
                label="Logradouro"
                value={logradouro}
                onChangeText={setLogradouro}
                placeholder="Rua, Av..."
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={() => numeroRef.current?.focus()}
                containerStyle={s.rowBorder}
              />
              <View style={[s.inlineRow, s.rowBorder]}>
                <InlineField
                  ref={numeroRef}
                  label="Número"
                  value={numero}
                  onChangeText={setNumero}
                  placeholder="0"
                  keyboardType="numeric"
                  returnKeyType="next"
                  submitBehavior="submit"
                  onSubmitEditing={() => complementoRef.current?.focus()}
                  containerStyle={{ flex: 1 }}
                />
                <View style={s.inlineDivider} />
                <InlineField
                  ref={complementoRef}
                  label="Complemento"
                  value={complemento}
                  onChangeText={setComplemento}
                  placeholder="Apto, Bloco..."
                  returnKeyType="next"
                  submitBehavior="submit"
                  onSubmitEditing={() => bairroRef.current?.focus()}
                  containerStyle={{ flex: 2 }}
                />
              </View>
              <InlineField
                ref={bairroRef}
                label="Bairro"
                value={bairro}
                onChangeText={setBairro}
                placeholder="Bairro"
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={() => cidadeRef.current?.focus()}
                containerStyle={s.rowBorder}
              />
              <View style={s.inlineRow}>
                <InlineField
                  ref={cidadeRef}
                  label="Cidade"
                  value={cidade}
                  onChangeText={setCidade}
                  placeholder="Cidade"
                  returnKeyType="next"
                  submitBehavior="submit"
                  onSubmitEditing={() => estadoRef.current?.focus()}
                  containerStyle={{ flex: 2 }}
                />
                <View style={s.inlineDivider} />
                <InlineField
                  ref={estadoRef}
                  label="UF"
                  value={estado}
                  onChangeText={(t) => setEstado(t.toUpperCase().slice(0, 2))}
                  placeholder="SP"
                  autoCapitalize="characters"
                  maxLength={2}
                  returnKeyType="done"
                  submitBehavior="blurAndSubmit"
                  onSubmitEditing={handleSave}
                  containerStyle={{ flex: 1 }}
                />
              </View>
            </LightCard>

            {error ? (
              <AlertBanner variant="error" message={error} style={s.errorBanner} />
            ) : null}

            <DarkButton
              label="Salvar endereço"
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
  inlineRow:     { flexDirection: 'row' },
  inlineDivider: { width: 1, backgroundColor: C.line },
  errorBanner:   { marginTop: spacing[4] },
  saveBtn:       { marginTop: spacing[5] },
});
