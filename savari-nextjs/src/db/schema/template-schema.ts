import { relations } from "drizzle-orm";
import {
    bigint,
    boolean,
    index,
    integer,
    jsonb,
    numeric,
    pgTable,
    serial,
    text,
    timestamp,
    uniqueIndex
} from "drizzle-orm/pg-core";
import { authSchema } from "./auth-schema";
import { customers } from "./customer-schema";
import { drivers } from "./drivers-schema";
import { journey as journeyType } from "./journey-type-schema";
import { luggageType } from "./luggage-type-schema";
import { schedulers, type DayOfWeek } from "./scheduler-schema";
import { source } from "./source-schema";
import { vehicleClasses } from "./vehicle-classes-schema";
import { vehicleType } from "./vehicle-type-schema";
import { vehicles } from "./vehicles-schema";

// Import enums from jobs schema for consistency
import { movementStatuses, viaTypes } from "./jobs-schema";

// 📋 TEMPLATES TABLE
export const templates = pgTable("templates", {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    customerId: text("customer_id").notNull().references(() => customers.id),
    operatorId: text("operator_id").notNull().references(() => authSchema.operator.id, { onDelete: "cascade" }),
    notes: text("notes"),
    // Nullable fields (different from jobs)
    sourceId: text("source_id").references(() => source.id),
    vehicleClassId: text("vehicle_class_id").references(() => vehicleClasses.id),
    luggageId: text("luggage_id").references(() => luggageType.id),
    journeyTypeId: text("journey_type_id").references(() => journeyType.id),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
}, (table) => ({
    // Performance indexes
    nameIdx: index("templates_name_idx").on(table.name),
    customerIdIdx: index("templates_customer_id_idx").on(table.customerId),
    operatorIdIdx: index("templates_operator_id_idx").on(table.operatorId),
    sourceIdIdx: index("templates_source_id_idx").on(table.sourceId),
    vehicleClassIdIdx: index("templates_vehicle_class_id_idx").on(table.vehicleClassId),
    luggageIdIdx: index("templates_luggage_id_idx").on(table.luggageId),
    journeyTypeIdIdx: index("templates_journey_type_id_idx").on(table.journeyTypeId),
    createdAtIdx: index("templates_created_at_idx").on(table.createdAt),
}));

// 📅 TEMPLATE SCHEDULERS TABLE (Many-to-Many: Templates ↔ Schedulers)
export const templateSchedulers = pgTable("template_schedulers", {
    id: serial("id").primaryKey(),
    templateId: integer("template_id").notNull().references(() => templates.id, { onDelete: "cascade" }),
    schedulerId: integer("scheduler_id").notNull().references(() => schedulers.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
}, (table) => ({
    // Performance indexes
    templateIdIdx: index("template_schedulers_template_id_idx").on(table.templateId),
    schedulerIdIdx: index("template_schedulers_scheduler_id_idx").on(table.schedulerId),
    // Unique constraint to prevent duplicate assignments
    uniqueTemplateSchedulerIdx: uniqueIndex("template_schedulers_template_scheduler_unique_idx").on(table.templateId, table.schedulerId),
}));

// 📍 TEMPLATE ADDRESSES TABLE
export const templateAddresses = pgTable("template_addresses", {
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
    locationIdx: index("template_addresses_location_idx").on(table.latitude, table.longitude),
    departureIdx: index("template_addresses_departure_date_idx").on(table.departureDate),
    arrivalIdx: index("template_addresses_arrival_date_idx").on(table.arrivalDate),
    countryIdx: index("template_addresses_country_idx").on(table.country),
    postCodeIdx: index("template_addresses_post_code_idx").on(table.postCode),
}));

