import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TextInput,
  StyleSheet,
  Platform,
  Modal,
  Pressable,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Info } from 'lucide-react-native';
import { AdicionarIcon, RemoverIcon } from '@/components/icons/NothaIcons';
import { router } from 'expo-router';
import { fonts, fontSize, radii, spacing, type AppPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/ThemeContext';
import { ScreenTopBar, FadeScrollView, LightCard, SectionTitle, InfoRows, ScalePressable } from '@/components/ds';
import ValueSlider from '@/components/ValueSlider';
import StepSlider from '@/components/StepSlider';
import { addDays, formatData } from '@/data/loans';
import { useMarketRate } from '@/hooks/useMarketRate';
import { useBorrowerProfile } from '@/hooks/useBorrowerProfile';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------
const CICLOS = [
  { key: 'diario',  label: 'Diário',  dias: 1,  unidade: 'dia',    unidadePlural: 'dias',    genero: 'm', min: 5,  max: 360, quick: [10, 15, 30, 45, 60, 90, 180, 360] },
  { key: 'semanal', label: 'Semanal', dias: 7,  unidade: 'semana', unidadePlural: 'semanas', genero: 'f', min: 1,  max: 51,  quick: [2, 4, 8, 12, 26, 39, 51] },
  { key: 'mensal',  label: 'Mensal',  dias: 30, unidade: 'mês',    unidadePlural: 'meses',   genero: 'm', min: 1,  max: 12,  quick: [1, 2, 3, 6, 9, 12] },
] as const;

const TAXA_ANCHORS = [
  { dias: 5, taxa: 4 }, { dias: 10, taxa: 5 }, { dias: 15, taxa: 7 },
  { dias: 30, taxa: 10 }, { dias: 60, taxa: 15 }, { dias: 90, taxa: 19 },
  { dias: 180, taxa: 27 }, { dias: 360, taxa: 38 },
];

const LIMITE_CENTAVOS = 150_000; // R$ 1.500
const VALOR_MIN_CENTAVOS = 1_000;  // R$ 10

const taxaPorPrazo = (dias: number): number => {
  if (dias <= TAXA_ANCHORS[0].dias) return TAXA_ANCHORS[0].taxa;
  const last = TAXA_ANCHORS[TAXA_ANCHORS.length - 1];
  if (dias >= last.dias) return last.taxa;
  for (let i = 0; i < TAXA_ANCHORS.length - 1; i++) {
    const a = TAXA_ANCHORS[i], b = TAXA_ANCHORS[i + 1];
    if (dias >= a.dias && dias <= b.dias) {
      return a.taxa + ((dias - a.dias) / (b.dias - a.dias)) * (b.taxa - a.taxa);
    }
  }
  return last.taxa;
};

const fmtBRL = (n: number) =>
  n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });


const unidadeLabel = (ciclo: (typeof CICLOS)[number], n: number) =>
  n === 1 ? ciclo.unidade : ciclo.unidadePlural;

