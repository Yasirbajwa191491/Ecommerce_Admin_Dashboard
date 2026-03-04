import { pgTable, serial, text, bigint, index, integer, timestamp, boolean, foreignKey, unique, numeric, jsonb, uniqueIndex, pgEnum } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm"

export const customerImportStatus = pgEnum("customer_import_status", ['queued', 'processing', 'completed', 'failed'])
export const depositType = pgEnum("deposit_type", ['Fixed', 'Percentage'])
export const importDataType = pgEnum("import_data_type", ['customer', 'job'])
export const vehiclesStatus = pgEnum("vehicles_status", ['Active', 'Inactive'])


export const drizzleMigrations = pgTable("__drizzle_migrations__", {
	id: serial().primaryKey().notNull(),
	hash: text().notNull(),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	createdAt: bigint("created_at", { mode: "number" }),
});

export const customerImportJobs = pgTable("customer_import_jobs", {
	id: text().primaryKey().notNull(),
	operatorId: text("operator_id").notNull(),
	userId: text("user_id").notNull(),
	originalFileName: text("original_file_name").notNull(),
	filePath: text("file_path").notNull(),
	status: customerImportStatus().default('queued').notNull(),
	dataType: importDataType("data_type").default('customer').notNull(),
	totalRows: integer("total_rows"),
	processedRows: integer("processed_rows"),
	successCount: integer("success_count"),
	failureCount: integer("failure_count"),
	errorLog: text("error_log"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	completedAt: timestamp("completed_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index("customer_import_operator_idx").using("btree", table.operatorId.asc().nullsLast().op("text_ops")),
	index("customer_import_status_idx").using("btree", table.status.asc().nullsLast().op("enum_ops")),
	index("customer_import_type_idx").using("btree", table.dataType.asc().nullsLast().op("enum_ops")),
]);

export const declineReasons = pgTable("decline_reasons", {
	id: text().primaryKey().notNull(),
	operatorId: text("operator_id").notNull(),
	name: text().notNull(),
	position: integer().default(0),
	type: text().notNull(),
	createdBy: text("created_by").notNull(),
	updatedBy: text("updated_by").notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	deletedAt: timestamp("deleted_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index("decline_reasons_operator_idx").using("btree", table.operatorId.asc().nullsLast().op("text_ops")),
	index("decline_reasons_operator_name_idx").using("btree", table.operatorId.asc().nullsLast().op("text_ops"), table.name.asc().nullsLast().op("text_ops")),
]);

export const verification = pgTable("verification", {
	id: text().primaryKey().notNull(),
	identifier: text().notNull(),
	value: text().notNull(),
	expiresAt: timestamp("expires_at", { withTimezone: true, mode: 'string' }).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
});

export const businesses = pgTable("businesses", {
	id: text().primaryKey().notNull(),
	operatorId: text("operator_id").notNull(),
	name: text().notNull(),
	phone: text(),
	email: text(),
	addressLine1: text("address_line1"),
	addressLine2: text("address_line2"),
	city: text(),
	postcode: text(),
	country: text(),
	paymentTerms: boolean("payment_terms").default(false),
	status: boolean().default(true).notNull(),
	quotes: integer().default(0),
	invoices: integer().default(0),
	bookings: integer().default(0),
	createdBy: text("created_by").notNull(),
	updatedBy: text("updated_by").notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	deletedAt: timestamp("deleted_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index("business_email_idx").using("btree", table.email.asc().nullsLast().op("text_ops")),
	index("business_operator_idx").using("btree", table.operatorId.asc().nullsLast().op("text_ops")),
	index("business_phone_idx").using("btree", table.phone.asc().nullsLast().op("text_ops")),
]);

export const customers = pgTable("customers", {
	id: text().primaryKey().notNull(),
	operatorId: text("operator_id").notNull(),
	businessId: text("business_id"),
	firstName: text("first_name").notNull(),
	lastName: text("last_name"),
	email: text().notNull(),
	phone: text(),
	addressLine1: text("address_line1"),
	addressLine2: text("address_line2"),
	city: text(),
	postcode: text(),
	country: text(),
	notes: text(),
	status: boolean().default(true).notNull(),
	createdBy: text("created_by").notNull(),
	updatedBy: text("updated_by").notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	deletedAt: timestamp("deleted_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index("customer_business_idx").using("btree", table.businessId.asc().nullsLast().op("text_ops")),
	index("customer_email_idx").using("btree", table.email.asc().nullsLast().op("text_ops")),
	index("customer_operator_idx").using("btree", table.operatorId.asc().nullsLast().op("text_ops")),
	index("customer_phone_idx").using("btree", table.phone.asc().nullsLast().op("text_ops")),
	index("customer_status_idx").using("btree", table.status.asc().nullsLast().op("bool_ops")),
	foreignKey({
			columns: [table.businessId],
			foreignColumns: [businesses.id],
			name: "customers_business_id_businesses_id_fk"
		}),
]);

export const drivers = pgTable("drivers", {
	id: text().primaryKey().notNull(),
	operatorId: text("operator_id").notNull(),
	firstName: text("first_name").notNull(),
	lastName: text("last_name"),
	phoneNumber: text("phone_number"),
	email: text().notNull(),
	addressLine1: text("address_line1"),
	addressLine2: text("address_line2"),
	city: text(),
	postcode: text(),
	country: text(),
	pin: text(),
	status: text().default('Active').notNull(),
	createdBy: text("created_by").notNull(),
	updatedBy: text("updated_by").notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	lastLoginAt: timestamp("last_login_at", { withTimezone: true, mode: 'string' }),
	lastLoginIp: text("last_login_ip"),
	lastLoginUserAgent: text("last_login_user_agent"),
	deletedAt: timestamp("deleted_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index("drivers_email_idx").using("btree", table.email.asc().nullsLast().op("text_ops")),
	index("drivers_operator_idx").using("btree", table.operatorId.asc().nullsLast().op("text_ops")),
]);

export const driverPinResetToken = pgTable("driver_pin_reset_token", {
	id: text().primaryKey().notNull(),
	driverId: text("driver_id").notNull(),
	otp: text().notNull(),
	expiresAt: timestamp("expires_at", { withTimezone: true, mode: 'string' }).notNull(),
	used: boolean().default(false).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("driver_pin_reset_driver_idx").using("btree", table.driverId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.driverId],
			foreignColumns: [drivers.id],
			name: "driver_pin_reset_token_driver_id_drivers_id_fk"
		}).onDelete("cascade"),
]);

export const driverSession = pgTable("driver_session", {
	id: text().primaryKey().notNull(),
	expiresAt: timestamp("expires_at", { withTimezone: true, mode: 'string' }).notNull(),
	token: text().notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	ipAddress: text("ip_address"),
	userAgent: text("user_agent"),
	userId: text("user_id").notNull(),
}, (table) => [
	foreignKey({
			columns: [table.userId],
			foreignColumns: [drivers.id],
			name: "driver_session_user_id_drivers_id_fk"
		}).onDelete("cascade"),
	unique("driver_session_token_unique").on(table.token),
]);

export const user = pgTable("user", {
	id: text().primaryKey().notNull(),
	email: text().notNull(),
	emailVerified: boolean("email_verified").notNull(),
	image: text(),
	role: text().default('member'),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	activeOperatorId: text("active_operator_id"),
	firstName: text("first_name"),
	lastName: text("last_name"),
	lastLoginAt: timestamp("last_login_at", { withTimezone: true, mode: 'string' }),
	lastLoginIp: text("last_login_ip"),
	lastLoginUserAgent: text("last_login_user_agent"),
	deletedAt: timestamp("deleted_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	unique("user_email_unique").on(table.email),
]);

export const nominalCodes = pgTable("nominal_codes", {
	id: text().primaryKey().notNull(),
	operatorId: text("operator_id").notNull(),
	primary: text(),
	title: text().notNull(),
	nominalNumber: integer("nominal_number").notNull(),
	vat: text().notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	createdBy: text("created_by").notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedBy: text("updated_by").notNull(),
	deletedAt: timestamp("deleted_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index("nominal_codes_operator_idx").using("btree", table.operatorId.asc().nullsLast().op("text_ops")),
	index("nominal_codes_operator_name_idx").using("btree", table.operatorId.asc().nullsLast().op("text_ops"), table.title.asc().nullsLast().op("text_ops")),
	unique("nominal_codes_operator_number_unique").on(table.operatorId, table.nominalNumber),
]);

export const journeyType = pgTable("journey_type", {
	id: text().primaryKey().notNull(),
	operatorId: text("operator_id").notNull(),
	name: text().notNull(),
	position: integer().default(0),
	createdBy: text("created_by").notNull(),
	updatedBy: text("updated_by").notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	deletedAt: timestamp("deleted_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index("journey_type_operator_idx").using("btree", table.operatorId.asc().nullsLast().op("text_ops")),
	index("journey_type_operator_name_idx").using("btree", table.operatorId.asc().nullsLast().op("text_ops"), table.name.asc().nullsLast().op("text_ops")),
]);

export const luggageType = pgTable("luggage_type", {
	id: text().primaryKey().notNull(),
	operatorId: text("operator_id").notNull(),
	name: text().notNull(),
	description: text(),
	position: integer().default(0),
	createdBy: text("created_by").notNull(),
	updatedBy: text("updated_by").notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	deletedAt: timestamp("deleted_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index("luggage_type_operator_idx").using("btree", table.operatorId.asc().nullsLast().op("text_ops")),
	index("luggage_type_operator_name_idx").using("btree", table.operatorId.asc().nullsLast().op("text_ops"), table.name.asc().nullsLast().op("text_ops")),
]);

export const source = pgTable("source", {
	id: text().primaryKey().notNull(),
	operatorId: text("operator_id").notNull(),
	name: text().notNull(),
	position: integer().default(0),
	createdBy: text("created_by").notNull(),
	updatedBy: text("updated_by").notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	deletedAt: timestamp("deleted_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index("source_operator_idx").using("btree", table.operatorId.asc().nullsLast().op("text_ops")),
	unique("source_operator_name_unique").on(table.operatorId, table.name),
]);

export const vehicleClasses = pgTable("vehicle_classes", {
	id: text().primaryKey().notNull(),
	operatorId: text("operator_id").notNull(),
	name: text().notNull(),
	description: text(),
	position: integer().default(0),
	createdBy: text("created_by").notNull(),
	updatedBy: text("updated_by").notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	deletedAt: timestamp("deleted_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index("vehicle_classes_operator_idx").using("btree", table.operatorId.asc().nullsLast().op("text_ops")),
	index("vehicle_classes_operator_name_idx").using("btree", table.operatorId.asc().nullsLast().op("text_ops"), table.name.asc().nullsLast().op("text_ops")),
]);

export const addresses = pgTable("addresses", {
	id: serial().primaryKey().notNull(),
	name: text(),
	firstLineAddress: text("first_line_address"),
	secondLineAddress: text("second_line_address"),
	country: text(),
	county: text(),
	postCode: text("post_code"),
	latitude: numeric(),
	longitude: numeric(),
	departureDate: timestamp("departure_date", { withTimezone: true, mode: 'string' }),
	arrivalDate: timestamp("arrival_date", { withTimezone: true, mode: 'string' }),
	passengers: integer().default(0).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("addresses_arrival_date_idx").using("btree", table.arrivalDate.asc().nullsLast().op("timestamptz_ops")),
	index("addresses_country_idx").using("btree", table.country.asc().nullsLast().op("text_ops")),
	index("addresses_departure_date_idx").using("btree", table.departureDate.asc().nullsLast().op("timestamptz_ops")),
	index("addresses_location_idx").using("btree", table.latitude.asc().nullsLast().op("numeric_ops"), table.longitude.asc().nullsLast().op("numeric_ops")),
	index("addresses_post_code_idx").using("btree", table.postCode.asc().nullsLast().op("text_ops")),
]);

export const vehicleType = pgTable("vehicle_type", {
	id: text().primaryKey().notNull(),
	operatorId: text("operator_id").notNull(),
	name: text().notNull(),
	description: text(),
	position: integer().default(0),
	createdBy: text("created_by").notNull(),
	updatedBy: text("updated_by").notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	deletedAt: timestamp("deleted_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index("vehicle_type_operator_idx").using("btree", table.operatorId.asc().nullsLast().op("text_ops")),
	index("vehicle_type_operator_name_idx").using("btree", table.operatorId.asc().nullsLast().op("text_ops"), table.name.asc().nullsLast().op("text_ops")),
]);

export const account = pgTable("account", {
	id: text().primaryKey().notNull(),
	accountId: text("account_id").notNull(),
	providerId: text("provider_id").notNull(),
	userId: text("user_id").notNull(),
	accessToken: text("access_token"),
	refreshToken: text("refresh_token"),
	idToken: text("id_token"),
	accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true, mode: 'string' }),
	refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true, mode: 'string' }),
	scope: text(),
	password: text(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	foreignKey({
			columns: [table.userId],
			foreignColumns: [user.id],
			name: "account_user_id_user_id_fk"
		}).onDelete("cascade"),
]);

export const emailTemplates = pgTable("email_templates", {
	id: text().primaryKey().notNull(),
	operatorId: text("operator_id").notNull(),
	name: text().notNull(),
	subject: text().notNull(),
	editorContent: jsonb("editor_content").notNull(),
	createdBy: text("created_by").notNull(),
	updatedBy: text("updated_by").notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	deletedAt: timestamp("deleted_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index("email_templates_name_idx").using("btree", table.name.asc().nullsLast().op("text_ops")),
	index("email_templates_operator_idx").using("btree", table.operatorId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.createdBy],
			foreignColumns: [user.id],
			name: "email_templates_created_by_user_id_fk"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.operatorId],
			foreignColumns: [operator.id],
			name: "email_templates_operator_id_operator_id_fk"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.updatedBy],
			foreignColumns: [user.id],
			name: "email_templates_updated_by_user_id_fk"
		}).onDelete("cascade"),
	unique("email_templates_operator_name_unique").on(table.operatorId, table.name),
]);

export const integrationSettings = pgTable("integration_settings", {
	id: text().primaryKey().notNull(),
	operatorId: text("operator_id").notNull(),
	stripeClientId: text("stripe_client_id"),
	stripeSecretKey: text("stripe_secret_key"),
	stripePublishableKey: text("stripe_publishable_key"),
	stripeAccountId: text("stripe_account_id"),
	stripeConnected: boolean("stripe_connected").default(false),
	stripeActive: boolean("stripe_active").default(false),
	stripeWebhookSecret: text("stripe_webhook_secret"),
	wonderfulApiKey: text("wonderful_api_key"),
	wonderfulWebhookSecret: text("wonderful_webhook_secret"),
	wonderfulConnected: boolean("wonderful_connected").default(false),
	wonderfulActive: boolean("wonderful_active").default(false),
	xeroConfig: jsonb("xero_config"),
	xeroConnected: boolean("xero_connected").default(false),
	xeroActive: boolean("xero_active").default(false),
	quickbooksConfig: jsonb("quickbooks_config"),
	quickbooksConnected: boolean("quickbooks_connected").default(false),
	quickbooksActive: boolean("quickbooks_active").default(false),
	samaraConfig: jsonb("samara_config"),
	samaraConnected: boolean("samara_connected").default(false),
	samaraActive: boolean("samara_active").default(false),
	createdBy: text("created_by").notNull(),
	updatedBy: text("updated_by").notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	foreignKey({
			columns: [table.createdBy],
			foreignColumns: [user.id],
			name: "integration_settings_created_by_user_id_fk"
		}),
	foreignKey({
			columns: [table.operatorId],
			foreignColumns: [operator.id],
			name: "integration_settings_operator_id_operator_id_fk"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.updatedBy],
			foreignColumns: [user.id],
			name: "integration_settings_updated_by_user_id_fk"
		}),
]);

export const invitation = pgTable("invitation", {
	id: text().primaryKey().notNull(),
	operatorId: text("operator_id").notNull(),
	email: text().notNull(),
	role: text(),
	status: text().default('pending').notNull(),
	expiresAt: timestamp("expires_at", { withTimezone: true, mode: 'string' }).notNull(),
	inviterId: text("inviter_id").notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	foreignKey({
			columns: [table.inviterId],
			foreignColumns: [user.id],
			name: "invitation_inviter_id_user_id_fk"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.operatorId],
			foreignColumns: [operator.id],
			name: "invitation_operator_id_operator_id_fk"
		}).onDelete("cascade"),
]);

export const jobs = pgTable("jobs", {
	id: serial().primaryKey().notNull(),
	operatorId: text("operator_id").notNull(),
	sourceId: text("source_id"),
	customerId: text("customer_id").notNull(),
	customerReference: text("customer_reference"),
	vehicleClassId: text("vehicle_class_id"),
	quoteStatus: text("quote_status").default('New').notNull(),
	bookingStatus: text("booking_status").default('New').notNull(),
	jobDate: timestamp("job_date", { withTimezone: true, mode: 'string' }).notNull(),
	type: text().notNull(),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	totalPrice: bigint("total_Price", { mode: "number" }).default(0).notNull(),
	notes: text(),
	luggageId: text("luggage_id"),
	journeyTypeId: text("journey_type_id"),
	prefix: text().notNull(),
	importJobId: text("import_job_id"),
	statusUpdatedAt: timestamp("status_updated_at", { withTimezone: true, mode: 'string' }),
	cancelledBy: text("cancelled_by"),
	cancellationReason: text("cancellation_reason"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("jobs_cancelled_by_idx").using("btree", table.cancelledBy.asc().nullsLast().op("text_ops")),
	index("jobs_created_at_idx").using("btree", table.createdAt.asc().nullsLast().op("timestamptz_ops")),
	index("jobs_customer_id_idx").using("btree", table.customerId.asc().nullsLast().op("text_ops")),
	index("jobs_job_date_idx").using("btree", table.jobDate.asc().nullsLast().op("timestamptz_ops")),
	index("jobs_operator_id_idx").using("btree", table.operatorId.asc().nullsLast().op("text_ops")),
	uniqueIndex("jobs_prefix_unique_idx").using("btree", table.prefix.asc().nullsLast().op("text_ops")),
	index("jobs_status_updated_at_idx").using("btree", table.statusUpdatedAt.asc().nullsLast().op("timestamptz_ops")),
	index("jobs_type_status_idx").using("btree", table.type.asc().nullsLast().op("text_ops"), table.quoteStatus.asc().nullsLast().op("text_ops"), table.bookingStatus.asc().nullsLast().op("text_ops")),
	index("jobs_vehicle_class_id_idx").using("btree", table.vehicleClassId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.cancelledBy],
			foreignColumns: [user.id],
			name: "jobs_cancelled_by_user_id_fk"
		}),
	foreignKey({
			columns: [table.customerId],
			foreignColumns: [customers.id],
			name: "jobs_customer_id_customers_id_fk"
		}),
	foreignKey({
			columns: [table.journeyTypeId],
			foreignColumns: [journeyType.id],
			name: "jobs_journey_type_id_journey_type_id_fk"
		}),
	foreignKey({
			columns: [table.luggageId],
			foreignColumns: [luggageType.id],
			name: "jobs_luggage_id_luggage_type_id_fk"
		}),
	foreignKey({
			columns: [table.operatorId],
			foreignColumns: [operator.id],
			name: "jobs_operator_id_operator_id_fk"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.sourceId],
			foreignColumns: [source.id],
			name: "jobs_source_id_source_id_fk"
		}),
	foreignKey({
			columns: [table.vehicleClassId],
			foreignColumns: [vehicleClasses.id],
			name: "jobs_vehicle_class_id_vehicle_classes_id_fk"
		}),
]);

export const member = pgTable("member", {
	id: text().primaryKey().notNull(),
	operatorId: text("operator_id").notNull(),
	userId: text("user_id").notNull(),
	role: text().default('member').notNull(),
	appId: text("app_id").default('tms').notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	status: text().default('active'),
}, (table) => [
	foreignKey({
			columns: [table.operatorId],
			foreignColumns: [operator.id],
			name: "member_operator_id_operator_id_fk"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [user.id],
			name: "member_user_id_user_id_fk"
		}).onDelete("cascade"),
]);

export const operator = pgTable("operator", {
	id: text().primaryKey().notNull(),
	name: text().notNull(),
	slug: text(),
	logo: text(),
	plan: text().default('free'),
	domain: text(),
	metadata: text(),
	createdBy: text("created_by"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	timeZone: text("time_zone").default('Europe/London').notNull(),
	countryCode: text("country_code"),
	currency: text(),
	testDateTime: timestamp("test_date_time", { withTimezone: true, mode: 'string' }),
}, (table) => [
	foreignKey({
			columns: [table.createdBy],
			foreignColumns: [user.id],
			name: "operator_created_by_user_id_fk"
		}),
	unique("operator_slug_unique").on(table.slug),
]);

export const operatorSettings = pgTable("operator_settings", {
	id: text().primaryKey().notNull(),
	operatorId: text("operator_id").notNull(),
	userId: text("user_id"),
	logoUrl: text("logo_url"),
	companyName: text("company_name").notNull(),
	email: text(),
	phone: text().notNull(),
	vatNumber: text("vat_number"),
	registrationNo: text("registration_no"),
	address: text(),
	addressLine2: text("address_line2"),
	country: text(),
	city: text(),
	postCode: text("post_code"),
	depositRequired: boolean("deposit_required").default(false),
	depositPercentage: integer("deposit_percentage"),
	depositFixedAmount: numeric("deposit_fixed_amount", { precision: 19, scale:  4 }).default('0'),
	depositType: depositType("deposit_type").default('Fixed'),
	createdBy: text("created_by").notNull(),
	updatedBy: text("updated_by").notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	bankDetails: text("bank_details"),
}, (table) => [
	foreignKey({
			columns: [table.operatorId],
			foreignColumns: [operator.id],
			name: "operator_settings_operator_id_operator_id_fk"
		}),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [user.id],
			name: "operator_settings_user_id_user_id_fk"
		}),
]);

