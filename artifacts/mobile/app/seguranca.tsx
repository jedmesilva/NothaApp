import React, { useState, useRef } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  TextInput,
  Keyboard,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { spacing, layout } from '@/constants/theme';
import {
  ScreenContainer,
  ScreenTopBar,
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

export default function SegurancaScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { showToast } = useToast();
  const { data: profileData } = useProfile();
  const updateProfile = useUpdateProfile();

  const currentPhone = profileData?.profile?.phone?.trim() || '';
  const currentEmail = profileData?.user.email ?? user?.email ?? '—';

  // Modal Telefone
  const [phoneModalOpen, setPhoneModalOpen] = useState(false);
  const [phoneDraft, setPhoneDraft] = useState('');
  const [phoneError, setPhoneError] = useState('');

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
    setPhoneDraft(currentPhone);
    setPhoneError('');
    setPhoneModalOpen(true);
  };

  const handleSavePhone = async () => {
    if (updateProfile.isPending) return;
    const trimmed = phoneDraft.trim();
    const digits = trimmed.replace(/\D/g, '');
    if (trimmed && digits.length < 10) {
      setPhoneError('Informe um telefone válido com DDD.');
      return;
    }
    Keyboard.dismiss();
    setPhoneError('');
    try {
      await updateProfile.mutateAsync({ phone: trimmed || undefined });
      setPhoneModalOpen(false);
      showToast({ title: 'Telefone atualizado', duration: 3000 });
    } catch (e: any) {
      setPhoneError(e?.message ?? 'Erro ao salvar telefone.');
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
      subtitle: currentPhone || 'Não informado',
      icon: 'phone',
      onPress: openPhoneModal,
    },
    {
      id: 'email',
      label: 'E-mail',
      subtitle: currentEmail,
      icon: 'mail',
      value: 'Principal',
      showChevron: false,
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
    <ScreenContainer>
      <ScreenTopBar title="Segurança" onBack={() => router.back()} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          s.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 20) + spacing[6] },
        ]}
      >
        <View style={s.inner}>
          <MenuGroupCard title="Acesso e contato" items={accessItems} style={s.firstGroup} />
          <MenuGroupCard title="Proteção adicional" items={protectionItems} />
        </View>
      </ScrollView>

      {/* Sheet: Telefone */}
      <ModalSheet visible={phoneModalOpen} onClose={() => setPhoneModalOpen(false)}>
        <SectionTitle style={s.sheetTitle}>Telefone</SectionTitle>
        <BodyText style={s.sheetDesc}>
          Use um número com DDD para contato e recuperação de acesso.
        </BodyText>

        <TextField
          label="Número com DDD"
          placeholder="(11) 99999-0000"
          value={phoneDraft}
          onChangeText={setPhoneDraft}
          keyboardType="phone-pad"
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
    </ScreenContainer>
  );
}

const s = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: spacing[5],
    paddingTop: spacing[2],
  },
  inner: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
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
