
import { relations } from "drizzle-orm";
import {
    bigint,
    boolean,
    index,
    integer,
    numeric,
    pgTable,
    serial,
    text, timestamp,
    uniqueIndex
} from "drizzle-orm/pg-core";
import { authSchema } from "./auth-schema";
import { customers } from "./customer-schema";
import { drivers } from "./drivers-schema";
import { journey as journeyType } from "./journey-type-schema";
import { luggageType } from "./luggage-type-schema";
import { source } from "./source-schema";
import { vehicleClasses } from "./vehicle-classes-schema";
import { vehicleType } from "./vehicle-type-schema";
import { vehicles } from "./vehicles-schema";

// Quote status enum
export const quoteStatuses = ["New", "Open", "Declined"] as const;
export type QuoteStatus = (typeof quoteStatuses)[number];

// Booking status enum  
export const bookingStatuses = ["New", "Provisional", "Confirmed", "Cancelled"] as const;
export type BookingStatus = (typeof bookingStatuses)[number];

// Job type enum
export const jobTypes = ["Quote", "Booking"] as const;
export type JobType = (typeof jobTypes)[number];

// Via type enum
export const viaTypes = ["pickup", "drop_off"] as const;
export type ViaType = (typeof viaTypes)[number];

// Movement status enum
export const movementStatuses = [
    "Unassigned",
    "Assigned",
    "Dispatched",
    "Accepted",
    "Rejected",
] as const;
export type MovementStatus = (typeof movementStatuses)[number];


// 🏷️ JOB PREFIX GENERATION LOGIC
export function generateJobPrefix(type: JobType, jobId: number): string {
    const prefix = type === "Quote" ? "Q" : "B";
    return `${prefix}${jobId}`;
}

// Helper function to extract job ID from prefix
export function extractJobIdFromPrefix(prefix: string): number | null {
    const match = prefix.match(/^[QB](\d+)$/);
    return match && match[1] ? parseInt(match[1], 10) : null;
}

// Helper function to get job type from prefix
export function getJobTypeFromPrefix(prefix: string): JobType | null {
    if (prefix.startsWith('Q')) return 'Quote';
    if (prefix.startsWith('B')) return 'Booking';
    return null;
}

// 💼 JOBS TABLE
export const jobs = pgTable("jobs", {
    id: serial("id").primaryKey(),
    operatorId: text("operator_id").notNull().references(() => authSchema.operator.id, { onDelete: "cascade" }),
    sourceId: text("source_id").references(() => source.id),
    customerId: text("customer_id").notNull().references(() => customers.id),
    customerReference: text("customer_reference"),
    vehicleClassId: text("vehicle_class_id").references(() => vehicleClasses.id),
    quoteStatus: text("quote_status", { enum: quoteStatuses }).notNull().default("New"),
    bookingStatus: text("booking_status", { enum: bookingStatuses }).notNull().default("New"),
    jobDate: timestamp("job_date", { withTimezone: true, mode: "date" }).notNull(),
    quoteDeclineReason: text("quote_decline_reason"),
    bookingDeclineReason: text("booking_decline_reason"),
    type: text("type", { enum: jobTypes }).notNull(),
    totalPrice: bigint("total_Price", { mode: "number" }).notNull().default(0),
    notes: text('notes'),
    luggageId: text("luggage_id").references(() => luggageType.id),
    journeyTypeId: text("journey_type_id").references(() => journeyType.id),
    prefix: text("prefix").notNull(), // Will be auto-generated based on type
    importJobId: text("import_job_id"), // external id from import jobs (string)
    // Status tracking fields
    statusUpdatedAt: timestamp("status_updated_at", { withTimezone: true, mode: "date" }),
    cancelledBy: text("cancelled_by").references(() => authSchema.user.id),
    cancellationReason: text("cancellation_reason"),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
}, (table) => ({
    // Performance indexes
    operatorIdIdx: index("jobs_operator_id_idx").on(table.operatorId),
    customerIdIdx: index("jobs_customer_id_idx").on(table.customerId),
    vehicleClassIdIdx: index("jobs_vehicle_class_id_idx").on(table.vehicleClassId),
    typeStatusIdx: index("jobs_type_status_idx").on(table.type, table.quoteStatus, table.bookingStatus),
    jobDateIdx: index("jobs_job_date_idx").on(table.jobDate),
    prefixIdx: uniqueIndex("jobs_prefix_unique_idx").on(table.prefix),
    statusUpdatedAtIdx: index("jobs_status_updated_at_idx").on(table.statusUpdatedAt),
    cancelledByIdx: index("jobs_cancelled_by_idx").on(table.cancelledBy),
    createdAtIdx: index("jobs_created_at_idx").on(table.createdAt),
}));