export const passwordResetToken = pgTable("password_reset_token", {
	id: text().primaryKey().notNull(),
	userId: text("user_id").notNull(),
	token: text().notNull(),
	expiresAt: timestamp("expires_at", { withTimezone: true, mode: 'string' }).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	foreignKey({
			columns: [table.userId],
			foreignColumns: [user.id],
			name: "password_reset_token_user_id_user_id_fk"
		}).onDelete("cascade"),
	unique("password_reset_token_token_unique").on(table.token),
]);

export const session = pgTable("session", {
	id: text().primaryKey().notNull(),
	expiresAt: timestamp("expires_at", { withTimezone: true, mode: 'string' }).notNull(),
	token: text().notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	ipAddress: text("ip_address"),
	userAgent: text("user_agent"),
	userId: text("user_id").notNull(),
	activeOperatorId: text("active_operator_id"),
}, (table) => [
	foreignKey({
			columns: [table.userId],
			foreignColumns: [user.id],
			name: "session_user_id_user_id_fk"
		}).onDelete("cascade"),
	unique("session_token_unique").on(table.token),
]);

export const invoiceItems = pgTable("invoice_items", {
	id: serial().primaryKey().notNull(),
	invoiceId: integer("invoice_id").notNull(),
	jobId: integer("job_id").notNull(),
	nominalCodeId: text("nominal_code_id"),
	description: text(),
	quantity: integer().default(0).notNull(),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	unitCost: bigint("unit_cost", { mode: "number" }).default(0).notNull(),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	taxAmount: bigint("tax_amount", { mode: "number" }).default(0).notNull(),
	vat: numeric().default('0').notNull(),
	vatType: text("vat_type"),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	totalAmount: bigint("total_amount", { mode: "number" }).default(0).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	foreignKey({
			columns: [table.invoiceId],
			foreignColumns: [invoices.id],
			name: "invoice_items_invoice_id_invoices_id_fk"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.jobId],
			foreignColumns: [jobs.id],
			name: "invoice_items_job_id_jobs_id_fk"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.nominalCodeId],
			foreignColumns: [nominalCodes.id],
			name: "invoice_items_nominal_code_id_nominal_codes_id_fk"
		}),
]);

