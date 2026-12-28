import React, { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ChevronRight,
  LogOut,
  DollarSign,
  Shield,
  Settings,
  HelpCircle,
  FileText,
} from 'lucide-react-native';
import { NotificacoesIcon } from '@/components/icons/NothaIcons';
import { router } from 'expo-router';
import { fonts, fontSize, radii, spacing, type AppPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/ThemeContext';
import {
  CollapsingScreen,
  DarkCard,
  BadgeProgressBar,
  MenuGroupCard,
  ConfirmDialog,
  ScalePressable,
  type MenuListItem,
} from '@/components/ds';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { useProfile } from '@/hooks/useProfile';
import { useUserBadges } from '@/hooks/useUserBadges';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export interface MenuViewProps {
  onBack?: () => void;
  onNavigateSaldo?: () => void;
}

export default function MenuView({ onBack, onNavigateSaldo }: MenuViewProps) {
  const { colors: C } = useTheme();
  const s = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const { data: profileData } = useProfile();
  const { earnedCount, totalCount } = useUserBadges();

  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const displayName = profileData?.user.name ?? user?.name ?? '—';
  const initials = getInitials(displayName);

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else {
      router.back();
    }
  };

  const handleConfirmLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      setLogoutDialogOpen(false);
    } finally {
      setLoggingOut(false);
    }
  };

  const soon = (label: string) => {
    showToast({ title: `${label} em breve`, duration: 2500 });
  };

  const contaItems: MenuListItem[] = [
    {
      id: 'saldo',
      label: 'Saldo e extrato',
      icon: DollarSign,
      onPress: () => {
        if (onNavigateSaldo) {
          onNavigateSaldo();
        } else {
          router.push('/conta' as any);
        }
      },
    },
    { id: 'seguranca', label: 'Segurança', icon: Shield, onPress: () => router.push('/seguranca' as any) },
  ];

  const appItems: MenuListItem[] = [
    { id: 'notificacoes', label: 'Notificações', icon: NotificacoesIcon, onPress: () => router.push('/notificacoes' as any) },
    { id: 'configuracoes', label: 'Configurações', icon: Settings, onPress: () => router.push('/configuracoes' as any) },
  ];

  const suporteItems: MenuListItem[] = [
    { id: 'ajuda', label: 'Ajuda', icon: HelpCircle, onPress: () => router.push('/emprestimo-ajuda' as any) },
    { id: 'termos', label: 'Termos e privacidade', icon: FileText, onPress: () => soon('Termos e privacidade') },
  ];

  return (
    <>
      <CollapsingScreen
        title="Menu"
        onBack={handleBack}
        nestedScrollEnabled
        scrollContentStyle={{ paddingBottom: Math.max(insets.bottom, 20) + spacing[6] }}
      >
        <View style={s.body}>
          {/* Prévia do perfil — o card inteiro abre a tela de Perfil */}
          <ScalePressable onPress={() => router.push('/perfil' as any)}>
            <DarkCard style={s.profileCard}>
              <View style={s.profileRow}>
                <View style={s.avatar}>
                  <Text style={s.avatarText}>{initials}</Text>
                </View>
                <View style={s.profileMeta}>
                  <Text style={s.profileName} numberOfLines={1}>{displayName}</Text>
                  <Text style={s.profileSub}>Ver perfil</Text>
                </View>
                <ChevronRight size={20} color="#FFFFFF" strokeWidth={2} />
              </View>

              <View style={s.badgeRow}>
                <BadgeProgressBar earned={earnedCount} total={totalCount} style={s.badgeBar} />
                <Text style={s.badgeCaption}>{earnedCount} de {totalCount} selos</Text>
              </View>
            </DarkCard>
          </ScalePressable>

          <MenuGroupCard title="Conta" items={contaItems} />
          <MenuGroupCard title="Aplicativo" items={appItems} />
          <MenuGroupCard title="Suporte" items={suporteItems} />

          <ScalePressable
            style={s.logoutBtn}
            onPress={() => setLogoutDialogOpen(true)}
            disabled={loggingOut}
            accessibilityRole="button"
          >
            <LogOut size={18} color={C.red} strokeWidth={2} />
            <Text style={s.logoutText}>Sair da conta</Text>
          </ScalePressable>
        </View>
      </CollapsingScreen>

      <ConfirmDialog
        visible={logoutDialogOpen}
        title="Sair da conta"
        description="Tem certeza que deseja sair da sua conta?"
        confirmLabel="Sair"
        cancelLabel="Cancelar"
        variant="danger"
        loading={loggingOut}
        onConfirm={handleConfirmLogout}
        onCancel={() => setLogoutDialogOpen(false)}
      />
    </>
  );
}

const makeStyles = (C: AppPalette) => StyleSheet.create({
  body: {
    paddingHorizontal: spacing[5],
    paddingTop: spacing[1],
  },
  profileCard: {
    marginHorizontal: 0,
    marginBottom: 0,
    padding: spacing[5],
    borderRadius: radii.cardLg,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[4],
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  avatarText: {
    fontFamily: fonts.display,
    fontSize: fontSize['3xl'],
    color: '#15301f',
    includeFontPadding: false,
  },
  profileMeta: {
    flex: 1,
    minWidth: 0,
  },
  profileName: {
    fontFamily: fonts.display,
    fontSize: fontSize['4xl'],
    color: '#FFFFFF',
    includeFontPadding: false,
  },
  profileSub: {
    fontFamily: fonts.regular,
    fontSize: fontSize.md,
    color: C.onDarkMuted,
    marginTop: 2,
    includeFontPadding: false,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    marginTop: spacing[5],
  },
  badgeBar: {
    flex: 1,
  },
  badgeCaption: {
    fontFamily: fonts.regular,
    fontSize: fontSize.sm,
    color: C.onDarkMuted,
    flexShrink: 0,
    includeFontPadding: false,
  },
  logoutBtn: {
    marginTop: spacing[6],
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing[2],
  },
  logoutText: {
    fontFamily: fonts.semibold,
    fontSize: fontSize.md,
    color: C.red,
    includeFontPadding: false,
  },
});
