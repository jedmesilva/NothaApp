import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { EditarIcon } from '@/components/icons/NothaIcons';
import { fonts, fontSize, radii, spacing, type AppPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/ThemeContext';
import {
  CollapsingScreen,
  DarkCard,
  LightCard,
  SectionTitle,
  BodyText,
  SeloBadge,
  BadgeProgressBar,
  getSeloIconComponent,
  ScalePressable,
  Skeleton,
} from '@/components/ds';
import { useAuth } from '@/contexts/AuthContext';
import { useProfile } from '@/hooks/useProfile';
import { useUserBadges } from '@/hooks/useUserBadges';

function getInitials(name: string): string {
  const trimmed = name.trim();
  if (!trimmed || trimmed === '—') return '?';
  return trimmed.charAt(0).toUpperCase();
}

export default function PerfilScreen() {
  const { colors: C } = useTheme();
  const s = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { data: profileData, isLoading: profileLoading } = useProfile();
  const { earned, upcoming, earnedCount, totalCount, isLoading: badgesLoading, isError: badgesError } = useUserBadges();

  const displayName = profileData?.user.name ?? user?.name ?? '—';
  const displayEmail =
    profileData?.user.email ??
    user?.email ??
    profileData?.user.phone ??
    profileData?.profile?.phone ??
    user?.phone ??
    '—';
  const initials = getInitials(displayName);

  return (
    <CollapsingScreen
      title="Perfil"
      onBack={() => router.back()}
      right={
        <ScalePressable
          variant="small"
          style={s.headerEditBtn}
          onPress={() => router.push('/dados-pessoais' as any)}
          hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
          accessibilityRole="button"
          accessibilityLabel="Editar dados"
        >
          <EditarIcon size={20} color={C.ink} strokeWidth={2} />
        </ScalePressable>
      }
      scrollContentStyle={{ paddingBottom: Math.max(insets.bottom, 20) + spacing[6] }}
    >
      <View style={s.body}>
          {/* Identidade */}
          <DarkCard style={s.identityCard}>
            <View style={s.identityRow}>
              <View style={s.avatar}>
                <Text style={s.avatarText}>{initials}</Text>
              </View>
              <View style={s.identityMeta}>
                {profileLoading && !user?.name ? (
                  <Skeleton tone="dark" width="60%" height={20} radius={radii.full} />
                ) : (
                  <Text style={s.name} numberOfLines={1}>{displayName}</Text>
                )}
                {profileLoading && !user?.email && !user?.phone ? (
                  <Skeleton tone="dark" width="48%" height={13} radius={radii.full} style={{ marginTop: 6 }} />
                ) : (
                  <Text style={s.email} numberOfLines={1}>{displayEmail}</Text>
                )}
              </View>
            </View>

            <View style={s.progressSection}>
              <View style={s.progressHeader}>
                <Text style={s.progressLabel}>Selos conquistados</Text>
                {badgesLoading ? (
                  <Skeleton tone="dark" width={48} height={13} radius={radii.full} />
                ) : (
                  <Text style={s.progressCount}>{badgesError ? '—' : `${earnedCount} de ${totalCount}`}</Text>
                )}
              </View>
              {badgesLoading ? (
                <Skeleton tone="dark" width="100%" height={8} radius={radii.full} />
              ) : badgesError ? null : (
                <BadgeProgressBar earned={earnedCount} total={totalCount} />
              )}
            </View>
          </DarkCard>

          {/* Conquistados */}
          <SectionTitle style={s.sectionTitle}>Seus selos</SectionTitle>
          {badgesLoading ? (
            <View style={s.earnedGrid}>
              {[0, 1].map((i) => (
                <View key={i} style={s.earnedCell}>
                  <LightCard style={s.earnedCard}>
                    <Skeleton width={80} height={80} radius={40} />
                    <Skeleton width="68%" height={13} radius={radii.full} style={{ marginTop: spacing[3] }} />
                  </LightCard>
                </View>
              ))}
            </View>
          ) : badgesError ? (
            <LightCard style={s.emptyCard}>
              <BodyText size={fontSize.md} style={s.emptyText}>
                Não foi possível carregar seus selos agora.
              </BodyText>
            </LightCard>
          ) : earned.length > 0 ? (
            <View style={s.earnedGrid}>
              {earned.map((badge) => (
                <View key={badge.id} style={s.earnedCell}>
                  <LightCard style={s.earnedCard}>
                    <SeloBadge icon={badge.icon} size={80} iconSize={28} />
                    <Text style={s.earnedLabel} numberOfLines={2}>{badge.nome}</Text>
                  </LightCard>
                </View>
              ))}
            </View>
          ) : (
            <LightCard style={s.emptyCard}>
              <BodyText size={fontSize.md} style={s.emptyText}>
                Conclua sua primeira conquista abaixo para ganhar seu primeiro selo.
              </BodyText>
            </LightCard>
          )}

          {/* Próximos selos */}
          {!badgesLoading && !badgesError && upcoming.length > 0 && (
            <>
              <SectionTitle style={s.sectionTitle}>Próximos selos</SectionTitle>
              <LightCard style={s.upcomingCard}>
                {upcoming.map((badge, idx) => {
                  const pct = badge.meta > 0 ? Math.min(100, Math.round((badge.atual / badge.meta) * 100)) : 0;
                  const UpcomingIcon = getSeloIconComponent(badge.icon);
                  return (
                    <View
                      key={badge.id}
                      style={[s.upcomingRow, idx > 0 && s.upcomingRowBorder]}
                    >
                      <View style={s.dashedIcon}>
                        <UpcomingIcon size={20} color={C.inkSoft} strokeWidth={1.8} />
                      </View>
                      <View style={s.upcomingMeta}>
                        <View style={s.upcomingTop}>
                          <Text style={s.upcomingName} numberOfLines={1}>{badge.nome}</Text>
                          <Text style={s.upcomingCount}>{badge.atual} de {badge.meta}</Text>
                        </View>
                        <Text style={s.upcomingRule}>{badge.regra}</Text>
                        <View style={s.progressTrack}>
                          <View style={[s.progressFill, { width: `${pct}%` }]} />
                        </View>
                      </View>
                    </View>
                  );
                })}
              </LightCard>
            </>
          )}
      </View>
    </CollapsingScreen>
  );
}

const makeStyles = (C: AppPalette) => StyleSheet.create({
  body: {
    paddingHorizontal: spacing[5],
    paddingTop: spacing[1],
  },

  identityCard: {
    marginHorizontal: 0,
    marginBottom: 0,
    padding: spacing[5],
    borderRadius: radii.cardLg,
  },
  identityRow: {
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
  identityMeta: {
    flex: 1,
    minWidth: 0,
  },
  name: {
    fontFamily: fonts.display,
    fontSize: fontSize['4xl'],
    color: '#FFFFFF',
    includeFontPadding: false,
  },
  email: {
    fontFamily: fonts.regular,
    fontSize: fontSize.md,
    color: C.onDarkMuted,
    marginTop: 2,
    includeFontPadding: false,
  },
  headerEditBtn: {
    width: 44,
    height: 44,
    marginRight: -10,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  progressSection: {
    marginTop: spacing[6],
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing[2],
  },
  progressLabel: {
    fontFamily: fonts.regular,
    fontSize: fontSize.md,
    color: C.onDarkMuted,
    includeFontPadding: false,
  },
  progressCount: {
    fontFamily: fonts.semibold,
    fontSize: fontSize.md,
    color: '#FFFFFF',
    includeFontPadding: false,
  },

  sectionTitle: {
    marginTop: 28,
    marginBottom: spacing[3],
  },

  earnedGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -6,
  },
  earnedCell: {
    width: '50%',
    paddingHorizontal: 6,
    paddingBottom: 12,
  },
  earnedCard: {
    marginHorizontal: 0,
    marginBottom: 0,
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[4],
    borderRadius: radii.xl,
    alignItems: 'center',
  },
  earnedLabel: {
    marginTop: spacing[3],
    fontFamily: fonts.semibold,
    fontSize: fontSize.md,
    color: C.ink,
    textAlign: 'center',
    lineHeight: 18,
  },

  emptyCard: {
    marginHorizontal: 0,
    marginBottom: 0,
    borderRadius: radii.xl,
    padding: spacing[4],
  },
  emptyText: {
    textAlign: 'center',
    lineHeight: 20,
  },

  upcomingCard: {
    marginHorizontal: 0,
    marginBottom: 0,
    borderRadius: radii.xl,
    paddingHorizontal: spacing[4],
    paddingVertical: 0,
  },
  upcomingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    paddingVertical: spacing[4],
  },
  upcomingRowBorder: {
    borderTopWidth: 1,
    borderTopColor: C.line,
  },
  dashedIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: C.dashedMuted,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  upcomingMeta: {
    flex: 1,
    minWidth: 0,
  },
  upcomingTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing[2],
  },
  upcomingName: {
    flex: 1,
    fontFamily: fonts.semibold,
    fontSize: fontSize.md,
    color: C.ink,
    includeFontPadding: false,
  },
  upcomingCount: {
    fontFamily: fonts.regular,
    fontSize: fontSize.sm,
    color: C.inkSoft,
    flexShrink: 0,
    includeFontPadding: false,
  },
  upcomingRule: {
    marginTop: 4,
    fontFamily: fonts.regular,
    fontSize: fontSize.sm,
    color: C.inkSoft,
    includeFontPadding: false,
  },
  progressTrack: {
    marginTop: spacing[2],
    height: 4,
    borderRadius: radii.full,
    backgroundColor: C.line,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: C.ink,
    borderRadius: radii.full,
  },
});