export const invoices = pgTable("invoices", {
	id: serial().primaryKey().notNull(),
	operatorId: text("operator_id").notNull(),
	customerId: text("customer_id").notNull(),
	invoiceDate: timestamp("invoice_date", { withTimezone: true, mode: 'string' }),
	dueDate: timestamp("due_date", { withTimezone: true, mode: 'string' }),
	purchaseOrderNumber: text("purchase_order_number"),
	invoiceNumber: text("invoice_number").notNull(),
	type: text().default('Single').notNull(),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	totalAmount: bigint("total_amount", { mode: "number" }).default(0).notNull(),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	dueAmount: bigint("due_amount", { mode: "number" }).default(0).notNull(),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	paidAmount: bigint("paid_amount", { mode: "number" }).default(0).notNull(),
	requiredDeposit: boolean("required_deposit").default(false).notNull(),
	depositDueDate: timestamp("deposit_due_date", { withTimezone: true, mode: 'string' }),
	notes: text(),
	terms: text(),
	status: text().default('Unpaid').notNull(),
	deletedAt: timestamp("deleted_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("invoices_created_at_idx").using("btree", table.createdAt.asc().nullsLast().op("timestamptz_ops")),
	index("invoices_customer_id_idx").using("btree", table.customerId.asc().nullsLast().op("text_ops")),
	index("invoices_deleted_at_idx").using("btree", table.deletedAt.asc().nullsLast().op("timestamptz_ops")),
	index("invoices_invoice_date_idx").using("btree", table.invoiceDate.asc().nullsLast().op("timestamptz_ops")),
	index("invoices_operator_id_idx").using("btree", table.operatorId.asc().nullsLast().op("text_ops")),
	index("invoices_required_deposit_idx").using("btree", table.requiredDeposit.asc().nullsLast().op("bool_ops")),
	index("invoices_status_idx").using("btree", table.status.asc().nullsLast().op("text_ops")),
	index("invoices_total_amount_idx").using("btree", table.totalAmount.asc().nullsLast().op("int8_ops")),
	index("invoices_type_idx").using("btree", table.type.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.customerId],
			foreignColumns: [customers.id],
			name: "invoices_customer_id_customers_id_fk"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.operatorId],
			foreignColumns: [operator.id],
			name: "invoices_operator_id_operator_id_fk"
		}).onDelete("cascade"),
]);

