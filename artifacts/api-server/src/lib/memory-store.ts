import bcrypt from "bcryptjs";
import type {
  LoanCycle,
  LoanStatus,
  LoanAuctionStatus,
  InstallmentStatus,
  PositionStatus,
  FundingOrderOfferStatus,
  WalletTransactionDirection,
  WalletTransactionStatus,
  WalletTransactionType,
  NotificationKind,
  FractionStatus,
  OfferEventStatus,
  LoanQuoteStatus,
  RegisteredAddressGeo,
  UserRoleType,
} from "@workspace/db";

export interface MemUser {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  emailVerifiedAt: Date | null;
  phoneVerifiedAt: Date | null;
  passwordHash: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface MemUserProfile {
  userId: string;
  cpf?: string | null;
  birthDate?: string | null;
  phone?: string | null;
  zipCode?: string | null;
  street?: string | null;
  streetNumber?: string | null;
  complement?: string | null;
  neighborhood?: string | null;
  city?: string | null;
  state?: string | null;
  registeredAddressGeo?: RegisteredAddressGeo;
  updatedAt: Date;
}

export interface MemWallet {
  id: string;
  userId: string;
  type: string;
  balanceCents: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface MemWalletTransaction {
  id: string;
  walletId: string;
  type: WalletTransactionType;
  direction: WalletTransactionDirection;
  amountCents: number;
  status: WalletTransactionStatus;
  pixKey: string | null;
  description: string | null;
  referenceId: string | null;
  createdAt: Date;
}

export interface MemBorrowerProfile {
  id: string;
  userId: string;
  status: "pending_review" | "active" | "suspended";
  documentStatus: "pending" | "under_review" | "approved" | "rejected";
  creditLimitCents: number;
  usedCreditCents: number;
  creditScore: number | null;
  riskTier: "aa" | "a" | "b" | "c" | "d" | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface MemInvestorProfile {
  id: string;
  userId: string;
  status: "pending_review" | "active" | "suspended";
  investorType?: "retail" | "qualified" | "professional";
  isQualifiedInvestor?: boolean;
  maxExposureCents?: number | null;
  autoInvestEnabled?: boolean;
  autoInvestMaxPerLoanCents?: number | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface MemLoan {
  id: string;
  borrowerId: string;
  amountCents: number;
  interestRatePct: number;
  termDays: number;
  cycle: LoanCycle;
  installmentsTotal: number;
  status: LoanStatus;
  contractId: string;
  grantedAt: Date | null;
  // P2P Auction fields
  auctionStatus?: LoanAuctionStatus;
  remainingAmountCents?: number;
  borrowerFixedRateBps?: number;
  minPlatformSpreadBps?: number;
  minStartingLenderRateBps?: number;
  currentOfferedRateBps?: number;
  rejectionCount?: number;
  auctionRound?: number;
  currentCapLoanBps?: number;
  minChunkSizeCents?: number;
  fundingExpiresAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface MemLoanInstallment {
  id: string;
  loanId: string;
  installmentNumber: number;
  dueDate: string;
  amountCents: number;
  status: InstallmentStatus;
  paidAt: Date | null;
  createdAt: Date;
}

export interface MemLoanEvent {
  id: string;
  loanId: string;
  eventType: string;
  actorId?: string | null;
  actorType: string;
  payload?: Record<string, unknown>;
  occurredAt: Date;
}

export interface MemOffer {
  id: string;
  loanId: string;
  investorId: string;
  fractionId?: string | null;
  minAmountCents: number;
  maxAmountCents: number;
  offeredAmountCents?: number | null;
  acceptedAmountCents: number | null;
  ratePct: number;
  status: FundingOrderOfferStatus;
  sentAt: Date;
  expiresAt: Date;
  respondedAt: Date | null;
  pushDismissedAt: Date | null;
  escalationRound: number;
  idempotencyKey?: string | null;
  actionLat?: number | null;
  actionLng?: number | null;
  actionCity?: string | null;
  actionNeighborhood?: string | null;
  actionCep?: string | null;
  locationAccuracyM?: number | null;
  geohashH3?: string | null;
  createdAt: Date;
}

export interface MemPosition {
  id: string;
  fundingOrderOfferId: string | null;
  parentPositionId: string | null;
  loanId: string;
  investorId: string;
  principalBalanceCents: number;
  originalPrincipalCents: number;
  totalReturnedCents: number;
  ratePct: number;
  walletTransactionId: string | null;
  status: PositionStatus;
  createdAt: Date;
}

export interface MemDistribution {
  id: string;
  positionId: string;
  amountCents: number;
  interestCents: number;
  principalCents: number;
  distributedAt: Date;
}

export interface MemPushToken {
  id: string;
  investorId: string;
  token: string;
  updatedAt: Date;
}

export interface MemNotification {
  id: string;
  userId: string;
  kind: NotificationKind;
  title: string;
  description: string;
  route: string | null;
  readAt: Date | null;
  createdAt: Date;
}

export interface MemPasswordResetToken {
  id: string;
  userId: string;
  channel: "email" | "phone" | "session";
  targetHash: string;
  tokenHash: string;
  attempts: number;
  maxAttempts: number;
  expiresAt: Date;
  usedAt: Date | null;
  createdAt: Date;
}

export interface MemFraction {
  id: string;
  loanId: string;
  offerId: string | null;
  lenderId: string;
  positionId: string | null;
  walletTransactionId: string | null;
  amountCents: number;
  acceptedRateBps: number;
  borrowerFixedRateBps: number;
  platformSpreadBps: number;
  round: number;
  status: FractionStatus;
  createdAt: Date;
  fundedAt: Date | null;
  settledAt: Date | null;
}

export interface MemOfferEvent {
  id: string;
  offerId: string;
  fractionId: string | null;
  loanId: string;
  lenderId: string;
  offerAmountCents: number;
  offeredRateBps: number;
  round: number;
  status: OfferEventStatus;
  dispatchedAt: Date;
  expiresAt: Date;
  respondedAt: Date | null;
  idempotencyKey: string | null;
  actionLat: number | null;
  actionLng: number | null;
  actionCity: string | null;
  actionNeighborhood: string | null;
  actionCep: string | null;
  locationAccuracyM: number | null;
  geohashH3: string | null;
  createdAt: Date;
}

export interface MemLoanQuote {
  id: string;
  userId: string;
  loanId: string | null;
  amountCents: number;
  termDays: number;
  cycle: LoanCycle;
  installmentsTotal: number;
  offeredRateBps: number;
  minStartingLenderRateBps: number;
  minPlatformSpreadBps: number;
  status: LoanQuoteStatus;
  calendarContextDate: string | null;
  regionCode: string;
  cityCode: string;
  requestLat: number | null;
  requestLng: number | null;
  requestCity: string | null;
  requestNeighborhood: string | null;
  requestCep: string | null;
  locationAccuracyM: number | null;
  geohashH3: string | null;
  expiresAt: Date;
  submittedAt: Date | null;
  createdAt: Date;
}

export interface MemCalendarContext {
  date: string;
  regionCode: string;
  cityCode: string;
  isHoliday: boolean;
  holidayScope: string | null;
  holidayName: string | null;
  isPaydayWindow: boolean;
  seasonalityTag: string | null;
  selicBps: number | null;
  cdiBps: number | null;
  externalEventTag: string | null;
  metadata: Record<string, unknown>;
  updatedAt: Date;
}

export interface MemUserMetrics {
  userId: string;
  roleType: UserRoleType;
  walletBalanceAvailableCents: number;
  isQualifiedInvestor: boolean;
  registeredAddressGeo: RegisteredAddressGeo;
  createdAtBorrower: Date | null;
  createdAtLender: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface MemBorrowerFeatures {
  borrowerId: string;
  creditLimitTotalCents: number;
  limitUtilizationPctAvg: number;
  reqAmountMinCents: number;
  reqAmountAvgCents: number;
  reqAmountMaxCents: number;
  fundedAmountMinCents: number;
  fundedAmountAvgCents: number;
  fundedAmountMaxCents: number;
  termDaysMin: number;
  termDaysAvg: number;
  termDaysMax: number;
  totalRequestedCents: number;
  totalFundedCents: number;
  fundingRatio: number;
  draftAbandonedCount: number;
  avgRateOnAbandonedBps: number;
  cancelRate: number;
  interestRatePaidMinBps: number;
  interestRatePaidAvgBps: number;
  interestRatePaidMaxBps: number;
  currentRiskScore: number;
  loanRequestFreqDays: number;
  preferredHourBucket: number | null;
  preferredWeekday: number | null;
  installmentOnTimeRate: number;
  loanPaidOffRate: number;
  installmentLateRate: number;
  loanLateRate: number;
  defaultRate: number;
  avgDaysToCure: number;
  updatedAt: Date;
}

export interface MemLenderFeatures {
  lenderId: string;
  acceptRate: number;
  rejectRate: number;
  inactionRate: number;
  acceptedAmountMinCents: number;
  acceptedAmountAvgCents: number;
  acceptedAmountMaxCents: number;
  rejectedAmountMinCents: number;
  rejectedAmountAvgCents: number;
  rejectedAmountMaxCents: number;
  acceptedRateMinBps: number;
  acceptedRateAvgBps: number;
  acceptedRateMaxBps: number;
  rejectedRateAvgBps: number;
  totalInvestedCents: number;
  totalRejectedCents: number;
  totalInactionCents: number;
  totalOffersSent: number;
  totalAccepted: number;
  totalRejected: number;
  totalInaction: number;
  updatedAt: Date;
}

export interface MemPairMetrics {
  lenderId: string;
  borrowerId: string;
  activeOpenBalanceCents: number;
  totalVolumeTransactedCents: number;
  loansCount: number;
  ordersCount: number;
  onTimeRatio: number;
  delayOrRejectPenalty: number;
  pairRelationshipScore: number;
  updatedAt: Date;
}

export interface MemIdempotencyKey {
  key: string;
  scope: string;
  userId: string;
  offerId: string | null;
  requestHash: string;
  statusCode: number;
  responseBody: Record<string, unknown>;
  createdAt: Date;
}

function isoDateOffset(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return d.toISOString().slice(0, 10);
}

function dateOffset(daysOffset: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return d;
}

function createSeededStore() {
  const rafaelPasswordHash = bcrypt.hashSync("notha1234", 10);
  const rafaelId = "user-rafael-1";
  const otherBorrowerUserId = "user-marina-2";
  const otherInvestorUserId = "user-lucas-3";

  const users: MemUser[] = [
    {
      id: rafaelId,
      name: "Rafael Silva",
      email: "rafael@notha.com.br",
      phone: "11998765432",
      emailVerifiedAt: dateOffset(-90),
      phoneVerifiedAt: null,
      passwordHash: rafaelPasswordHash,
      createdAt: dateOffset(-90),
      updatedAt: dateOffset(-2),
    },
    {
      id: otherBorrowerUserId,
      name: "Marina Costa",
      email: "marina@notha.com.br",
      phone: null,
      emailVerifiedAt: dateOffset(-60),
      phoneVerifiedAt: null,
      passwordHash: rafaelPasswordHash,
      createdAt: dateOffset(-60),
      updatedAt: dateOffset(-1),
    },
    {
      id: otherInvestorUserId,
      name: "Lucas Mendes",
      email: "lucas@notha.com.br",
      phone: null,
      emailVerifiedAt: dateOffset(-60),
      phoneVerifiedAt: null,
      passwordHash: rafaelPasswordHash,
      createdAt: dateOffset(-60),
      updatedAt: dateOffset(-1),
    },
  ];

  const userProfiles: MemUserProfile[] = [
    {
      userId: rafaelId,
      cpf: "123.456.789-00",
      birthDate: "1993-04-12",
      phone: "(11) 99876-5432",
      zipCode: "01310-100",
      street: "Av. Paulista",
      streetNumber: "1000",
      complement: "Apto 42",
      neighborhood: "Bela Vista",
      city: "São Paulo",
      state: "SP",
      registeredAddressGeo: {
        cep: "01310-100",
        bairro: "Bela Vista",
        cidade: "São Paulo",
        estado: "SP",
        regiao_ibge: "3550308",
        home_lat: -23.561414,
        home_lng: -46.655881,
      },
      updatedAt: dateOffset(-10),
    },
  ];

  const wallets: MemWallet[] = [
    {
      id: "wallet-rafael-1",
      userId: rafaelId,
      type: "main",
      balanceCents: 850000, // R$ 8.500,00
      createdAt: dateOffset(-90),
      updatedAt: dateOffset(-1),
    },
    {
      id: "wallet-lucas-3",
      userId: otherInvestorUserId,
      type: "main",
      balanceCents: 1200000, // R$ 12.000,00
      createdAt: dateOffset(-60),
      updatedAt: dateOffset(-1),
    },
  ];

  const walletTransactions: MemWalletTransaction[] = [
    {
      id: "tx-1",
      walletId: "wallet-rafael-1",
      type: "deposit",
      direction: "credit",
      amountCents: 300000,
      status: "completed",
      pixKey: "rafael@notha.com.br",
      description: "Depósito via Pix",
      referenceId: null,
      createdAt: dateOffset(-2),
    },
    {
      id: "tx-2",
      walletId: "wallet-rafael-1",
      type: "investment_return",
      direction: "credit",
      amountCents: 64000,
      status: "completed",
      pixKey: null,
      description: "Retorno de parcela EMP-2026-41002",
      referenceId: "pos-1",
      createdAt: dateOffset(-5),
    },
    {
      id: "tx-3",
      walletId: "wallet-rafael-1",
      type: "loan_payment",
      direction: "debit",
      amountCents: 27570,
      status: "completed",
      pixKey: null,
      description: "Pagamento de parcela EMP-2026-90214",
      referenceId: "loan-rafael-1",
      createdAt: dateOffset(-7),
    },
    {
      id: "tx-4",
      walletId: "wallet-rafael-1",
      type: "withdrawal",
      direction: "debit",
      amountCents: 150000,
      status: "completed",
      pixKey: "rafael@notha.com.br",
      description: "Saque via Pix",
      referenceId: null,
      createdAt: dateOffset(-14),
    },
  ];

  const borrowerProfiles: MemBorrowerProfile[] = [
    {
      id: "borrower-rafael-1",
      userId: rafaelId,
      status: "active",
      documentStatus: "approved",
      creditLimitCents: 1500000, // R$ 15.000,00
      usedCreditCents: 320000,   // R$ 3.200,00
      creditScore: 840,
      riskTier: "a",
      createdAt: dateOffset(-90),
      updatedAt: dateOffset(-1),
    },
    {
      id: "borrower-marina-2",
      userId: otherBorrowerUserId,
      status: "active",
      documentStatus: "approved",
      creditLimitCents: 1000000,
      usedCreditCents: 500000,
      creditScore: 790,
      riskTier: "b",
      createdAt: dateOffset(-60),
      updatedAt: dateOffset(-1),
    },
  ];

  const investorProfiles: MemInvestorProfile[] = [
    {
      id: "investor-rafael-1",
      userId: rafaelId,
      status: "active",
      investorType: "retail",
      isQualifiedInvestor: false,
      maxExposureCents: null,
      autoInvestEnabled: false,
      autoInvestMaxPerLoanCents: null,
      createdAt: dateOffset(-60),
      updatedAt: dateOffset(-1),
    },
    {
      id: "investor-lucas-3",
      userId: otherInvestorUserId,
      status: "active",
      investorType: "retail",
      isQualifiedInvestor: false,
      maxExposureCents: null,
      autoInvestEnabled: false,
      autoInvestMaxPerLoanCents: null,
      createdAt: dateOffset(-60),
      updatedAt: dateOffset(-1),
    },
  ];

  const loans: MemLoan[] = [
    {
      id: "loan-rafael-1",
      borrowerId: "borrower-rafael-1",
      amountCents: 320000,
      interestRatePct: 1200, // 12%
      termDays: 90,
      cycle: "semanal",
      installmentsTotal: 13,
      status: "active",
      contractId: "EMP-2026-90214",
      grantedAt: dateOffset(-42),
      createdAt: dateOffset(-45),
      updatedAt: dateOffset(-7),
    },
    {
      id: "loan-rafael-2",
      borrowerId: "borrower-rafael-1",
      amountCents: 180000,
      interestRatePct: 1400, // 14%
      termDays: 60,
      cycle: "mensal",
      installmentsTotal: 2,
      status: "settled",
      contractId: "EMP-2026-50077",
      grantedAt: dateOffset(-70),
      createdAt: dateOffset(-73),
      updatedAt: dateOffset(-10),
    },
    // Empréstimos de outros tomadores para o investidor Rafael investir/acompanhar
    {
      id: "loan-market-1",
      borrowerId: "borrower-marina-2",
      amountCents: 400000,
      interestRatePct: 1650, // 16.5%
      termDays: 90,
      cycle: "mensal",
      installmentsTotal: 3,
      status: "active",
      contractId: "EMP-2026-41002",
      grantedAt: dateOffset(-32),
      createdAt: dateOffset(-35),
      updatedAt: dateOffset(-2),
    },
    {
      id: "loan-market-2",
      borrowerId: "borrower-marina-2",
      amountCents: 250000,
      interestRatePct: 1420, // 14.2%
      termDays: 45,
      cycle: "semanal",
      installmentsTotal: 6,
      status: "funding",
      contractId: "EMP-2026-70398",
      grantedAt: null,
      auctionStatus: "FUNDING",
      remainingAmountCents: 130000,
      borrowerFixedRateBps: 1450,
      minPlatformSpreadBps: 30,
      minStartingLenderRateBps: 1420,
      currentOfferedRateBps: 1420,
      rejectionCount: 0,
      auctionRound: 1,
      currentCapLoanBps: 1000,
      minChunkSizeCents: 10000,
      fundingExpiresAt: dateOffset(2),
      createdAt: dateOffset(-1),
      updatedAt: dateOffset(-1),
    },
    {
      id: "loan-market-3",
      borrowerId: "borrower-marina-2",
      amountCents: 150000,
      interestRatePct: 1180, // 11.8%
      termDays: 30,
      cycle: "diario",
      installmentsTotal: 30,
      status: "funding",
      contractId: "EMP-2026-70451",
      grantedAt: null,
      auctionStatus: "OPEN",
      remainingAmountCents: 150000,
      borrowerFixedRateBps: 1210,
      minPlatformSpreadBps: 30,
      minStartingLenderRateBps: 1180,
      currentOfferedRateBps: 1180,
      rejectionCount: 0,
      auctionRound: 1,
      currentCapLoanBps: 1000,
      minChunkSizeCents: 10000,
      fundingExpiresAt: dateOffset(2),
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ];

  const loanInstallments: MemLoanInstallment[] = [
    // Parcelas do empréstimo ativo do Rafael (13 semanais, 6 pagas)
    ...Array.from({ length: 13 }, (_, idx) => {
      const n = idx + 1;
      const isPaid = n <= 6;
      return {
        id: `inst-r1-${n}`,
        loanId: "loan-rafael-1",
        installmentNumber: n,
        dueDate: isoDateOffset(-42 + n * 7),
        amountCents: 27570,
        status: (isPaid ? "paid" : "pending") as InstallmentStatus,
        paidAt: isPaid ? dateOffset(-42 + n * 7) : null,
        createdAt: dateOffset(-42),
      };
    }),
    // Parcelas do empréstimo quitado do Rafael
    ...[1, 2].map((n) => ({
      id: `inst-r2-${n}`,
      loanId: "loan-rafael-2",
      installmentNumber: n,
      dueDate: isoDateOffset(-70 + n * 30),
      amountCents: 102600,
      status: "paid" as InstallmentStatus,
      paidAt: dateOffset(-70 + n * 30),
      createdAt: dateOffset(-70),
    })),
    // Parcelas do ativo investido pelo Rafael (loan-market-1, 3 mensais, 1 paga)
    ...[1, 2, 3].map((n) => {
      const isPaid = n === 1;
      return {
        id: `inst-m1-${n}`,
        loanId: "loan-market-1",
        installmentNumber: n,
        dueDate: isoDateOffset(-32 + n * 30),
        amountCents: 155333,
        status: (isPaid ? "paid" : "pending") as InstallmentStatus,
        paidAt: isPaid ? dateOffset(-2) : null,
        createdAt: dateOffset(-32),
      };
    }),
  ];

  const loanEvents: MemLoanEvent[] = [
    {
      id: "ev-1",
      loanId: "loan-rafael-1",
      eventType: "loan_funding_started",
      actorType: "system",
      occurredAt: dateOffset(-44),
    },
    {
      id: "ev-2",
      loanId: "loan-market-2",
      eventType: "loan_funding_started",
      actorType: "system",
      occurredAt: dateOffset(-1),
    },
    {
      id: "ev-3",
      loanId: "loan-market-3",
      eventType: "loan_funding_started",
      actorType: "system",
      occurredAt: new Date(),
    },
  ];

  const offers: MemOffer[] = [
    {
      id: "offer-1",
      loanId: "loan-market-2",
      investorId: "investor-rafael-1",
      minAmountCents: 25000,
      maxAmountCents: 100000,
      acceptedAmountCents: null,
      ratePct: 1420,
      status: "pending",
      sentAt: dateOffset(-1),
      expiresAt: dateOffset(2),
      respondedAt: null,
      pushDismissedAt: null,
      escalationRound: 1,
      createdAt: dateOffset(-1),
    },
    {
      id: "offer-2",
      loanId: "loan-market-3",
      investorId: "investor-rafael-1",
      minAmountCents: 20000,
      maxAmountCents: 75000,
      acceptedAmountCents: null,
      ratePct: 1180,
      status: "pending",
      sentAt: new Date(),
      expiresAt: dateOffset(2),
      respondedAt: null,
      pushDismissedAt: null,
      escalationRound: 1,
      createdAt: new Date(),
    },
  ];

  const positions: MemPosition[] = [
    {
      id: "pos-1",
      fundingOrderOfferId: null,
      parentPositionId: null,
      loanId: "loan-market-1",
      investorId: "investor-rafael-1",
      principalBalanceCents: 133334,
      originalPrincipalCents: 200000,
      totalReturnedCents: 77667,
      ratePct: 1650,
      walletTransactionId: null,
      status: "active",
      createdAt: dateOffset(-32),
    },
    {
      id: "pos-2",
      fundingOrderOfferId: null,
      parentPositionId: null,
      loanId: "loan-market-2",
      investorId: "investor-lucas-3",
      principalBalanceCents: 120000,
      originalPrincipalCents: 120000,
      totalReturnedCents: 0,
      ratePct: 1420,
      walletTransactionId: null,
      status: "reserved",
      createdAt: dateOffset(-1),
    },
  ];

  const distributions: MemDistribution[] = [
    {
      id: "dist-1",
      positionId: "pos-1",
      amountCents: 77667,
      interestCents: 11001,
      principalCents: 66666,
      distributedAt: dateOffset(-2),
    },
  ];

  const revokedTokens = new Set<string>();
  const pushTokens: MemPushToken[] = [];

  const notifications: MemNotification[] = [
    {
      id: "notif-rafael-1",
      userId: rafaelId,
      kind: "oferta",
      title: "Nova oferta de investimento",
      description: "Oferta de até R$ 750,00 no contrato EMP-2026-70451 a 11,80%.",
      route: "/oferta-detalhe?id=offer-2",
      readAt: null,
      createdAt: new Date(),
    },
    {
      id: "notif-rafael-2",
      userId: rafaelId,
      kind: "vencimento",
      title: "Próxima parcela em aberto",
      description: "Parcela nº 7 de R$ 275,70 do contrato EMP-2026-90214 vence em breve.",
      route: "/emprestimo-detalhe?id=loan-rafael-1",
      readAt: null,
      createdAt: dateOffset(-1),
    },
    {
      id: "notif-rafael-3",
      userId: rafaelId,
      kind: "deposito",
      title: "Depósito recebido",
      description: "R$ 3.000,00 foram creditados no seu saldo via Pix.",
      route: "/conta",
      readAt: dateOffset(-2),
      createdAt: dateOffset(-2),
    },
    {
      id: "notif-rafael-4",
      userId: rafaelId,
      kind: "transferencia",
      title: "Saque realizado",
      description: "R$ 1.500,00 enviados para rafael@notha.com.br via Pix.",
      route: "/conta",
      readAt: dateOffset(-14),
      createdAt: dateOffset(-14),
    },
    {
      id: "notif-marina-1",
      userId: otherBorrowerUserId,
      kind: "emprestimo",
      title: "Empréstimo em captação",
      description: "Seu pedido EMP-2026-70451 de R$ 1.500,00 está captando recursos.",
      route: "/emprestimo-detalhe?id=loan-market-3",
      readAt: null,
      createdAt: new Date(),
    },
    {
      id: "notif-marina-2",
      userId: otherBorrowerUserId,
      kind: "emprestimo",
      title: "Empréstimo em captação",
      description: "Seu pedido EMP-2026-70398 de R$ 2.500,00 está captando recursos.",
      route: "/emprestimo-detalhe?id=loan-market-2",
      readAt: null,
      createdAt: dateOffset(-1),
    },
    {
      id: "notif-marina-3",
      userId: otherBorrowerUserId,
      kind: "vencimento",
      title: "Parcela paga com sucesso",
      description: "Recebemos o pagamento da parcela nº 1 de R$ 1.553,33 do contrato EMP-2026-41002.",
      route: "/emprestimo-detalhe?id=loan-market-1",
      readAt: dateOffset(-2),
      createdAt: dateOffset(-2),
    },
    {
      id: "notif-lucas-1",
      userId: otherInvestorUserId,
      kind: "oferta",
      title: "Investimento reservado",
      description: "Sua participação de R$ 1.200,00 em EMP-2026-70398 foi reservada.",
      route: "/ativo-detalhe?id=pos-2",
      readAt: dateOffset(-1),
      createdAt: dateOffset(-1),
    },
  ];

  const fractions: MemFraction[] = [
    {
      id: "frac-seed-1",
      loanId: "loan-market-1",
      offerId: null,
      lenderId: "investor-rafael-1",
      positionId: "pos-1",
      walletTransactionId: null,
      amountCents: 200000,
      acceptedRateBps: 1650,
      borrowerFixedRateBps: 1680,
      platformSpreadBps: 30,
      round: 1,
      status: "FUNDED",
      createdAt: dateOffset(-32),
      fundedAt: dateOffset(-32),
      settledAt: null,
    },
    {
      id: "frac-seed-2",
      loanId: "loan-market-2",
      offerId: null,
      lenderId: "investor-lucas-3",
      positionId: "pos-2",
      walletTransactionId: null,
      amountCents: 120000,
      acceptedRateBps: 1420,
      borrowerFixedRateBps: 1450,
      platformSpreadBps: 30,
      round: 1,
      status: "FUNDED",
      createdAt: dateOffset(-1),
      fundedAt: dateOffset(-1),
      settledAt: null,
    },
  ];

  const offerEvents: MemOfferEvent[] = offers.map((o) => ({
    id: `oev-seed-${o.id}`,
    offerId: o.id,
    fractionId: null,
    loanId: o.loanId,
    lenderId: o.investorId,
    offerAmountCents: o.offeredAmountCents ?? o.maxAmountCents,
    offeredRateBps: o.ratePct,
    round: o.escalationRound,
    status: "SENT",
    dispatchedAt: o.sentAt,
    expiresAt: o.expiresAt,
    respondedAt: null,
    idempotencyKey: null,
    actionLat: null,
    actionLng: null,
    actionCity: null,
    actionNeighborhood: null,
    actionCep: null,
    locationAccuracyM: null,
    geohashH3: null,
    createdAt: o.createdAt,
  }));

  const userMetrics: MemUserMetrics[] = [
    {
      userId: rafaelId,
      roleType: "HYBRID",
      walletBalanceAvailableCents: 850000,
      isQualifiedInvestor: false,
      registeredAddressGeo: userProfiles[0].registeredAddressGeo ?? {},
      createdAtBorrower: dateOffset(-90),
      createdAtLender: dateOffset(-60),
      createdAt: dateOffset(-90),
      updatedAt: dateOffset(-1),
    },
    {
      userId: otherBorrowerUserId,
      roleType: "BORROWER_ONLY",
      walletBalanceAvailableCents: 0,
      isQualifiedInvestor: false,
      registeredAddressGeo: {},
      createdAtBorrower: dateOffset(-60),
      createdAtLender: null,
      createdAt: dateOffset(-60),
      updatedAt: dateOffset(-1),
    },
    {
      userId: otherInvestorUserId,
      roleType: "LENDER_ONLY",
      walletBalanceAvailableCents: 1200000,
      isQualifiedInvestor: false,
      registeredAddressGeo: {},
      createdAtBorrower: null,
      createdAtLender: dateOffset(-60),
      createdAt: dateOffset(-60),
      updatedAt: dateOffset(-1),
    },
  ];

  const borrowerFeatures: MemBorrowerFeatures[] = [];

  const lenderFeatures: MemLenderFeatures[] = [
    {
      lenderId: "investor-rafael-1",
      acceptRate: 0.72,
      rejectRate: 0.18,
      inactionRate: 0.1,
      acceptedAmountMinCents: 10000,
      acceptedAmountAvgCents: 100000,
      acceptedAmountMaxCents: 1500000,
      rejectedAmountMinCents: 0,
      rejectedAmountAvgCents: 0,
      rejectedAmountMaxCents: 0,
      acceptedRateMinBps: 1180,
      acceptedRateAvgBps: 1420,
      acceptedRateMaxBps: 1650,
      rejectedRateAvgBps: 0,
      totalInvestedCents: 200000,
      totalRejectedCents: 0,
      totalInactionCents: 0,
      totalOffersSent: 5,
      totalAccepted: 3,
      totalRejected: 1,
      totalInaction: 1,
      updatedAt: dateOffset(-1),
    },
    {
      lenderId: "investor-lucas-3",
      acceptRate: 0.65,
      rejectRate: 0.25,
      inactionRate: 0.1,
      acceptedAmountMinCents: 10000,
      acceptedAmountAvgCents: 120000,
      acceptedAmountMaxCents: 1500000,
      rejectedAmountMinCents: 0,
      rejectedAmountAvgCents: 0,
      rejectedAmountMaxCents: 0,
      acceptedRateMinBps: 1200,
      acceptedRateAvgBps: 1420,
      acceptedRateMaxBps: 1500,
      rejectedRateAvgBps: 0,
      totalInvestedCents: 120000,
      totalRejectedCents: 0,
      totalInactionCents: 0,
      totalOffersSent: 4,
      totalAccepted: 2,
      totalRejected: 1,
      totalInaction: 1,
      updatedAt: dateOffset(-1),
    },
  ];

  const pairMetrics: MemPairMetrics[] = [
    {
      lenderId: "investor-rafael-1",
      borrowerId: "borrower-marina-2",
      activeOpenBalanceCents: 133334,
      totalVolumeTransactedCents: 200000,
      loansCount: 1,
      ordersCount: 1,
      onTimeRatio: 1,
      delayOrRejectPenalty: 0,
      pairRelationshipScore: 0.78,
      updatedAt: dateOffset(-2),
    },
    {
      lenderId: "investor-lucas-3",
      borrowerId: "borrower-marina-2",
      activeOpenBalanceCents: 120000,
      totalVolumeTransactedCents: 120000,
      loansCount: 1,
      ordersCount: 1,
      onTimeRatio: 1,
      delayOrRejectPenalty: 0,
      pairRelationshipScore: 0.65,
      updatedAt: dateOffset(-1),
    },
  ];

  const loanQuotes: MemLoanQuote[] = [];
  const calendarContext: MemCalendarContext[] = [
    {
      date: new Date().toISOString().slice(0, 10),
      regionCode: "BR",
      cityCode: "*",
      isHoliday: false,
      holidayScope: null,
      holidayName: null,
      isPaydayWindow: new Date().getDate() <= 7,
      seasonalityTag: null,
      selicBps: 1225,
      cdiBps: 1215,
      externalEventTag: null,
      metadata: {},
      updatedAt: new Date(),
    },
  ];
  const idempotencyKeys: MemIdempotencyKey[] = [];

  return {
    users,
    userProfiles,
    wallets,
    walletTransactions,
    borrowerProfiles,
    investorProfiles,
    loans,
    loanInstallments,
    loanEvents,
    offers,
    positions,
    distributions,
    revokedTokens,
    pushTokens,
    notifications,
    passwordResetTokens: [] as MemPasswordResetToken[],
    fractions,
    offerEvents,
    loanQuotes,
    calendarContext,
    userMetrics,
    borrowerFeatures,
    lenderFeatures,
    pairMetrics,
    idempotencyKeys,
  };
}

export const memoryStore = createSeededStore();
