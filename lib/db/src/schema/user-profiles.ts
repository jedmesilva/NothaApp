import { pgTable, text, date, char, jsonb, timestamp, foreignKey } from "drizzle-orm/pg-core";
import { usersTable } from "./users";
import type { RegisteredAddressGeo } from "./feature-store";

export const userProfilesTable = pgTable(
  "user_profiles",
  {
    userId:               text("user_id").primaryKey(),
    cpf:                  text("cpf").unique(),
    birthDate:            date("birth_date"),
    phone:                text("phone"),
    zipCode:              text("zip_code"),
    street:               text("street"),
    streetNumber:         text("street_number"),
    complement:           text("complement"),
    neighborhood:         text("neighborhood"),
    city:                 text("city"),
    state:                char("state", { length: 2 }),
    registeredAddressGeo: jsonb("registered_address_geo").$type<RegisteredAddressGeo>().notNull().default({}),
    updatedAt:            timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [
    foreignKey({ columns: [t.userId], foreignColumns: [usersTable.id] }).onDelete("cascade"),
  ],
);

export type InsertUserProfile = typeof userProfilesTable.$inferInsert;
export type UserProfile = typeof userProfilesTable.$inferSelect;