export const journeys = pgTable("journeys", {
	id: serial().primaryKey().notNull(),
	jobId: integer("job_id").notNull(),
	flightNumber: text("flight_number"),
	notes: text(),
	name: text(),
	isReturn: boolean("is_return").default(false).notNull(),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	totalPrice: bigint("total_price", { mode: "number" }).default(0),
	isFlightEnabled: boolean("is_flight_enabled").default(false).notNull(),
	collectionAddressId: integer("collection_address_id"),
	destinationAddressId: integer("destination_address_id"),
	returnCollectionAddressId: integer("return_collection_address_id"),
	returnDestinationAddressId: integer("return_destination_address_id"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("journeys_collection_address_idx").using("btree", table.collectionAddressId.asc().nullsLast().op("int4_ops")),
	index("journeys_destination_address_idx").using("btree", table.destinationAddressId.asc().nullsLast().op("int4_ops")),
	index("journeys_flight_number_idx").using("btree", table.flightNumber.asc().nullsLast().op("text_ops")),
	index("journeys_job_id_idx").using("btree", table.jobId.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.collectionAddressId],
			foreignColumns: [addresses.id],
			name: "journeys_collection_address_id_addresses_id_fk"
		}),
	foreignKey({
			columns: [table.destinationAddressId],
			foreignColumns: [addresses.id],
			name: "journeys_destination_address_id_addresses_id_fk"
		}),
	foreignKey({
			columns: [table.jobId],
			foreignColumns: [jobs.id],
			name: "journeys_job_id_jobs_id_fk"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.returnCollectionAddressId],
			foreignColumns: [addresses.id],
			name: "journeys_return_collection_address_id_addresses_id_fk"
		}),
	foreignKey({
			columns: [table.returnDestinationAddressId],
			foreignColumns: [addresses.id],
			name: "journeys_return_destination_address_id_addresses_id_fk"
		}),
]);

