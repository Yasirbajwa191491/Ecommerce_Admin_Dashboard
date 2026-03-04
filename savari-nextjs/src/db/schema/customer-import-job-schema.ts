import { index, integer, pgEnum, pgTable, text, timestamp } from "drizzle-orm/pg-core";

export const importJobStatusEnum = pgEnum("customer_import_status", [
    "queued",
    "processing",
    "completed",
    "failed",
]);

export const importDataTypeEnum = pgEnum("import_data_type", [
    "customer",
    "job",
]);

export const customerImportJobs = pgTable("customer_import_jobs", {
    id: text("id").primaryKey(), // uuid
    operatorId: text("operator_id").notNull(),
    userId: text("user_id").notNull(),

    originalFileName: text("original_file_name").notNull(),
    filePath: text("file_path").notNull(),

    status: importJobStatusEnum("status").notNull().default("queued"),

    dataType: importDataTypeEnum("data_type").notNull().default("customer"),

    totalRows: integer("total_rows"),
    processedRows: integer("processed_rows"),
    successCount: integer("success_count"),
    failureCount: integer("failure_count"),
    errorLog: text("error_log"), // JSON serialized errors if any

    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true, mode: "date" }),
}, (table) => ({
    operatorIdx: index("customer_import_operator_idx").on(table.operatorId),
    statusIdx: index("customer_import_status_idx").on(table.status),
    typeIdx: index("customer_import_type_idx").on(table.dataType),
}));

export type CustomerImportJob = typeof customerImportJobs.$inferSelect;
export type NewCustomerImportJob = typeof customerImportJobs.$inferInsert; 