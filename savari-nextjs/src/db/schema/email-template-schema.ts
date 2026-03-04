import { relations } from "drizzle-orm";
import {
    index,
    jsonb,
    pgTable,
    text,
    timestamp,
    unique,
} from "drizzle-orm/pg-core";

import { operator, user } from "./auth-schema";


export const emailTemplates = pgTable("email_templates", {
    id: text("id").primaryKey(),

    // ✅ Fixed: now references operator.id
    operatorId: text("operator_id")
        .notNull()
        .references(() => operator.id, { onDelete: "cascade" }),

    name: text("name").notNull(),
    subject: text("subject").notNull(),
    editorContent: jsonb("editor_content").notNull(),

    createdBy: text("created_by")
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),

    updatedBy: text("updated_by").notNull().references(() => user.id, { onDelete: "cascade" }),

    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
        .defaultNow()
        .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" })
        .defaultNow()
        .notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true, mode: "date" }),
}, (table) => ({
    operatorIdx: index("email_templates_operator_idx").on(table.operatorId),
    nameIdx: index("email_templates_name_idx").on(table.name),
    uniqueNamePerOperator: unique("email_templates_operator_name_unique").on(
        table.operatorId,
        table.name
    ),
}));
export const emailTemplateRelations = relations(emailTemplates, ({ one }) => ({
    creator: one(user, {
        fields: [emailTemplates.createdBy],
        references: [user.id],
    }),
    updater: one(user, {
        fields: [emailTemplates.updatedBy],
        references: [user.id],
    }),
    operator: one(operator, {
        fields: [emailTemplates.operatorId],
        references: [operator.id],
    }),
}));