export const payments = pgTable("payments", {
	id: serial().primaryKey().notNull(),
	operatorId: text("operator_id").notNull(),
	invoiceId: integer("invoice_id"),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	amount: bigint({ mode: "number" }).default(0).notNull(),
	paymentDate: timestamp("payment_date", { withTimezone: true, mode: 'string' }),
	paymentType: text("payment_type").notNull(),
	stripeIntentId: text("stripe_intent_id"),
	status: text().default('succeeded'),
	notes: text(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("payments_intent_idx").using("btree", table.stripeIntentId.asc().nullsLast().op("text_ops")),
	index("payments_invoice_id_idx").using("btree", table.invoiceId.asc().nullsLast().op("int4_ops")),
	index("payments_operator_id_idx").using("btree", table.operatorId.asc().nullsLast().op("text_ops")),
	index("payments_payment_date_idx").using("btree", table.paymentDate.asc().nullsLast().op("timestamptz_ops")),
	index("payments_payment_type_idx").using("btree", table.paymentType.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.invoiceId],
			foreignColumns: [invoices.id],
			name: "payments_invoice_id_invoices_id_fk"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.operatorId],
			foreignColumns: [operator.id],
			name: "payments_operator_id_operator_id_fk"
		}).onDelete("cascade"),
]);