// 🛣️ TEMPLATE JOURNEYS TABLE
export const templateJourneys = pgTable("template_journeys", {
    id: serial("id").primaryKey(),
    templateId: integer("template_id").notNull().references(() => templates.id, { onDelete: "cascade" }),
    flightNumber: text("flight_number"),
    notes: text("notes"),
    name: text("name"),
    isReturn: boolean("is_return").notNull().default(false),
    totalPrice: bigint("total_price", { mode: "number" }).default(0),
    isFlightEnabled: boolean("is_flight_enabled").notNull().default(false),
    collectionAddressId: integer("collection_address_id").references(() => templateAddresses.id),
    destinationAddressId: integer("destination_address_id").references(() => templateAddresses.id),
    returnCollectionAddressId: integer("return_collection_address_id").references(() => templateAddresses.id),
    returnDestinationAddressId: integer("return_destination_address_id").references(() => templateAddresses.id),
    // Added recurring off days for template journeys
    recurringOffDays: jsonb("recurring_off_days").$type<DayOfWeek[]>(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
}, (table) => ({
    // Performance indexes
    templateIdIdx: index("template_journeys_template_id_idx").on(table.templateId),
    collectionAddressIdx: index("template_journeys_collection_address_idx").on(table.collectionAddressId),
    destinationAddressIdx: index("template_journeys_destination_address_idx").on(table.destinationAddressId),
    flightNumberIdx: index("template_journeys_flight_number_idx").on(table.flightNumber),
}));

// 🛑 TEMPLATE VIAS TABLE (Pickup and Dropoff stops)
export const templateVias = pgTable("template_vias", {
    id: serial("id").primaryKey(),
    journeyId: integer("journey_id").notNull().references(() => templateJourneys.id, { onDelete: "cascade" }),
    addressId: integer("address_id").notNull().references(() => templateAddresses.id),
    type: text("type", { enum: viaTypes }).notNull(),
}, (table) => ({
    // Performance indexes
    journeyIdIdx: index("template_vias_journey_id_idx").on(table.journeyId),
    addressIdIdx: index("template_vias_address_id_idx").on(table.addressId),
    typeIdx: index("template_vias_type_idx").on(table.type),
    journeyTypeIdx: index("template_vias_journey_type_idx").on(table.journeyId, table.type),
}));

// 🚗 TEMPLATE MOVEMENTS TABLE
export const templateMovements = pgTable("template_movements", {
    id: serial("id").primaryKey(),
    journeyId: integer("journey_id").notNull().references(() => templateJourneys.id, { onDelete: "cascade" }),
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
    journeyIdIdx: index("template_movements_journey_id_idx").on(table.journeyId),
    vehicleIdIdx: index("template_movements_vehicle_id_idx").on(table.vehicleId),
    vehicleTypeIdIdx: index("template_movements_vehicle_type_id_idx").on(table.vehicleTypeId),
    priceIdx: index("template_movements_price_idx").on(table.price),
    totalPriceIdx: index("template_movements_total_Price_idx").on(table.totalPrice),
    statusIdx: index("template_movements_status_idx").on(table.status),
}));