// 📍 ADDRESSES TABLE
export const addresses = pgTable("addresses", {
    id: serial("id").primaryKey(),
    name: text("name"),
    firstLineAddress: text("first_line_address"),
    secondLineAddress: text("second_line_address"),
    country: text("country"),
    county: text("county"),
    postCode: text("post_code"),
    latitude: numeric("latitude"),
    longitude: numeric("longitude"),
    departureDate: timestamp("departure_date", { withTimezone: true, mode: "date" }),
    arrivalDate: timestamp("arrival_date", { withTimezone: true, mode: "date" }),
    passengers: integer("passengers").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),

}, (table) => ({
    // Performance indexes
    locationIdx: index("addresses_location_idx").on(table.latitude, table.longitude),
    departureIdx: index("addresses_departure_date_idx").on(table.departureDate),
    arrivalIdx: index("addresses_arrival_date_idx").on(table.arrivalDate),
    countryIdx: index("addresses_country_idx").on(table.country),
    postCodeIdx: index("addresses_post_code_idx").on(table.postCode),
}));

// 🛣️ JOURNEYS TABLE
export const journeys = pgTable("journeys", {
    id: serial("id").primaryKey(),
    jobId: integer("job_id").notNull().references(() => jobs.id, { onDelete: "cascade" }),
    flightNumber: text("flight_number"),
    notes: text("notes"),
    name: text("name"),
    isReturn: boolean("is_return").notNull().default(false),
    totalPrice: bigint("total_price", { mode: "number" }).default(0),
    isFlightEnabled: boolean("is_flight_enabled").notNull().default(false),
    collectionAddressId: integer("collection_address_id").references(() => addresses.id),
    destinationAddressId: integer("destination_address_id").references(() => addresses.id),
    returnCollectionAddressId: integer("return_collection_address_id").references(() => addresses.id),
    returnDestinationAddressId: integer("return_destination_address_id").references(() => addresses.id),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
}, (table) => ({
    // Performance indexes
    jobIdIdx: index("journeys_job_id_idx").on(table.jobId),
    collectionAddressIdx: index("journeys_collection_address_idx").on(table.collectionAddressId),
    destinationAddressIdx: index("journeys_destination_address_idx").on(table.destinationAddressId),
    flightNumberIdx: index("journeys_flight_number_idx").on(table.flightNumber),
}));

// 🛑 VIAS TABLE (Pickup and Dropoff stops)
export const vias = pgTable("vias", {
    id: serial("id").primaryKey(),
    journeyId: integer("journey_id").notNull().references(() => journeys.id, { onDelete: "cascade" }),
    addressId: integer("address_id").notNull().references(() => addresses.id),
    type: text("type", { enum: viaTypes }).notNull(),
}, (table) => ({
    // Performance indexes
    journeyIdIdx: index("vias_journey_id_idx").on(table.journeyId),
    addressIdIdx: index("vias_address_id_idx").on(table.addressId),
    typeIdx: index("vias_type_idx").on(table.type),
    journeyTypeIdx: index("vias_journey_type_idx").on(table.journeyId, table.type),
}));

// 🚗 MOVEMENTS TABLE
export const movements = pgTable("movements", {
    id: serial("id").primaryKey(),
    journeyId: integer("journey_id").notNull().references(() => journeys.id, { onDelete: "cascade" }),
    vehicleId: text("vehicle_id").references(() => vehicles.id),
    vehicleTypeId: text("vehicle_type_id").references(() => vehicleType.id),
    price: bigint("price", { mode: "number" }).notNull().default(0),
    vat: text("vat").notNull().default("income"), // 20, 5, exempt, no, goodsIncome, service, income possible values
    vatType: text("vat_type"),
    totalPrice: bigint("total_Price", { mode: "number" }).notNull().default(0), // auto calculated: price + vat
    numberOfDrivers: integer("number_of_drivers").notNull().default(1),
    status: text("status", { enum: movementStatuses }).notNull().default('Unassigned'),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
}, (table) => ({
    // Performance indexes
    journeyIdIdx: index("movements_journey_id_idx").on(table.journeyId),
    vehicleIdIdx: index("movements_vehicle_id_idx").on(table.vehicleId),
    vehicleTypeIdIdx: index("movements_vehicle_type_id_idx").on(table.vehicleTypeId),
    priceIdx: index("movements_price_idx").on(table.price),
    totalPriceIdx: index("movements_total_Price_idx").on(table.totalPrice),
    statusIdx: index("movements_status_idx").on(table.status),
}));

