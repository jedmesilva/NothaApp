import { sql } from "drizzle-orm";
import {
  db,
  hasDatabase,
  usersTable,
  userProfilesTable,
  walletsTable,
  walletTransactionsTable,
  borrowerProfilesTable,
  investorProfilesTable,
  loansTable,
  loanInstallmentsTable,
  loanEventsTable,
  fundingOrderOffersTable,
  positionsTable,
  installmentPaymentsTable,
  installmentPaymentDistributionsTable,
  notificationsTable,
} from "@workspace/db";
import { memoryStore } from "./memory-store.js";
import { logger } from "./logger.js";

export async function ensureSeedData(): Promise<boolean> {
  if (!hasDatabase) return false;

  const existing = await db.select({ id: usersTable.id }).from(usersTable).limit(1);
  if (existing.length > 0) {
    return false;
  }

  await db.transaction(async (tx) => {
    await tx
      .insert(usersTable)
      .values(
        memoryStore.users.map((u) => ({
          id: u.id,
          name: u.name,
          email: u.email,
          phone: u.phone,
          emailVerifiedAt: u.emailVerifiedAt,
          phoneVerifiedAt: u.phoneVerifiedAt,
          passwordHash: u.passwordHash,
          createdAt: u.createdAt,
          updatedAt: u.updatedAt,
        })),
      )
      .onConflictDoNothing();

    await tx
      .insert(userProfilesTable)
      .values(
        memoryStore.userProfiles.map((p) => ({
          userId: p.userId,
          cpf: p.cpf ?? null,
          birthDate: p.birthDate ?? null,
          phone: p.phone ?? null,
          zipCode: p.zipCode ?? null,
          street: p.street ?? null,
          streetNumber: p.streetNumber ?? null,
          complement: p.complement ?? null,
          neighborhood: p.neighborhood ?? null,
          city: p.city ?? null,
          state: p.state ?? null,
          updatedAt: p.updatedAt,
        })),
      )
      .onConflictDoNothing();

    await tx
      .insert(walletsTable)
      .values(
        memoryStore.wallets.map((w) => ({
          id: w.id,
          userId: w.userId,
          type: w.type as "main" | "sub",
          balanceCents: w.balanceCents,
          createdAt: w.createdAt,
          updatedAt: w.updatedAt,
        })),
      )
      .onConflictDoNothing();

    await tx
      .insert(walletTransactionsTable)
      .values(
        memoryStore.walletTransactions.map((t) => ({
          id: t.id,
          walletId: t.walletId,
          type: t.type,
          direction: t.direction,
          amountCents: t.amountCents,
          status: t.status,
          pixKey: t.pixKey,
          description: t.description,
          referenceId: t.referenceId,
          createdAt: t.createdAt,
        })),
      )
      .onConflictDoNothing();

    await tx
      .insert(borrowerProfilesTable)
      .values(
        memoryStore.borrowerProfiles.map((b) => ({
          id: b.id,
          userId: b.userId,
          status: b.status,
          documentStatus: b.documentStatus,
          creditLimitCents: b.creditLimitCents,
          usedCreditCents: b.usedCreditCents,
          creditScore: b.creditScore,
          riskTier: b.riskTier,
          createdAt: b.createdAt,
          updatedAt: b.updatedAt,
        })),
      )
      .onConflictDoNothing();

    await tx
      .insert(investorProfilesTable)
      .values(
        memoryStore.investorProfiles.map((inv) => ({
          id: inv.id,
          userId: inv.userId,
          status: inv.status,
          createdAt: inv.createdAt,
          updatedAt: inv.updatedAt,
        })),
      )
      .onConflictDoNothing();

    await tx
      .insert(loansTable)
      .values(
        memoryStore.loans.map((l) => ({
          id: l.id,
          borrowerId: l.borrowerId,
          amountCents: l.amountCents,
          interestRatePct: l.interestRatePct,
          termDays: l.termDays,
          cycle: l.cycle,
          installmentsTotal: l.installmentsTotal,
          status: l.status,
          contractId: l.contractId,
          grantedAt: l.grantedAt,
          createdAt: l.createdAt,
          updatedAt: l.updatedAt,
        })),
      )
      .onConflictDoNothing();

    await tx
      .insert(loanInstallmentsTable)
      .values(
        memoryStore.loanInstallments.map((inst) => ({
          id: inst.id,
          loanId: inst.loanId,
          installmentNumber: inst.installmentNumber,
          dueDate: inst.dueDate,
          amountCents: inst.amountCents,
          status: inst.status,
          paidAt: inst.paidAt,
          createdAt: inst.createdAt,
        })),
      )
      .onConflictDoNothing();

    await tx
      .insert(loanEventsTable)
      .values(
        memoryStore.loanEvents.map((ev) => ({
          id: ev.id,
          loanId: ev.loanId,
          eventType: ev.eventType as typeof loanEventsTable.$inferInsert["eventType"],
          actorId: ev.actorId ?? null,
          actorType: ev.actorType as typeof loanEventsTable.$inferInsert["actorType"],
          payload: ev.payload ?? null,
          occurredAt: ev.occurredAt,
        })),
      )
      .onConflictDoNothing();

    await tx
      .insert(fundingOrderOffersTable)
      .values(
        memoryStore.offers.map((o) => ({
          id: o.id,
          loanId: o.loanId,
          investorId: o.investorId,
          minAmountCents: o.minAmountCents,
          maxAmountCents: o.maxAmountCents,
          acceptedAmountCents: o.acceptedAmountCents,
          ratePct: o.ratePct,
          status: o.status,
          sentAt: o.sentAt,
          expiresAt: o.expiresAt,
          respondedAt: o.respondedAt,
          pushDismissedAt: o.pushDismissedAt,
          escalationRound: o.escalationRound,
          createdAt: o.createdAt,
        })),
      )
      .onConflictDoNothing();

    await tx
      .insert(positionsTable)
      .values(
        memoryStore.positions.map((p) => ({
          id: p.id,
          fundingOrderOfferId: p.fundingOrderOfferId,
          parentPositionId: p.parentPositionId,
          loanId: p.loanId,
          investorId: p.investorId,
          principalBalanceCents: p.principalBalanceCents,
          originalPrincipalCents: p.originalPrincipalCents,
          totalReturnedCents: p.totalReturnedCents,
          ratePct: p.ratePct,
          walletTransactionId: p.walletTransactionId,
          status: p.status,
          createdAt: p.createdAt,
        })),
      )
      .onConflictDoNothing();

    const paidMarketInst = memoryStore.loanInstallments.find((i) => i.id === "inst-m1-1");
    if (paidMarketInst) {
      await tx
        .insert(installmentPaymentsTable)
        .values({
          id: "inst-pay-1",
          installmentId: paidMarketInst.id,
          loanId: paidMarketInst.loanId,
          amountCents: paidMarketInst.amountCents,
          paidAt: paidMarketInst.paidAt ?? new Date(),
        })
        .onConflictDoNothing();

      await tx
        .insert(installmentPaymentDistributionsTable)
        .values(
          memoryStore.distributions.map((d) => ({
            id: d.id,
            installmentPaymentId: "inst-pay-1",
            positionId: d.positionId,
            investorId: "investor-rafael-1",
            amountCents: d.amountCents,
            interestCents: d.interestCents,
            principalCents: d.principalCents,
            distributedAt: d.distributedAt,
          })),
        )
        .onConflictDoNothing();
    }

    await tx
      .insert(notificationsTable)
      .values(
        memoryStore.notifications.map((n) => ({
          id: n.id,
          userId: n.userId,
          kind: n.kind,
          title: n.title,
          description: n.description,
          route: n.route,
          readAt: n.readAt,
          createdAt: n.createdAt,
        })),
      )
      .onConflictDoNothing();

    await tx.execute(sql`SELECT 1`);
  });

  logger.info("Database seeded with initial demo records");
  return true;
}
