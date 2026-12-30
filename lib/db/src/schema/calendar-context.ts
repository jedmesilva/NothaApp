import { pgTable, date, text, boolean, integer, jsonb, primaryKey, timestamp } from "drizzle-orm/pg-core";

/**
 * Camada de Contexto Externo (Calendário Macro/Micro)
 * Chave composta: (date, region_code, city_code)
 */
export const calendarContextTable = pgTable(
  "calendar_context",
  {
    date:             date("date").notNull(),
    regionCode:       text("region_code").notNull().default("BR"),
    cityCode:         text("city_code").notNull().default("*"),

    isHoliday:        boolean("is_holiday").notNull().default(false),
    holidayScope:     text("holiday_scope"), // national | state | municipal | local
    holidayName:      text("holiday_name"),
    isPaydayWindow:   boolean("is_payday_window").notNull().default(false),
    seasonalityTag:   text("seasonality_tag"), // IPVA | Natal | Carnaval | etc.
    selicBps:         integer("selic_bps"),
    cdiBps:           integer("cdi_bps"),
    externalEventTag: text("external_event_tag"), // crise regional, enchente, evento de consumo
    metadata:         jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),

    updatedAt:        timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.date, t.regionCode, t.cityCode] }),
  ],
);

export type InsertCalendarContext = typeof calendarContextTable.$inferInsert;
export type CalendarContext = typeof calendarContextTable.$inferSelect;