// 👥 DRIVER MOVEMENTS TABLE (Many-to-Many: Movements ↔ Drivers)
export const driverMovements = pgTable("driver_movements", {
    id: serial("id").primaryKey(),
    notes: text('notes'),
    movementId: integer("movement_id").notNull().references(() => movements.id, { onDelete: "cascade" }),
    driverId: text("driver_id").notNull().references(() => drivers.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
}, (table) => ({
    // Performance indexes
    movementIdIdx: index("driver_movements_movement_id_idx").on(table.movementId),
    driverIdIdx: index("driver_movements_driver_id_idx").on(table.driverId),
    // Unique constraint to prevent duplicate assignments
    uniqueMovementDriverIdx: uniqueIndex("driver_movements_movement_driver_unique_idx").on(table.movementId, table.driverId),
}));



// 🔗 DRIZZLE RELATIONS
export const jobsRelations = relations(jobs, ({ one, many }) => ({
    operator: one(authSchema.operator, {
        fields: [jobs.operatorId],
        references: [authSchema.operator.id],
    }),
    customer: one(customers, {
        fields: [jobs.customerId],
        references: [customers.id],
    }),
    source: one(source, {
        fields: [jobs.sourceId],
        references: [source.id],
    }),
    vehicleClass: one(vehicleClasses, {
        fields: [jobs.vehicleClassId],
        references: [vehicleClasses.id],
    }),
    cancelledByUser: one(authSchema.user, {
        fields: [jobs.cancelledBy],
        references: [authSchema.user.id],
    }),
    journeys: many(journeys),
}));

export const addressesRelations = relations(addresses, ({ many }) => ({
    collectionJourneys: many(journeys, { relationName: "collectionAddress" }),
    destinationJourneys: many(journeys, { relationName: "destinationAddress" }),
    returnCollectionJourneys: many(journeys, { relationName: "returnCollectionAddress" }),
    returnDestinationJourneys: many(journeys, { relationName: "returnDestinationAddress" }),
    vias: many(vias),
}));

export const journeysRelations = relations(journeys, ({ one, many }) => ({
    job: one(jobs, {
        fields: [journeys.jobId],
        references: [jobs.id],
    }),
    collectionAddress: one(addresses, {
        fields: [journeys.collectionAddressId],
        references: [addresses.id],
        relationName: "collectionAddress",
    }),
    destinationAddress: one(addresses, {
        fields: [journeys.destinationAddressId],
        references: [addresses.id],
        relationName: "destinationAddress",
    }),
    returnCollectionAddress: one(addresses, {
        fields: [journeys.returnCollectionAddressId],
        references: [addresses.id],
        relationName: "returnCollectionAddress",
    }),
    returnDestinationAddress: one(addresses, {
        fields: [journeys.returnDestinationAddressId],
        references: [addresses.id],
        relationName: "returnDestinationAddress",
    }),
    vias: many(vias),
    movements: many(movements),
}));

export const viasRelations = relations(vias, ({ one }) => ({
    journey: one(journeys, {
        fields: [vias.journeyId],
        references: [journeys.id],
    }),
    address: one(addresses, {
        fields: [vias.addressId],
        references: [addresses.id],
    }),
}));

export const movementsRelations = relations(movements, ({ one, many }) => ({
    journey: one(journeys, {
        fields: [movements.journeyId],
        references: [journeys.id],
    }),
    vehicle: one(vehicles, {
        fields: [movements.vehicleId],
        references: [vehicles.id],
    }),
    vehicleType: one(vehicleType, {
        fields: [movements.vehicleTypeId],
        references: [vehicleType.id],
    }),
    driverMovements: many(driverMovements),
}));

export const driverMovementsRelations = relations(driverMovements, ({ one }) => ({
    movement: one(movements, {
        fields: [driverMovements.movementId],
        references: [movements.id],
    }),
    driver: one(drivers, {
        fields: [driverMovements.driverId],
        references: [drivers.id],
    }),
}));

export const jobsSchema = {
    jobs,
    addresses,
    journeys,
    vias,
    movements,
    driverMovements,
    // Relations
    jobsRelations,
    addressesRelations,
    journeysRelations,
    viasRelations,
    movementsRelations,
    driverMovementsRelations,
    // Helper functions
    generateJobPrefix,
    extractJobIdFromPrefix,
    getJobTypeFromPrefix,
}; 