export const vehicles = pgTable("vehicles", {
	id: text().primaryKey().notNull(),
	operatorId: text("operator_id").notNull(),
	nickname: text().notNull(),
	registrationNumber: text("registration_number").notNull(),
	class: text().notNull(),
	type: text().notNull(),
	status: vehiclesStatus().default('Active').notNull(),
	maxSeats: integer("max_seats"),
	make: text(),
	model: text(),
	fuelType: text("fuel_type"),
	vin: text(),
	createdBy: text("created_by").notNull(),
	updatedBy: text("updated_by").notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	deletedAt: timestamp("deleted_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index("vehicles_operator_idx").using("btree", table.operatorId.asc().nullsLast().op("text_ops")),
	index("vehicles_operator_registration_idx").using("btree", table.operatorId.asc().nullsLast().op("text_ops"), table.registrationNumber.asc().nullsLast().op("text_ops")),
	index("vehicles_registration_idx").using("btree", table.registrationNumber.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.class],
			foreignColumns: [vehicleClasses.id],
			name: "vehicles_class_vehicle_classes_id_fk"
		}),
	foreignKey({
			columns: [table.operatorId],
			foreignColumns: [operator.id],
			name: "vehicles_operator_id_operator_id_fk"
		}),
	foreignKey({
			columns: [table.type],
			foreignColumns: [vehicleType.id],
			name: "vehicles_type_vehicle_type_id_fk"
		}),
]);

