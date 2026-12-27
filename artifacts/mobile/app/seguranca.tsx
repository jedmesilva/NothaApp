import React, { useState, useRef } from 'react';
import {
  View,
  StyleSheet,
  TextInput,
  Keyboard,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { spacing } from '@/constants/theme';
import {
  CollapsingScreen,
  MenuGroupCard,
  ModalSheet,
  SectionTitle,
  BodyText,
  TextField,
  PasswordField,
  AlertBanner,
  DarkButton,
  type MenuListItem,
} from '@/components/ds';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { useProfile, useUpdateProfile } from '@/hooks/useProfile';
import { apiFetch } from '@/lib/apiClient';
import { formatPhoneBR, isValidPhoneBR, normalizePhoneBR } from '@/lib/phone';

export default function SegurancaScreen() {
  const insets = useSafeAreaInsets();
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();
  const { data: profileData } = useProfile();
  const updateProfile = useUpdateProfile();

  const currentPhone =
    profileData?.user.phone?.trim() ||
    profileData?.profile?.phone?.trim() ||
    user?.phone?.trim() ||
    '';
  const currentEmail = profileData?.user.email ?? user?.email ?? '';
  const emailVerified = Boolean(profileData?.user.emailVerified ?? user?.emailVerified);
  const phoneVerified = Boolean(profileData?.user.phoneVerified ?? user?.phoneVerified);

  // Modal Telefone
  const [phoneModalOpen, setPhoneModalOpen] = useState(false);
  const [phoneDraft, setPhoneDraft] = useState('');
  const [phoneError, setPhoneError] = useState('');

  // Modal E-mail
  const [emailModalOpen, setEmailModalOpen] = useState(false);
  const [emailDraft, setEmailDraft] = useState('');
  const [emailError, setEmailError] = useState('');

  // Modal Alterar Senha
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const newPassRef = useRef<TextInput>(null);
  const confirmPassRef = useRef<TextInput>(null);

  const openPhoneModal = () => {
    setPhoneDraft(currentPhone ? formatPhoneBR(currentPhone) : '');
    setPhoneError('');
    setPhoneModalOpen(true);
  };

  const handleSavePhone = async () => {
    if (updateProfile.isPending) return;
    const digits = normalizePhoneBR(phoneDraft);
    if (!digits && !currentEmail) {
      setPhoneError('Adicione um e-mail antes de remover seu telefone.');
      return;
    }
    if (digits && !isValidPhoneBR(digits)) {
      setPhoneError('Informe um telefone brasileiro válido com DDD.');
      return;
    }
    Keyboard.dismiss();
    setPhoneError('');
    try {
      await updateProfile.mutateAsync({ phone: digits ? formatPhoneBR(digits) : null });
      await refreshUser();
      setPhoneModalOpen(false);
      showToast({
        title: digits ? 'Telefone atualizado' : 'Telefone removido',
        subtitle: digits ? 'A verificação por SMS estará disponível em breve.' : undefined,
        duration: 3000,
      });
    } catch (e: any) {
      setPhoneError(e?.message ?? 'Erro ao salvar telefone.');
    }
  };

  const openEmailModal = () => {
    setEmailDraft(currentEmail);
    setEmailError('');
    setEmailModalOpen(true);
  };

  const handleSaveEmail = async () => {
    if (updateProfile.isPending) return;
    const trimmed = emailDraft.trim().toLowerCase();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setEmailError('Informe um e-mail válido.');
      return;
    }
    Keyboard.dismiss();
    setEmailError('');
    try {
      await updateProfile.mutateAsync({ email: trimmed });
      await refreshUser();
      setEmailModalOpen(false);
      showToast({
        title: 'E-mail atualizado',
        subtitle: 'A verificação de e-mail estará disponível em breve.',
        duration: 3000,
      });
    } catch (e: any) {
      setEmailError(e?.message ?? 'Erro ao salvar e-mail.');
    }
  };

  const openPasswordModal = () => {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setPasswordError('');
    setPasswordModalOpen(true);
  };

  const handleSavePassword = async () => {
    if (savingPassword) return;
    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordError('Preencha todos os campos.');
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError('A nova senha deve ter ao menos 8 caracteres.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('As senhas novas não coincidem.');
      return;
    }
    Keyboard.dismiss();
    setPasswordError('');
    setSavingPassword(true);
    try {
      await apiFetch('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setPasswordModalOpen(false);
      showToast({ title: 'Senha alterada com sucesso', duration: 3000 });
    } catch (e: any) {
      setPasswordError(e?.message ?? 'Não foi possível alterar a senha.');
    } finally {
      setSavingPassword(false);
    }
  };

  const soon = (label: string) => {
    showToast({ title: `${label} em breve`, duration: 2500 });
  };

  const accessItems: MenuListItem[] = [
    {
      id: 'telefone',
      label: 'Telefone',
      subtitle: currentPhone ? formatPhoneBR(currentPhone) : 'Não informado',
      icon: 'phone',
      value: currentPhone ? (phoneVerified ? 'Verificado' : 'Não verificado') : undefined,
      valueTone: currentPhone ? (phoneVerified ? 'success' : 'warning') : 'default',
      onPress: openPhoneModal,
    },
    {
      id: 'email',
      label: 'E-mail',
      subtitle: currentEmail || 'Não informado',
      icon: 'mail',
      value: currentEmail ? (emailVerified ? 'Verificado' : 'Não verificado') : 'Adicionar',
      valueTone: currentEmail ? (emailVerified ? 'success' : 'warning') : 'default',
      onPress: openEmailModal,
    },
    {
      id: 'senha',
      label: 'Alterar senha',
      subtitle: 'Atualize sua senha de acesso',
      icon: 'lock',
      onPress: openPasswordModal,
    },
  ];

  const protectionItems: MenuListItem[] = [
    {
      id: '2fa',
      label: 'Autenticação em dois fatores',
      subtitle: 'Proteção extra ao entrar na conta',
      icon: 'shield',
      value: 'Desativado',
      onPress: () => soon('Autenticação em dois fatores'),
    },
    {
      id: 'passkey',
      label: 'Passkey',
      subtitle: 'Acesse com biometria ou chave do aparelho',
      icon: 'key',
      onPress: () => soon('Passkey'),
    },
    {
      id: 'dispositivos',
      label: 'Dispositivos conectados',
      subtitle: 'Veja onde sua conta está aberta',
      icon: 'smartphone',
      onPress: () => soon('Dispositivos conectados'),
    },
  ];

  return (
    <>
      <CollapsingScreen
        title="Segurança"
        subtitle="Gerencie seu acesso, contato e proteção da conta"
        onBack={() => router.back()}
        scrollContentStyle={{ paddingBottom: Math.max(insets.bottom, 20) + spacing[6] }}
      >
        <View style={s.body}>
          <MenuGroupCard title="Acesso e contato" items={accessItems} style={s.firstGroup} />
          <MenuGroupCard title="Proteção adicional" items={protectionItems} />
        </View>
      </CollapsingScreen>

      {/* Sheet: Telefone */}
      <ModalSheet visible={phoneModalOpen} onClose={() => setPhoneModalOpen(false)}>
        <SectionTitle style={s.sheetTitle}>Telefone</SectionTitle>
        <BodyText style={s.sheetDesc}>
          Use um número com DDD para entrar na conta e recuperar seu acesso.
          {currentPhone && !phoneVerified
            ? ' A confirmação por SMS estará disponível em breve.'
            : ''}
        </BodyText>

        <TextField
          label="Número com DDD"
          placeholder="(11) 99999-0000"
          value={phoneDraft}
          onChangeText={(t) => setPhoneDraft(formatPhoneBR(t))}
          keyboardType="phone-pad"
          maxLength={15}
          clearable
          returnKeyType="done"
          onSubmitEditing={handleSavePhone}
        />

        {phoneError ? (
          <AlertBanner variant="error" message={phoneError} style={s.sheetError} />
        ) : null}

        <DarkButton
          label="Salvar telefone"
          onPress={handleSavePhone}
          loading={updateProfile.isPending}
          style={s.sheetBtn}
        />
      </ModalSheet>

      {/* Sheet: E-mail */}
      <ModalSheet visible={emailModalOpen} onClose={() => setEmailModalOpen(false)}>
        <SectionTitle style={s.sheetTitle}>E-mail</SectionTitle>
        <BodyText style={s.sheetDesc}>
          Adicione ou atualize seu e-mail para acesso e recuperação de senha.
          {currentEmail && !emailVerified
            ? ' A confirmação por e-mail estará disponível em breve.'
            : ''}
        </BodyText>

        <TextField
          label="Endereço de e-mail"
          placeholder="seu@email.com"
          value={emailDraft}
          onChangeText={setEmailDraft}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          clearable
          returnKeyType="done"
          onSubmitEditing={handleSaveEmail}
        />

        {emailError ? (
          <AlertBanner variant="error" message={emailError} style={s.sheetError} />
        ) : null}

        <DarkButton
          label="Salvar e-mail"
          onPress={handleSaveEmail}
          loading={updateProfile.isPending}
          style={s.sheetBtn}
        />
      </ModalSheet>

      {/* Sheet: Alterar senha */}
      <ModalSheet visible={passwordModalOpen} onClose={() => setPasswordModalOpen(false)}>
        <SectionTitle style={s.sheetTitle}>Alterar senha</SectionTitle>
        <BodyText style={s.sheetDesc}>
          Escolha uma senha forte com pelo menos 8 caracteres.
        </BodyText>

        <PasswordField
          label="Senha atual"
          placeholder="Digite sua senha atual"
          value={currentPassword}
          onChangeText={setCurrentPassword}
          autoComplete="password"
          textContentType="password"
          editable={!savingPassword}
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => newPassRef.current?.focus()}
        />

        <PasswordField
          ref={newPassRef}
          label="Nova senha"
          placeholder="Mínimo 8 caracteres"
          value={newPassword}
          onChangeText={setNewPassword}
          autoComplete="new-password"
          textContentType="newPassword"
          editable={!savingPassword}
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => confirmPassRef.current?.focus()}
          containerStyle={s.sheetFieldGap}
        />

        <PasswordField
          ref={confirmPassRef}
          label="Confirmar nova senha"
          placeholder="Repita a nova senha"
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          autoComplete="new-password"
          textContentType="newPassword"
          editable={!savingPassword}
          returnKeyType="done"
          submitBehavior="blurAndSubmit"
          onSubmitEditing={handleSavePassword}
          containerStyle={s.sheetFieldGap}
        />

        {passwordError ? (
          <AlertBanner variant="error" message={passwordError} style={s.sheetError} />
        ) : null}

        <DarkButton
          label="Atualizar senha"
          onPress={handleSavePassword}
          loading={savingPassword}
          style={s.sheetBtn}
        />
      </ModalSheet>
    </>
  );
}

const s = StyleSheet.create({
  body: {
    paddingHorizontal: spacing[5],
  },
  firstGroup: {
    marginTop: spacing[2],
  },
  sheetTitle: {
    marginBottom: 4,
  },
  sheetDesc: {
    marginBottom: spacing[5],
    lineHeight: 20,
  },
  sheetFieldGap: {
    marginTop: spacing[4],
  },
  sheetError: {
    marginTop: spacing[4],
  },
  sheetBtn: {
    marginTop: spacing[5],
  },
});
