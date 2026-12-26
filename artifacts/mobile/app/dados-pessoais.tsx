import React, { useState, useEffect } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  Platform,
  KeyboardAvoidingView,
  ActivityIndicator,
} from 'react-native';
import { router } from 'expo-router';
import { palette as C, spacing } from '@/constants/theme';
import {
  ScreenContainer,
  ScreenTopBar,
  SectionTitle,
  LightCard,
  InlineField,
  AlertBanner,
  DarkButton,
} from '@/components/ds';
import { useProfile, useUpdateProfile, type UpdateProfileInput } from '@/hooks/useProfile';

type FormData = {
  nome: string;
  email: string;
  telefone: string;
  cpf: string;
  dataNascimento: string;
  cep: string;
  logradouro: string;
  numero: string;
  complemento: string;
  bairro: string;
  cidade: string;
  estado: string;
};

const EMPTY: FormData = {
  nome: '', email: '', telefone: '', cpf: '', dataNascimento: '',
  cep: '', logradouro: '', numero: '', complemento: '',
  bairro: '', cidade: '', estado: '',
};

type Field = keyof FormData;

const PERSONAL_FIELDS: { key: Field; label: string; placeholder: string; keyboard?: any; autoCapitalize?: any; editable?: boolean }[] = [
  { key: 'nome',           label: 'Nome completo',      placeholder: 'Seu nome completo', autoCapitalize: 'words' },
  { key: 'email',          label: 'E-mail',             placeholder: 'seu@email.com',     keyboard: 'email-address', autoCapitalize: 'none', editable: false },
  { key: 'telefone',       label: 'Telefone',           placeholder: '(11) 99999-0000',   keyboard: 'phone-pad' },
  { key: 'cpf',            label: 'CPF',                placeholder: '000.000.000-00',    keyboard: 'numeric' },
  { key: 'dataNascimento', label: 'Data de nascimento', placeholder: 'DD/MM/AAAA',        keyboard: 'numeric' },
];

const ADDRESS_FIELDS: { key: Field; label: string; placeholder: string; keyboard?: any; flex?: number }[] = [
  { key: 'cep',         label: 'CEP',         placeholder: '00000-000',     keyboard: 'numeric', flex: 1 },
  { key: 'logradouro',  label: 'Logradouro',  placeholder: 'Rua, Av...' },
  { key: 'numero',      label: 'Número',      placeholder: '0',             keyboard: 'numeric', flex: 1 },
  { key: 'complemento', label: 'Complemento', placeholder: 'Apto, Bloco...',                     flex: 2 },
  { key: 'bairro',      label: 'Bairro',      placeholder: 'Bairro' },
  { key: 'cidade',      label: 'Cidade',      placeholder: 'Cidade',                             flex: 2 },
  { key: 'estado',      label: 'Estado (UF)', placeholder: 'SP',                                 flex: 1 },
];

