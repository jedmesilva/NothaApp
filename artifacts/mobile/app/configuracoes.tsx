import React, { useState } from 'react';
import {
  View,
  Text,
  Switch,
  StyleSheet,
  Platform,
  Linking,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import {
  Clock,
  Sparkles,
  ExternalLink,
  EyeOff,
  Palette,
  RefreshCw,
  Info,
  ChevronRight,
  Sun,
  Moon,
  Smartphone,
  History,
  type LucideIcon,
} from 'lucide-react-native';
import {
  CheckIcon,
  EmprestimoP2PIcon,
  InicioIcon,
  InvestimentoIcon,
  SaldoIcon,
  TransferirIcon,
  type NothaIconProps,
} from '@/components/icons/NothaIcons';
import { fonts, fontSize, radii, spacing, type AppPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/ThemeContext';
import {
  CollapsingScreen,
  ModalSheet,
  SectionTitle,
  BodyText,
  ScalePressable,
} from '@/components/ds';
import {
  useSettings,
  type ThemePreference,
  type DefaultStartArea,
} from '@/contexts/SettingsContext';
import { useToast } from '@/contexts/ToastContext';
import { useIsInvestorActive } from '@/hooks/useInvestorProfile';

const THEME_OPTIONS: {
  key: ThemePreference;
  label: string;
  desc: string;
  Icon: LucideIcon | React.ComponentType<NothaIconProps>;
}[] = [
  { key: 'light', label: 'Claro', desc: 'Visual claro padrão do aplicativo', Icon: Sun },
  { key: 'system', label: 'Sistema', desc: 'Acompanha a configuração do aparelho', Icon: Smartphone },
  { key: 'dark', label: 'Escuro', desc: 'Conforto visual em ambientes escuros', Icon: Moon },
];

const START_AREA_OPTIONS: {
  key: DefaultStartArea;
  label: string;
  desc: string;
  Icon: LucideIcon | React.ComponentType<NothaIconProps>;
}[] = [
  { key: 'saldo', label: 'Saldo', desc: 'Abre direto no saldo e extrato', Icon: SaldoIcon },
  { key: 'credito', label: 'Crédito', desc: 'Abre direto nos seus empréstimos', Icon: EmprestimoP2PIcon },
  { key: 'investir', label: 'Investimento', desc: 'Abre direto na sua carteira', Icon: InvestimentoIcon },
  { key: 'ultima', label: 'Última acessada', desc: 'Volta para onde você parou', Icon: History },
];

const THEME_LABEL: Record<ThemePreference, string> = {
  light: 'Claro',
  system: 'Sistema',
  dark: 'Escuro',
};

const START_AREA_LABEL: Record<DefaultStartArea, string> = {
  saldo: 'Saldo',
  credito: 'Crédito',
  investir: 'Investimento',
  ultima: 'Última acessada',
};

function BrandSwitch({
  value,
  onValueChange,
  accessibilityLabel,
}: {
  value: boolean;
  onValueChange: (val: boolean) => void;
  accessibilityLabel: string;
}) {
  const { colors: C } = useTheme();
  return (
    <Switch
      value={value}
      onValueChange={onValueChange}
      trackColor={{ false: C.line, true: C.ctaBg }}
      thumbColor={C.switchThumb}
      ios_backgroundColor={C.line}
      accessibilityLabel={accessibilityLabel}
      style={Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : undefined}
    />
  );
}

function SettingRow({
  Icon,
  label,
  subtitle,
  value,
  trailing,
  showChevron = false,
  onPress,
}: {
  Icon: LucideIcon | React.ComponentType<NothaIconProps>;
  label: string;
  subtitle?: string;
  value?: string;
  trailing?: React.ReactNode;
  showChevron?: boolean;
  onPress?: () => void;
}) {
  const { colors: C } = useTheme();
  const s = useThemedStyles(makeStyles);
  const inner = (
    <>
      <Icon size={20} color={C.ink} strokeWidth={2} style={s.icon} />
      <View style={s.textWrap}>
        <Text style={s.label} numberOfLines={1}>{label}</Text>
        {subtitle ? (
          <Text style={s.subtitle} numberOfLines={2}>{subtitle}</Text>
        ) : null}
      </View>
      {value ? (
        <Text style={s.value} numberOfLines={1}>{value}</Text>
      ) : null}
      {trailing}
      {showChevron ? (
        <ChevronRight size={18} color={C.inkSoft} strokeWidth={2} style={s.chevron} />
      ) : null}
    </>
  );

  if (onPress) {
    return (
      <ScalePressable style={s.row} onPress={onPress} accessibilityRole="button">
        {inner}
      </ScalePressable>
    );
  }
  return <View style={s.row}>{inner}</View>;
}

export default function ConfiguracoesScreen() {
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const { colors: C } = useTheme();
  const s = useThemedStyles(makeStyles);
  const {
    settings,
    setThemePreference,
    setDefaultStartArea,
    setHideValuesOnLaunch,
    setNotificationSetting,
  } = useSettings();

  const [themeSheetOpen, setThemeSheetOpen] = useState(false);
  const [startSheetOpen, setStartSheetOpen] = useState(false);
  const [clearingCache, setClearingCache] = useState(false);
  const { isInvestorActive } = useIsInvestorActive();

  const startAreaOptions = isInvestorActive
    ? START_AREA_OPTIONS
    : START_AREA_OPTIONS.filter((opt) => opt.key !== 'investir');
  const effectiveStartArea: DefaultStartArea =
    !isInvestorActive && settings.defaultStartArea === 'investir'
      ? 'credito'
      : settings.defaultStartArea;

  const appVersion = Constants.expoConfig?.version ?? '1.0.0';

  const handleOpenSystemNotifications = async () => {
    try {
      await Linking.openSettings();
    } catch {
      showToast({ title: 'Não foi possível abrir os ajustes do aparelho', duration: 2500 });
    }
  };

  const handleClearCache = async () => {
    if (clearingCache) return;
    setClearingCache(true);
    try {
      await queryClient.invalidateQueries();
      showToast({ title: 'Dados atualizados e cache limpo', duration: 2500 });
    } finally {
      setClearingCache(false);
    }
  };

  const handleSelectTheme = (pref: ThemePreference) => {
    setThemePreference(pref);
    setThemeSheetOpen(false);
    showToast({ title: `Tema alterado: ${THEME_LABEL[pref]}`, duration: 2200 });
  };

  const handleSelectStartArea = (area: DefaultStartArea) => {
    setDefaultStartArea(area);
    setStartSheetOpen(false);
    showToast({ title: `Tela inicial: ${START_AREA_LABEL[area]}`, duration: 2200 });
  };

  return (
    <>
      <CollapsingScreen
        title="Configurações"
        subtitle="Ajuste notificações, preferências e aparência do app"
        onBack={() => router.back()}
        scrollContentStyle={{ paddingBottom: Math.max(insets.bottom, 20) + spacing[6] }}
      >
        <View style={s.body}>
          {/* Aparência */}
          <View style={[s.group, s.firstGroup]}>
            <Text style={s.groupTitle}>Aparência</Text>
            <View style={s.card}>
              <SettingRow
                Icon={Palette}
                label="Tema"
                subtitle={
                  settings.themePreference === 'system'
                    ? 'Acompanha a configuração do aparelho'
                    : settings.themePreference === 'dark'
                      ? 'Visual escuro ativo'
                      : 'Visual claro ativo'
                }
                value={THEME_LABEL[settings.themePreference]}
                showChevron
                onPress={() => setThemeSheetOpen(true)}
              />
            </View>
          </View>

          {/* Notificações */}
          <View style={s.group}>
            <Text style={s.groupTitle}>Notificações</Text>
            <View style={s.card}>
              <SettingRow
                Icon={Clock}
                label="Vencimentos e parcelas"
                subtitle="Lembretes antes do prazo e confirmações"
                trailing={
                  <BrandSwitch
                    value={settings.notifications.vencimentos}
                    onValueChange={(v) => setNotificationSetting('vencimentos', v)}
                    accessibilityLabel="Notificações de vencimentos e parcelas"
                  />
                }
              />
              {isInvestorActive && (
                <>
                  <View style={s.divider} />
                  <SettingRow
                    Icon={InvestimentoIcon}
                    label="Novas ofertas"
                    subtitle="Alertas de oportunidades de investimento"
                    trailing={
                      <BrandSwitch
                        value={settings.notifications.ofertas}
                        onValueChange={(v) => setNotificationSetting('ofertas', v)}
                        accessibilityLabel="Notificações de novas ofertas"
                      />
                    }
                  />
                </>
              )}
              <View style={s.divider} />
              <SettingRow
                Icon={TransferirIcon}
                label="Movimentações da conta"
                subtitle="Depósitos, saques e créditos recebidos"
                trailing={
                  <BrandSwitch
                    value={settings.notifications.movimentacoes}
                    onValueChange={(v) => setNotificationSetting('movimentacoes', v)}
                    accessibilityLabel="Notificações de movimentações da conta"
                  />
                }
              />
              <View style={s.divider} />
              <SettingRow
                Icon={Sparkles}
                label="Novidades e avisos"
                subtitle="Melhorias e comunicados da plataforma"
                trailing={
                  <BrandSwitch
                    value={settings.notifications.novidades}
                    onValueChange={(v) => setNotificationSetting('novidades', v)}
                    accessibilityLabel="Notificações de novidades e avisos"
                  />
                }
              />
              {Platform.OS !== 'web' && (
                <>
                  <View style={s.divider} />
                  <SettingRow
                    Icon={ExternalLink}
                    label="Permissões do aparelho"
                    subtitle="Gerenciar alertas nas configurações do sistema"
                    showChevron
                    onPress={handleOpenSystemNotifications}
                  />
                </>
              )}
            </View>
          </View>

          {/* Preferências */}
          <View style={s.group}>
            <Text style={s.groupTitle}>Preferências</Text>
            <View style={s.card}>
              <SettingRow
                Icon={EyeOff}
                label="Ocultar valores ao abrir"
                subtitle="Inicia saldos e montantes mascarados"
                trailing={
                  <BrandSwitch
                    value={settings.hideValuesOnLaunch}
                    onValueChange={setHideValuesOnLaunch}
                    accessibilityLabel="Ocultar valores ao abrir o aplicativo"
                  />
                }
              />
              <View style={s.divider} />
              <SettingRow
                Icon={InicioIcon}
                label="Tela inicial"
                subtitle="Escolha onde o app abre ao entrar"
                value={START_AREA_LABEL[effectiveStartArea]}
                showChevron
                onPress={() => setStartSheetOpen(true)}
              />
            </View>
          </View>

          {/* Sobre */}
          <View style={s.group}>
            <Text style={s.groupTitle}>Sobre</Text>
            <View style={s.card}>
              <SettingRow
                Icon={RefreshCw}
                label="Atualizar dados e limpar cache"
                subtitle={clearingCache ? 'Atualizando...' : 'Recarrega informações sem sair da conta'}
                showChevron
                onPress={handleClearCache}
              />
              <View style={s.divider} />
              <SettingRow
                Icon={Info}
                label="Versão do app"
                value={`v${appVersion}`}
              />
            </View>
          </View>
        </View>
      </CollapsingScreen>

      {/* Sheet: Tema */}
      <ModalSheet visible={themeSheetOpen} onClose={() => setThemeSheetOpen(false)}>
        <SectionTitle style={s.sheetTitle}>Aparência</SectionTitle>
        <BodyText style={s.sheetDesc}>
          Escolha como o aplicativo deve ser exibido.
        </BodyText>
        <View style={s.sheetList}>
          {THEME_OPTIONS.map((opt, idx) => {
            const selected = settings.themePreference === opt.key;
            return (
              <React.Fragment key={opt.key}>
                {idx > 0 && <View style={s.divider} />}
                <ScalePressable
                  style={s.optionRow}
                  onPress={() => handleSelectTheme(opt.key)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                >
                  <View style={[s.optionIcon, selected && s.optionIconActive]}>
                    <opt.Icon
                      size={18}
                      color={selected ? '#FFFFFF' : C.ink}
                      strokeWidth={2}
                    />
                  </View>
                  <View style={s.textWrap}>
                    <Text style={s.optionLabel}>{opt.label}</Text>
                    <Text style={s.optionDesc}>{opt.desc}</Text>
                  </View>
                  {selected && <CheckIcon size={18} color={C.ink} strokeWidth={2.5} />}
                </ScalePressable>
              </React.Fragment>
            );
          })}
        </View>
      </ModalSheet>

      {/* Sheet: Tela inicial */}
      <ModalSheet visible={startSheetOpen} onClose={() => setStartSheetOpen(false)}>
        <SectionTitle style={s.sheetTitle}>Tela inicial</SectionTitle>
        <BodyText style={s.sheetDesc}>
          Defina qual área deve aparecer primeiro quando você abrir o aplicativo.
        </BodyText>
        <View style={s.sheetList}>
          {startAreaOptions.map((opt, idx) => {
            const selected = effectiveStartArea === opt.key;
            return (
              <React.Fragment key={opt.key}>
                {idx > 0 && <View style={s.divider} />}
                <ScalePressable
                  style={s.optionRow}
                  onPress={() => handleSelectStartArea(opt.key)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                >
                  <View style={[s.optionIcon, selected && s.optionIconActive]}>
                    <opt.Icon
                      size={18}
                      color={selected ? '#FFFFFF' : C.ink}
                      strokeWidth={2}
                    />
                  </View>
                  <View style={s.textWrap}>
                    <Text style={s.optionLabel}>{opt.label}</Text>
                    <Text style={s.optionDesc}>{opt.desc}</Text>
                  </View>
                  {selected && <CheckIcon size={18} color={C.ink} strokeWidth={2.5} />}
                </ScalePressable>
              </React.Fragment>
            );
          })}
        </View>
      </ModalSheet>
    </>
  );
}

const makeStyles = (C: AppPalette) => StyleSheet.create({
  body: {
    paddingHorizontal: spacing[5],
  },
  group: {
    marginTop: spacing[6],
  },
  firstGroup: {
    marginTop: spacing[2],
  },
  groupTitle: {
    fontFamily: fonts.semibold,
    fontSize: fontSize.md,
    color: C.inkSoft,
    paddingHorizontal: 4,
    marginBottom: spacing[2],
    includeFontPadding: false,
  },
  card: {
    backgroundColor: C.card,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: C.line,
    paddingHorizontal: spacing[4],
    overflow: 'hidden',
  },
  divider: {
    height: 1,
    backgroundColor: C.line,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    minHeight: 60,
    paddingVertical: 12,
  },
  icon: {
    flexShrink: 0,
  },
  textWrap: {
    flex: 1,
    minWidth: 0,
  },
  label: {
    fontFamily: fonts.medium,
    fontSize: fontSize.md,
    color: C.ink,
    includeFontPadding: false,
  },
  subtitle: {
    fontFamily: fonts.regular,
    fontSize: fontSize.xs,
    color: C.inkSoft,
    marginTop: 3,
    lineHeight: 16,
  },
  value: {
    fontFamily: fonts.regular,
    fontSize: fontSize.xs,
    color: C.inkFaint,
    flexShrink: 0,
    includeFontPadding: false,
  },
  chevron: {
    flexShrink: 0,
  },
  sheetTitle: {
    marginBottom: 4,
  },
  sheetDesc: {
    marginBottom: spacing[4],
    lineHeight: 20,
  },
  sheetList: {
    backgroundColor: C.card,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: C.line,
    paddingHorizontal: spacing[4],
    overflow: 'hidden',
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    paddingVertical: 14,
  },
  optionIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: C.chipMuted,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  optionIconActive: {
    backgroundColor: C.ctaBg,
  },
  optionLabel: {
    fontFamily: fonts.semibold,
    fontSize: fontSize.md,
    color: C.ink,
    includeFontPadding: false,
  },
  optionDesc: {
    fontFamily: fonts.regular,
    fontSize: fontSize.xs,
    color: C.inkSoft,
    marginTop: 2,
    includeFontPadding: false,
  },
});
