/**
 * notha design system — barrel export.
 *
 * Import from here: `import { DarkCard, StatusBadge, PoolBar } from '@/components/ds'`
 */

export { DarkCard, LightCard, ListCard } from './Card';
export { StatusBadge } from './Badge';
export type { LoanStatus } from './Badge';
export { PoolBar, PoolLegend, ThinBar } from './ProgressBar';
export type { PoolSegment } from './ProgressBar';
export { PrimaryButton, DarkButton, GhostButton, ActionButton, ActionRow } from './Button';
export { DetailGrid } from './DetailGrid';
export type { DetailItem } from './DetailGrid';
export { BackButton } from './BackButton';
export { ModalSheet } from './ModalSheet';
export { Chip } from './Chip';
export { SplitRow } from './SplitRow';
export type { SplitCol } from './SplitRow';
export {
  Eyebrow,
  BigValue,
  SectionTitle,
  PageTitle,
  ScreenTitle,
  BodyText,
  DetailLabel,
} from './Typography';
export { ContaCard } from './ContaCard';
export type { ContaCardVariant, ContaCardProps } from './ContaCard';
export { InstallmentBadge } from './InstallmentBadge';
export type { InstallmentBadgeVariant } from './InstallmentBadge';
export { AlertBanner } from './AlertBanner';
export type { AlertBannerVariant } from './AlertBanner';
export { Timeline } from './Timeline';
export type { TimelineEvent, TimelineSubEvent } from './Timeline';
export { ConfirmDialog } from './ConfirmDialog';
export { InfoRows } from './InfoRows';
export type { InfoRowItem } from './InfoRows';
export { TextField, PasswordField, InlineField } from './Input';
export type { TextFieldProps, PasswordFieldProps, InlineFieldProps } from './Input';
export { ScreenContainer, ScreenTopBar, CollapsingScreen, FadeScrollView, BottomActionBar } from './ScreenLayout';
export type { CollapsingScreenProps, FadeScrollViewProps } from './ScreenLayout';
export { SeloBadge, BadgeProgressBar, getSeloIconComponent } from './SeloBadge';
export type { SeloIconName } from './SeloBadge';
export { MenuGroupCard } from './MenuList';
export type { MenuListItem } from './MenuList';
export { ScalePressable } from './ScalePressable';
export type { ScalePressableProps } from './ScalePressable';
export {
  Skeleton,
  HeroLimitSkeleton,
  ResumoEmprestimosSkeleton,
  LoanCardSkeleton,
  PositionCardSkeleton,
  OfferCardSkeleton,
  ExtratoSkeleton,
  NotificationListSkeleton,
  DetailScreenSkeleton,
  CarteiraSkeleton,
  TimelineSkeleton,
  FormSkeleton,
} from './Skeleton';
export type { SkeletonProps } from './Skeleton';