export default function DadosPessoaisScreen() {
  const { data, isLoading } = useProfile();
  const updateProfile = useUpdateProfile();

  const [form, setForm] = useState<FormData>(EMPTY);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!data) return;
    const p = data.profile;
    setForm({
      nome:           data.user.name ?? '',
      email:          data.user.email ?? '',
      telefone:       p?.phone ?? '',
      cpf:            p?.cpf ?? '',
      dataNascimento: p?.birthDate ?? '',
      cep:            p?.zipCode ?? '',
      logradouro:     p?.street ?? '',
      numero:         p?.streetNumber ?? '',
      complemento:    p?.complement ?? '',
      bairro:         p?.neighborhood ?? '',
      cidade:         p?.city ?? '',
      estado:         p?.state ?? '',
    });
  }, [data]);

  const update = (key: Field) => (value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setSaved(false);
  };

  const handleSave = async () => {
    const payload: UpdateProfileInput = {
      name:         form.nome           || undefined,
      phone:        form.telefone       || undefined,
      cpf:          form.cpf            || undefined,
      birthDate:    form.dataNascimento || undefined,
      zipCode:      form.cep            || undefined,
      street:       form.logradouro     || undefined,
      streetNumber: form.numero         || undefined,
      complement:   form.complemento    || undefined,
      neighborhood: form.bairro         || undefined,
      city:         form.cidade         || undefined,
      state:        form.estado         || undefined,
    };
    try {
      await updateProfile.mutateAsync(payload);
      setSaved(true);
    } catch {
      // erro exibido via estado de erro da mutation
    }
  };

  if (isLoading) {
    return (
      <ScreenContainer style={s.centered}>
        <ActivityIndicator size="large" color={C.ink} />
      </ScreenContainer>
    );
  }

  return (
    <KeyboardAvoidingView style={s.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScreenContainer>
        <ScreenTopBar title="Dados Pessoais" onBack={() => router.back()} />

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={s.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* Informações pessoais */}
          <View style={s.section}>
            <SectionTitle style={s.sectionLabel}>Informações pessoais</SectionTitle>
            <LightCard style={s.fieldCard}>
              {PERSONAL_FIELDS.map((f, idx) => (
                <InlineField
                  key={f.key}
                  label={f.label}
                  value={form[f.key]}
                  onChangeText={f.editable === false ? undefined : update(f.key)}
                  placeholder={f.placeholder}
                  keyboardType={f.keyboard ?? 'default'}
                  autoCapitalize={f.autoCapitalize ?? 'sentences'}
                  readOnly={f.editable === false}
                  containerStyle={idx < PERSONAL_FIELDS.length - 1 ? s.rowBorder : undefined}
                />
              ))}
            </LightCard>
          </View>

          {/* Endereço */}
          <View style={s.section}>
            <SectionTitle style={s.sectionLabel}>Endereço</SectionTitle>
            <LightCard style={s.fieldCard}>
              {ADDRESS_FIELDS.map((f, idx) => {
                const isInline = f.key === 'numero' || f.key === 'complemento'
                  || f.key === 'cidade' || f.key === 'estado';
                const prevKey = ADDRESS_FIELDS[idx - 1]?.key;
                const isSecondOfPair =
                  (f.key === 'complemento' && prevKey === 'numero') ||
                  (f.key === 'estado' && prevKey === 'cidade');

                if (isSecondOfPair) return null;
                if (!isInline) {
                  return (
                    <InlineField
                      key={f.key}
                      label={f.label}
                      value={form[f.key]}
                      onChangeText={update(f.key)}
                      placeholder={f.placeholder}
                      keyboardType={f.keyboard ?? 'default'}
                      containerStyle={idx < ADDRESS_FIELDS.length - 1 ? s.rowBorder : undefined}
                    />
                  );
                }

                const next = ADDRESS_FIELDS[idx + 1];
                const hasBorderBelow = idx + 1 < ADDRESS_FIELDS.length - 1;
                return (
                  <View key={f.key} style={[s.inlineRow, hasBorderBelow && s.rowBorder]}>
                    <InlineField
                      label={f.label}
                      value={form[f.key]}
                      onChangeText={update(f.key)}
                      placeholder={f.placeholder}
                      keyboardType={f.keyboard ?? 'default'}
                      containerStyle={{ flex: f.flex ?? 1 }}
                    />
                    {next && (
                      <>
                        <View style={s.inlineDivider} />
                        <InlineField
                          label={next.label}
                          value={form[next.key]}
                          onChangeText={update(next.key)}
                          placeholder={next.placeholder}
                          keyboardType={next.keyboard ?? 'default'}
                          containerStyle={{ flex: next.flex ?? 1 }}
                        />
                      </>
                    )}
                  </View>
                );
              })}
            </LightCard>
          </View>

          {updateProfile.isError && (
            <AlertBanner
              variant="error"
              message={(updateProfile.error as Error)?.message ?? 'Erro ao salvar. Tente novamente.'}
              style={s.errorBanner}
            />
          )}

          <DarkButton
            label={saved ? 'Salvo ✓' : 'Salvar alterações'}
            onPress={handleSave}
            loading={updateProfile.isPending}
            variant={saved ? 'success' : 'dark'}
            style={s.saveBtn}
          />
        </ScrollView>
      </ScreenContainer>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  flex:          { flex: 1 },
  centered:      { alignItems: 'center', justifyContent: 'center' },
  scrollContent: { paddingBottom: 48 },

  section:       { marginBottom: spacing[4] },
  sectionLabel:  { marginHorizontal: spacing[4], marginBottom: spacing[3] },
  fieldCard:     { marginBottom: 0, padding: 0, overflow: 'hidden' },
  rowBorder:     { borderBottomWidth: 1, borderBottomColor: C.line },

  inlineRow:     { flexDirection: 'row' },
  inlineDivider: { width: 1, backgroundColor: C.line },

  errorBanner:   { marginHorizontal: spacing[4], marginBottom: spacing[3] },
  saveBtn:       { marginHorizontal: spacing[4], marginTop: spacing[2] },
});