// ---------------------------------------------------------------------------
// Screen
// ---------------------------------------------------------------------------
export default function NovoEmprestimoScreen() {
  const { colors: C } = useTheme();
  const s = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === 'web' ? 20 : insets.top;

  const [valorCentavos, setValorCentavos] = useState(50_000); // R$ 500
  const [cicloKey, setCicloKey] = useState<'diario' | 'semanal' | 'mensal'>('semanal');
  const [numPeriodos, setNumPeriodos] = useState(8);
  const [prazoDraft, setPrazoDraft] = useState('8');

  // Limite real do tomador vindo do banco (disponível = total − já utilizado)
  const { data: profileData } = useBorrowerProfile();
  const limiteCentavos = profileData?.profile
    ? Math.max(VALOR_MIN_CENTAVOS, profileData.profile.creditLimitCents - profileData.profile.usedCreditCents)
    : LIMITE_CENTAVOS;

  // Quando o limite real carrega, clamp o valor selecionado para não excedê-lo
  useEffect(() => {
    setValorCentavos((prev) => Math.min(prev, limiteCentavos));
  }, [limiteCentavos]);

  // Ajuste de taxa por oferta/demanda de capital — calculado ao entrar na tela
  const { data: marketRate } = useMarketRate();
  const ajusteMercado = marketRate?.ajustePct ?? 0;

  const [taxaInfoVisible, setTaxaInfoVisible] = useState(false);
  const [isSliderDragging, setIsSliderDragging] = useState(false);

  const ciclo = CICLOS.find((c) => c.key === cicloKey)!;
  const prazoDias = numPeriodos * ciclo.dias;
  // Taxa base por prazo + ajuste de mercado (mínimo 1% para qualquer condição)
  const taxaTotal = Math.max(1, taxaPorPrazo(prazoDias) + ajusteMercado);
  const valorReais = valorCentavos / 100;

  const calc = useMemo(() => {
    const numParcelas = numPeriodos;
    const hoje = new Date();
    const totalAPagar = valorReais * (1 + taxaTotal / 100);
    const valorParcela = totalAPagar / numParcelas;
    const datasParcelas =
      numParcelas === 1
        ? [addDays(hoje, prazoDias)]
        : Array.from({ length: numParcelas }, (_, i) =>
            addDays(hoje, ((i + 1) * prazoDias) / numParcelas),
          );
    return {
      numParcelas,
      totalAPagar,
      valorParcela,
      primeiraParcela: datasParcelas[0],
      vencimentoFinal: datasParcelas[datasParcelas.length - 1],
    };
  }, [valorReais, prazoDias, numPeriodos, taxaTotal]);

  // Steppers
  const stepValor = (delta: number) =>
    setValorCentavos((p) =>
      Math.min(limiteCentavos, Math.max(VALOR_MIN_CENTAVOS, p + delta)),
    );

  const setPrazo = (n: number) => {
    const clamped = Math.min(ciclo.max, Math.max(ciclo.min, Math.round(n)));
    setNumPeriodos(clamped);
    setPrazoDraft(String(clamped));
  };

  const handleCicloChange = (key: 'diario' | 'semanal' | 'mensal') => {
    const novo = CICLOS.find((c) => c.key === key)!;
    const converted = Math.max(novo.min, Math.min(novo.max, Math.round(prazoDias / novo.dias)));
    setCicloKey(key);
    setNumPeriodos(converted);
    setPrazoDraft(String(converted));
  };

  const handleSolicitar = () => {
    router.push({
      pathname: '/aceite-contrato',
      params: {
        valorCentavos: String(valorCentavos),
        cicloKey,
        numPeriodos: String(numPeriodos),
        prazoDias: String(prazoDias),
        taxaTotal: String(taxaTotal.toFixed(1)),
        valorParcela: String(calc.valorParcela.toFixed(2)),
        totalAPagar: String(calc.totalAPagar.toFixed(2)),
        primeiraParcela: calc.primeiraParcela.toISOString(),
        vencimentoFinal: calc.vencimentoFinal.toISOString(),
      },
    });
  };

  return (
    <View style={[s.screen, { paddingTop: topPad }]}>
      {/* Header */}
      <ScreenTopBar title="Novo empréstimo" onBack={() => router.back()} />

      <FadeScrollView
        contentContainerStyle={{ paddingBottom: 110 + insets.bottom }}
        keyboardShouldPersistTaps="handled"
        scrollEnabled={!isSliderDragging}
      >
        {/* ── Hero dark card: valor ── */}
        <View style={s.heroCard}>
          <Text style={s.eyebrow}>Quanto você precisa?</Text>

          <View style={s.valueRow}>
            <View style={s.heroValueGroup}>
              <Text style={s.currencyPrefix}>R$</Text>
              <TextInput
                keyboardType="numeric"
                value={fmtBRL(valorReais)}
                onChangeText={(text) => {
                  const digits = text.replace(/\D/g, '');
                  const c = digits === '' ? 0 : Math.min(limiteCentavos, parseInt(digits, 10));
                  setValorCentavos(c);
                }}
                onBlur={() => setValorCentavos((p) => Math.max(VALOR_MIN_CENTAVOS, p))}
                style={s.heroInput}
                selectionColor="rgba(255,255,255,0.6)"
                placeholderTextColor={C.onDarkFaint}
                multiline={false}
                numberOfLines={1}
              />
            </View>
            <View style={s.stepperGroup}>
              <ScalePressable
                variant="small"
                style={[s.stepperBtn, valorCentavos <= VALOR_MIN_CENTAVOS && s.stepperBtnDisabled]}
                onPress={() => stepValor(-500)}
                disabled={valorCentavos <= VALOR_MIN_CENTAVOS}
              >
                <RemoverIcon size={16} color="#fff" strokeWidth={2.2} />
              </ScalePressable>
              <ScalePressable
                variant="small"
                style={[s.stepperBtn, valorCentavos >= limiteCentavos && s.stepperBtnDisabled]}
                onPress={() => stepValor(500)}
                disabled={valorCentavos >= limiteCentavos}
              >
                <AdicionarIcon size={16} color="#fff" strokeWidth={2.2} />
              </ScalePressable>
            </View>
          </View>

          {/* Slider */}
          <ValueSlider
            minCents={VALOR_MIN_CENTAVOS}
            maxCents={limiteCentavos}
            valueCents={valorCentavos}
            onChange={setValorCentavos}
            onDragChange={setIsSliderDragging}
            showValue={false}
            context="dark"
          />
        </View>

        {/* ── Plano de pagamento ── */}
        <View style={s.section}>
          <Text style={s.sectionLabel}>Plano de pagamento</Text>

          <View style={s.prazoCard}>
            {/* Ciclo */}
            <Text style={s.planBlockLabel}>Defina o ciclo de pagamento</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8 }}
            >
              {CICLOS.map((c) => (
                <ScalePressable
                  key={c.key}
                  style={[s.pill, cicloKey === c.key && s.pillActive]}
                  onPress={() => handleCicloChange(c.key)}
                >
                  <Text style={[s.pillText, cicloKey === c.key && s.pillTextActive]}>
                    {c.label}
                  </Text>
                </ScalePressable>
              ))}
            </ScrollView>

            <View style={s.divider} />

            {/* Prazo */}
            <Text style={s.planBlockLabel}>Defina a quantidade de parcelas</Text>
            <View style={s.prazoValueRow}>
              <View style={s.prazoValueGroup}>
                <View style={s.prazoInputWrap}>
                  <Text
                    style={[s.prazoInputText, s.prazoSizer]}
                    numberOfLines={1}
                    accessible={false}
                    importantForAccessibility="no"
                  >
                    {prazoDraft || '0'}
                  </Text>
                  <TextInput
                    key={cicloKey}
                    keyboardType="numeric"
                    maxLength={4}
                    multiline={false}
                    numberOfLines={1}
                    value={prazoDraft}
                    onChangeText={(raw) => {
                      const clean = raw.replace(/\D/g, '').slice(0, 4);
                      setPrazoDraft(clean);
                      const n = parseInt(clean, 10);
                      if (!isNaN(n) && n > 0) setNumPeriodos(Math.min(n, 3650));
                    }}
                    onBlur={() => {
                      const n = parseInt(prazoDraft, 10);
                      setPrazo(isNaN(n) ? numPeriodos : n);
                    }}
                    style={[s.prazoInputText, s.prazoInput]}
                    selectionColor={C.ink}
                  />
                </View>
                <Text style={s.prazoUnit} numberOfLines={1}>
                  {unidadeLabel(ciclo, numPeriodos)}
                </Text>
              </View>
              <View style={s.stepperGroup}>
                <ScalePressable
                  variant="small"
                  style={[s.prazoStepperBtn, numPeriodos <= ciclo.min && s.stepperBtnDisabled]}
                  onPress={() => setPrazo(numPeriodos - 1)}
                  disabled={numPeriodos <= ciclo.min}
                >
                  <RemoverIcon size={16} color={C.ink} strokeWidth={2.2} />
                </ScalePressable>
                <ScalePressable
                  variant="small"
                  style={[s.prazoStepperBtn, numPeriodos >= ciclo.max && s.stepperBtnDisabled]}
                  onPress={() => setPrazo(numPeriodos + 1)}
                  disabled={numPeriodos >= ciclo.max}
                >
                  <AdicionarIcon size={16} color={C.ink} strokeWidth={2.2} />
                </ScalePressable>
              </View>
            </View>

            {/* Prazo slider */}
            <StepSlider
              min={ciclo.min}
              max={ciclo.max}
              value={numPeriodos}
              onChange={setPrazo}
              onDragChange={setIsSliderDragging}
              formatMin={(n) => `${n} ${unidadeLabel(ciclo, n)}`}
              formatMax={(n) => `${n} ${unidadeLabel(ciclo, n)}`}
              style={{ marginTop: 10 }}
            />

            {/* Quick pills */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8, paddingTop: 14 }}
              style={s.quickPillRow}
            >
              {ciclo.quick.map((n) => (
                <ScalePressable
                  key={n}
                  style={[s.quickPill, numPeriodos === n && s.quickPillActive]}
                  onPress={() => setPrazo(n)}
                >
                  <Text style={[s.quickPillText, numPeriodos === n && s.quickPillTextActive]}>
                    {n} {unidadeLabel(ciclo, n)}
                  </Text>
                </ScalePressable>
              ))}
            </ScrollView>
          </View>
        </View>

        {/* ── Resumo ── */}
        <LightCard style={s.summaryCard}>
          <SectionTitle style={s.summaryTitle}>Resumo do empréstimo</SectionTitle>
          <Text style={s.planBlockLabel}>Você pagará</Text>
          <View style={s.summaryValueRow}>
            <Text style={s.summaryValue}>R$ {fmtBRL(calc.valorParcela)}</Text>
            <Text style={s.summaryValueUnit}>/{ciclo.unidade}</Text>
          </View>
          <Text style={s.summaryCycles}>
            durante {calc.numParcelas} {unidadeLabel(ciclo, calc.numParcelas)}
          </Text>

          <InfoRows
            items={[
              {
                label: ({ diario: 'Vencimentos diários', semanal: 'Vencimentos semanais', mensal: 'Vencimentos mensais' } as const)[cicloKey],
                value: `${calc.numParcelas}`,
              },
              {
                label: 'Taxa no período',
                value: `${taxaTotal.toFixed(1)}%`,
                onInfo: () => setTaxaInfoVisible(true),
              },
            ]}
          />

          <View style={s.totalRow}>
            <Text style={s.totalLabel}>Total a pagar</Text>
            <Text style={s.totalValue}>R$ {fmtBRL(calc.totalAPagar)}</Text>
          </View>
        </LightCard>
      </FadeScrollView>

      {/* Fixed CTA */}
      <View style={[s.ctaBar, { paddingBottom: Math.max(insets.bottom, 18) }]}>
        <ScalePressable style={s.ctaButton} onPress={handleSolicitar}>
          <Text style={s.ctaText}>Solicitar R$ {fmtBRL(valorReais)}</Text>
        </ScalePressable>
      </View>

      {/* Popover de informação sobre a taxa */}
      <Modal
        visible={taxaInfoVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setTaxaInfoVisible(false)}
      >
        <Pressable style={s.modalScrim} onPress={() => setTaxaInfoVisible(false)}>
          <Pressable style={s.modalCard} onPress={() => {}}>
            <View style={s.modalHeader}>
              <Info size={16} color={C.ink} strokeWidth={2} />
              <Text style={s.modalTitle}>Como a taxa é definida</Text>
            </View>
            <Text style={s.modalBody}>
              A taxa aplicada é calculada com base na oferta de capital disponível no mercado.
            </Text>
            <ScalePressable
              style={s.modalClose}
              onPress={() => setTaxaInfoVisible(false)}
            >
              <Text style={s.modalCloseText}>Entendi</Text>
            </ScalePressable>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------