export const movements = pgTable("movements", {
	id: serial().primaryKey().notNull(),
	journeyId: integer("journey_id").notNull(),
	vehicleId: text("vehicle_id"),
	vehicleTypeId: text("vehicle_type_id"),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	price: bigint({ mode: "number" }).default(0).notNull(),
	vat: text().default('no').notNull(),
	vatType: text("vat_type"),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	totalPrice: bigint("total_Price", { mode: "number" }).default(0).notNull(),
	numberOfDrivers: integer("number_of_drivers").default(1).notNull(),
	status: text().default('Unassigned').notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("movements_journey_id_idx").using("btree", table.journeyId.asc().nullsLast().op("int4_ops")),
	index("movements_price_idx").using("btree", table.price.asc().nullsLast().op("int8_ops")),
	index("movements_status_idx").using("btree", table.status.asc().nullsLast().op("text_ops")),
	index("movements_total_Price_idx").using("btree", table.totalPrice.asc().nullsLast().op("int8_ops")),
	index("movements_vehicle_id_idx").using("btree", table.vehicleId.asc().nullsLast().op("text_ops")),
	index("movements_vehicle_type_id_idx").using("btree", table.vehicleTypeId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.journeyId],
			foreignColumns: [journeys.id],
			name: "movements_journey_id_journeys_id_fk"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.vehicleId],
			foreignColumns: [vehicles.id],
			name: "movements_vehicle_id_vehicles_id_fk"
		}),
	foreignKey({
			columns: [table.vehicleTypeId],
			foreignColumns: [vehicleType.id],
			name: "movements_vehicle_type_id_vehicle_type_id_fk"
		}),
]);

