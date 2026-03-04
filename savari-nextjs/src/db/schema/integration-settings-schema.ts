import { boolean, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { operator, user } from "./auth-schema";

export const integrationSettings = pgTable("integration_settings", {
    id: text("id").primaryKey(),
    operatorId: text("operator_id")
        .references(() => operator.id, { onDelete: "cascade" })
        .notNull(),

    // Stripe Integration
    stripeClientId: text("stripe_client_id"),
    stripeSecretKey: text("stripe_secret_key"),
    stripePublishableKey: text("stripe_publishable_key"),
    stripeAccountId: text("stripe_account_id"),
    stripeConnected: boolean("stripe_connected").default(false),
    stripeActive: boolean("stripe_active").default(false),
    stripeWebhookSecret: text("stripe_webhook_secret"),

    // Wonderful Integration
    wonderfulApiKey: text("wonderful_api_key"),
    wonderfulWebhookSecret: text("wonderful_webhook_secret"),
    wonderfulConnected: boolean("wonderful_connected").default(false),
    wonderfulActive: boolean("wonderful_active").default(false),

    // Other integrations (store as JSON for flexibility)
    xeroConfig: jsonb("xero_config"),
    xeroConnected: boolean("xero_connected").default(false),
    xeroActive: boolean("xero_active").default(false),

    quickbooksConfig: jsonb("quickbooks_config"),
    quickbooksConnected: boolean("quickbooks_connected").default(false),
    quickbooksActive: boolean("quickbooks_active").default(false),

    samaraConfig: jsonb("samara_config"),
    samaraConnected: boolean("samara_connected").default(false),
    samaraActive: boolean("samara_active").default(false),

    // Metadata
    createdBy: text("created_by")
        .references(() => user.id)
        .notNull(),
    updatedBy: text("updated_by")
        .references(() => user.id)
        .notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
});

export type IntegrationSettings = typeof integrationSettings.$inferSelect;
export type NewIntegrationSettings = typeof integrationSettings.$inferInsert; 