const makeStyles = (C: AppPalette) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },

  // Hero dark card
  heroCard: {
    borderRadius: radii.hero,
    marginHorizontal: spacing[4],
    marginTop: 18,
    marginBottom: 14,
    padding: spacing[6],
    backgroundColor: C.heroBg,
    borderWidth: C.isDark ? 1 : 0,
    borderColor: C.heroBorder,
  },
  eyebrow: {
    fontSize: fontSize.sm,
    fontFamily: fonts.semibold,
    letterSpacing: 0.3,
    color: C.onDarkSoft,
    marginBottom: 10,
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 22,
  },
  heroValueGroup: { flexDirection: 'row', alignItems: 'baseline', gap: 6, flex: 1, minWidth: 0 },
  currencyPrefix: {
    fontFamily: fonts.display,
    fontSize: fontSize['5xl'],
    color: C.onDarkSoft,
  },
  heroInput: {
    fontFamily: fonts.display,
    fontSize: fontSize['7xl'],
    color: '#fff',
    letterSpacing: -1,
    paddingBottom: 3,
    flexShrink: 1,
    minWidth: 60,
    borderBottomWidth: 1.5,
    borderBottomColor: 'rgba(255,255,255,0.4)',
    outlineWidth: 0,
  } as any,

  // Steppers
  stepperGroup: { flexDirection: 'row', gap: 8, flexShrink: 0 },
  stepperBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: C.onDarkSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperBtnDisabled: { opacity: 0.3 },

  // Section
  section: { marginHorizontal: spacing[4], marginBottom: 14 },
  sectionLabel: {
    fontSize: fontSize.base,
    fontFamily: fonts.bold,
    color: C.ink,
    paddingHorizontal: 4,
    paddingBottom: 10,
  },

  // Plan card
  prazoCard: {
    borderRadius: radii.card,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.line,
    padding: spacing[5],
  },
  planBlockLabel: {
    fontSize: fontSize.xs,
    fontFamily: fonts.bold,
    color: C.inkFaint,
    letterSpacing: 0.3,
    textTransform: 'uppercase',
    marginBottom: 12,
  },
  divider: { height: 1, backgroundColor: C.line, marginVertical: 18 },

  // Ciclo pills
  pill: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: radii.full,
    backgroundColor: C.bg,
    borderWidth: 1,
    borderColor: C.line,
  },
  pillActive: { backgroundColor: C.ctaBg, borderColor: C.ctaBg },
  pillText: { fontSize: fontSize['base+'], fontFamily: fonts.semibold, color: C.inkSoft },
  pillTextActive: { color: C.ctaText },

  // Prazo row
  prazoValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 2,
  },
  prazoValueGroup: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
  },
  prazoInputWrap: {
    position: 'relative',
    minWidth: 38,
    paddingHorizontal: 6,
    paddingBottom: 3,
    borderBottomWidth: 1.5,
    borderBottomColor: C.line,
    flexShrink: 1,
    justifyContent: 'center',
  },
  prazoInputText: {
    fontFamily: fonts.display,
    fontSize: fontSize['7xl'],
    lineHeight: 40,
    letterSpacing: -0.5,
    includeFontPadding: false,
    ...(Platform.OS === 'web'
      ? { fontVariantNumeric: 'tabular-nums' }
      : null),
  } as any,
  prazoSizer: {
    opacity: 0,
  },
  prazoInput: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 3,
    paddingHorizontal: 2,
    paddingVertical: 0,
    margin: 0,
    color: C.ink,
    textAlign: 'center',
    textAlignVertical: 'center',
    outlineWidth: 0,
    ...(Platform.OS === 'web'
      ? { textOverflow: 'clip' }
      : null),
  } as any,
  prazoUnit: {
    fontSize: fontSize.lg,
    fontFamily: fonts.semibold,
    color: C.inkSoft,
    flexShrink: 0,
    includeFontPadding: false,
  },
  prazoStepperBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: C.chipMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Quick pills
  quickPillRow: { borderTopWidth: 1, borderTopColor: C.line, marginTop: 14 },
  quickPill: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: radii.full,
    backgroundColor: C.bg,
    borderWidth: 1,
    borderColor: C.line,
  },
  quickPillActive: { backgroundColor: C.ctaBg, borderColor: C.ctaBg },
  quickPillText: { fontSize: fontSize['sm+'], fontFamily: fonts.semibold, color: C.inkSoft },
  quickPillTextActive: { color: C.ctaText },

  // Summary card
  summaryCard: {
    marginBottom: spacing[4],
    paddingBottom: spacing[2],
  },
  summaryTitle: {
    marginBottom: spacing[3],
  },
  summaryValueRow: { flexDirection: 'row', alignItems: 'baseline', gap: 5, marginBottom: 6 },
  summaryValue: { fontFamily: fonts.display, fontSize: fontSize['6xl'], color: C.ink, letterSpacing: -0.5 },
  summaryValueUnit: { fontSize: fontSize.lg, fontFamily: fonts.semibold, color: C.inkFaint },
  summaryCycles: {
    fontFamily: fonts.display,
    fontSize: fontSize.lg,
    color: C.ink,
    marginBottom: 18,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: C.line,
  },
  totalLabel: { fontSize: fontSize['base+'], fontFamily: fonts.semibold, color: C.inkSoft, includeFontPadding: false },
  totalValue: { fontFamily: fonts.display, fontSize: fontSize.xl, color: C.ink, includeFontPadding: false },

  // Modal
  modalScrim: {
    flex: 1,
    backgroundColor: C.scrim,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing[6],
  },
  modalCard: {
    backgroundColor: C.cardElevated,
    borderRadius: radii.hero,
    padding: spacing[6],
    width: '100%',
    maxWidth: 400,
    borderWidth: C.isDark ? 1 : 0,
    borderColor: C.line,
  },
  modalHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  modalTitle: { fontFamily: fonts.bold, fontSize: fontSize.base, color: C.ink },
  modalBody: { fontFamily: fonts.regular, fontSize: fontSize['base+'], color: C.inkSoft, lineHeight: 22 },
  modalClose: {
    marginTop: 20,
    backgroundColor: C.ctaBg,
    borderRadius: radii.full,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCloseText: { fontFamily: fonts.semibold, fontSize: fontSize.base, color: C.ctaText },

  // CTA
  ctaBar: {
    paddingHorizontal: spacing[4],
    paddingTop: 14,
    backgroundColor: C.bg,
    borderTopWidth: 1,
    borderTopColor: C.line,
  },
  ctaButton: {
    backgroundColor: C.ctaBg,
    borderRadius: radii.full,
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaText: { fontFamily: fonts.semibold, fontSize: fontSize['lg+'], color: C.ctaText, letterSpacing: 0.1 },
});