export const vias = pgTable("vias", {
	id: serial().primaryKey().notNull(),
	journeyId: integer("journey_id").notNull(),
	addressId: integer("address_id").notNull(),
	type: text().notNull(),
}, (table) => [
	index("vias_address_id_idx").using("btree", table.addressId.asc().nullsLast().op("int4_ops")),
	index("vias_journey_id_idx").using("btree", table.journeyId.asc().nullsLast().op("int4_ops")),
	index("vias_journey_type_idx").using("btree", table.journeyId.asc().nullsLast().op("int4_ops"), table.type.asc().nullsLast().op("text_ops")),
	index("vias_type_idx").using("btree", table.type.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.addressId],
			foreignColumns: [addresses.id],
			name: "vias_address_id_addresses_id_fk"
		}),
	foreignKey({
			columns: [table.journeyId],
			foreignColumns: [journeys.id],
			name: "vias_journey_id_journeys_id_fk"
		}).onDelete("cascade"),
]);

export const driverMovements = pgTable("driver_movements", {
	id: serial().primaryKey().notNull(),
	movementId: integer("movement_id").notNull(),
	driverId: text("driver_id").notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("driver_movements_driver_id_idx").using("btree", table.driverId.asc().nullsLast().op("text_ops")),
	uniqueIndex("driver_movements_movement_driver_unique_idx").using("btree", table.movementId.asc().nullsLast().op("int4_ops"), table.driverId.asc().nullsLast().op("int4_ops")),
	index("driver_movements_movement_id_idx").using("btree", table.movementId.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.driverId],
			foreignColumns: [drivers.id],
			name: "driver_movements_driver_id_drivers_id_fk"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.movementId],
			foreignColumns: [movements.id],
			name: "driver_movements_movement_id_movements_id_fk"
		}).onDelete("cascade"),
]);