// 👥 TEMPLATE DRIVER MOVEMENTS TABLE (Many-to-Many: Template Movements ↔ Drivers)
export const templateDriverMovements = pgTable("template_driver_movements", {
    id: serial("id").primaryKey(),
    notes: text('notes'),
    movementId: integer("movement_id").notNull().references(() => templateMovements.id, { onDelete: "cascade" }),
    driverId: text("driver_id").notNull().references(() => drivers.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
}, (table) => ({
    // Performance indexes
    movementIdIdx: index("template_driver_movements_movement_id_idx").on(table.movementId),
    driverIdIdx: index("template_driver_movements_driver_id_idx").on(table.driverId),
    // Unique constraint to prevent duplicate assignments
    uniqueMovementDriverIdx: uniqueIndex("template_driver_movements_movement_driver_unique_idx").on(table.movementId, table.driverId),
}));

// 🔗 DRIZZLE RELATIONS
export const templatesRelations = relations(templates, ({ one, many }) => ({
    operator: one(authSchema.operator, {
        fields: [templates.operatorId],
        references: [authSchema.operator.id],
    }),
    customer: one(customers, {
        fields: [templates.customerId],
        references: [customers.id],
    }),
    source: one(source, {
        fields: [templates.sourceId],
        references: [source.id],
    }),
    vehicleClass: one(vehicleClasses, {
        fields: [templates.vehicleClassId],
        references: [vehicleClasses.id],
    }),
    luggage: one(luggageType, {
        fields: [templates.luggageId],
        references: [luggageType.id],
    }),
    journeyType: one(journeyType, {
        fields: [templates.journeyTypeId],
        references: [journeyType.id],
    }),
    journeys: many(templateJourneys),
    templateSchedulers: many(templateSchedulers),
}));

export const templateSchedulersRelations = relations(templateSchedulers, ({ one }) => ({
    template: one(templates, {
        fields: [templateSchedulers.templateId],
        references: [templates.id],
    }),
    scheduler: one(schedulers, {
        fields: [templateSchedulers.schedulerId],
        references: [schedulers.id],
    }),
}));

export const templateAddressesRelations = relations(templateAddresses, ({ many }) => ({
    collectionJourneys: many(templateJourneys, { relationName: "collectionAddress" }),
    destinationJourneys: many(templateJourneys, { relationName: "destinationAddress" }),
    returnCollectionJourneys: many(templateJourneys, { relationName: "returnCollectionAddress" }),
    returnDestinationJourneys: many(templateJourneys, { relationName: "returnDestinationAddress" }),
    vias: many(templateVias),
}));

export const templateJourneysRelations = relations(templateJourneys, ({ one, many }) => ({
    template: one(templates, {
        fields: [templateJourneys.templateId],
        references: [templates.id],
    }),
    collectionAddress: one(templateAddresses, {
        fields: [templateJourneys.collectionAddressId],
        references: [templateAddresses.id],
        relationName: "collectionAddress",
    }),
    destinationAddress: one(templateAddresses, {
        fields: [templateJourneys.destinationAddressId],
        references: [templateAddresses.id],
        relationName: "destinationAddress",
    }),
    returnCollectionAddress: one(templateAddresses, {
        fields: [templateJourneys.returnCollectionAddressId],
        references: [templateAddresses.id],
        relationName: "returnCollectionAddress",
    }),
    returnDestinationAddress: one(templateAddresses, {
        fields: [templateJourneys.returnDestinationAddressId],
        references: [templateAddresses.id],
        relationName: "returnDestinationAddress",
    }),
    vias: many(templateVias),
    movements: many(templateMovements),
}));

export const templateViasRelations = relations(templateVias, ({ one }) => ({
    journey: one(templateJourneys, {
        fields: [templateVias.journeyId],
        references: [templateJourneys.id],
    }),
    address: one(templateAddresses, {
        fields: [templateVias.addressId],
        references: [templateAddresses.id],
    }),
}));

export const templateMovementsRelations = relations(templateMovements, ({ one, many }) => ({
    journey: one(templateJourneys, {
        fields: [templateMovements.journeyId],
        references: [templateJourneys.id],
    }),
    vehicle: one(vehicles, {
        fields: [templateMovements.vehicleId],
        references: [vehicles.id],
    }),
    vehicleType: one(vehicleType, {
        fields: [templateMovements.vehicleTypeId],
        references: [vehicleType.id],
    }),
    templateDriverMovements: many(templateDriverMovements),
}));

export const templateDriverMovementsRelations = relations(templateDriverMovements, ({ one }) => ({
    movement: one(templateMovements, {
        fields: [templateDriverMovements.movementId],
        references: [templateMovements.id],
    }),
    driver: one(drivers, {
        fields: [templateDriverMovements.driverId],
        references: [drivers.id],
    }),
}));

export const templateSchema = {
    templates,
    templateSchedulers,
    templateAddresses,
    templateJourneys,
    templateVias,
    templateMovements,
    templateDriverMovements,
    // Relations
    templatesRelations,
    templateSchedulersRelations,
    templateAddressesRelations,
    templateJourneysRelations,
    templateViasRelations,
    templateMovementsRelations,
    templateDriverMovementsRelations,
};