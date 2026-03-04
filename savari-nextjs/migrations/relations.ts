import { relations } from "drizzle-orm/relations";
import { businesses, customers, drivers, driverPinResetToken, driverSession, user, account, emailTemplates, operator, integrationSettings, invitation, jobs, journeyType, luggageType, source, vehicleClasses, member, operatorSettings, passwordResetToken, session, invoices, invoiceItems, nominalCodes, addresses, journeys, payments, vehicles, vehicleType, movements, vias, driverMovements } from "./schema";

export const customersRelations = relations(customers, ({one, many}) => ({
	business: one(businesses, {
		fields: [customers.businessId],
		references: [businesses.id]
	}),
	jobs: many(jobs),
	invoices: many(invoices),
}));

export const businessesRelations = relations(businesses, ({many}) => ({
	customers: many(customers),
}));

export const driverPinResetTokenRelations = relations(driverPinResetToken, ({one}) => ({
	driver: one(drivers, {
		fields: [driverPinResetToken.driverId],
		references: [drivers.id]
	}),
}));

export const driversRelations = relations(drivers, ({many}) => ({
	driverPinResetTokens: many(driverPinResetToken),
	driverSessions: many(driverSession),
	driverMovements: many(driverMovements),
}));

export const driverSessionRelations = relations(driverSession, ({one}) => ({
	driver: one(drivers, {
		fields: [driverSession.userId],
		references: [drivers.id]
	}),
}));

export const accountRelations = relations(account, ({one}) => ({
	user: one(user, {
		fields: [account.userId],
		references: [user.id]
	}),
}));

export const userRelations = relations(user, ({many}) => ({
	accounts: many(account),
	emailTemplates_createdBy: many(emailTemplates, {
		relationName: "emailTemplates_createdBy_user_id"
	}),
	emailTemplates_updatedBy: many(emailTemplates, {
		relationName: "emailTemplates_updatedBy_user_id"
	}),
	integrationSettings_createdBy: many(integrationSettings, {
		relationName: "integrationSettings_createdBy_user_id"
	}),
	integrationSettings_updatedBy: many(integrationSettings, {
		relationName: "integrationSettings_updatedBy_user_id"
	}),
	invitations: many(invitation),
	jobs: many(jobs),
	members: many(member),
	operators: many(operator),
	operatorSettings: many(operatorSettings),
	passwordResetTokens: many(passwordResetToken),
	sessions: many(session),
}));

export const emailTemplatesRelations = relations(emailTemplates, ({one}) => ({
	user_createdBy: one(user, {
		fields: [emailTemplates.createdBy],
		references: [user.id],
		relationName: "emailTemplates_createdBy_user_id"
	}),
	operator: one(operator, {
		fields: [emailTemplates.operatorId],
		references: [operator.id]
	}),
	user_updatedBy: one(user, {
		fields: [emailTemplates.updatedBy],
		references: [user.id],
		relationName: "emailTemplates_updatedBy_user_id"
	}),
}));

export const operatorRelations = relations(operator, ({one, many}) => ({
	emailTemplates: many(emailTemplates),
	integrationSettings: many(integrationSettings),
	invitations: many(invitation),
	jobs: many(jobs),
	members: many(member),
	user: one(user, {
		fields: [operator.createdBy],
		references: [user.id]
	}),
	operatorSettings: many(operatorSettings),
	invoices: many(invoices),
	payments: many(payments),
	vehicles: many(vehicles),
}));

export const integrationSettingsRelations = relations(integrationSettings, ({one}) => ({
	user_createdBy: one(user, {
		fields: [integrationSettings.createdBy],
		references: [user.id],
		relationName: "integrationSettings_createdBy_user_id"
	}),
	operator: one(operator, {
		fields: [integrationSettings.operatorId],
		references: [operator.id]
	}),
	user_updatedBy: one(user, {
		fields: [integrationSettings.updatedBy],
		references: [user.id],
		relationName: "integrationSettings_updatedBy_user_id"
	}),
}));

export const invitationRelations = relations(invitation, ({one}) => ({
	user: one(user, {
		fields: [invitation.inviterId],
		references: [user.id]
	}),
	operator: one(operator, {
		fields: [invitation.operatorId],
		references: [operator.id]
	}),
}));

export const jobsRelations = relations(jobs, ({one, many}) => ({
	user: one(user, {
		fields: [jobs.cancelledBy],
		references: [user.id]
	}),
	customer: one(customers, {
		fields: [jobs.customerId],
		references: [customers.id]
	}),
	journeyType: one(journeyType, {
		fields: [jobs.journeyTypeId],
		references: [journeyType.id]
	}),
	luggageType: one(luggageType, {
		fields: [jobs.luggageId],
		references: [luggageType.id]
	}),
	operator: one(operator, {
		fields: [jobs.operatorId],
		references: [operator.id]
	}),
	source: one(source, {
		fields: [jobs.sourceId],
		references: [source.id]
	}),
	vehicleClass: one(vehicleClasses, {
		fields: [jobs.vehicleClassId],
		references: [vehicleClasses.id]
	}),
	invoiceItems: many(invoiceItems),
	journeys: many(journeys),
}));

export const journeyTypeRelations = relations(journeyType, ({many}) => ({
	jobs: many(jobs),
}));

export const luggageTypeRelations = relations(luggageType, ({many}) => ({
	jobs: many(jobs),
}));

export const sourceRelations = relations(source, ({many}) => ({
	jobs: many(jobs),
}));

export const vehicleClassesRelations = relations(vehicleClasses, ({many}) => ({
	jobs: many(jobs),
	vehicles: many(vehicles),
}));

export const memberRelations = relations(member, ({one}) => ({
	operator: one(operator, {
		fields: [member.operatorId],
		references: [operator.id]
	}),
	user: one(user, {
		fields: [member.userId],
		references: [user.id]
	}),
}));

export const operatorSettingsRelations = relations(operatorSettings, ({one}) => ({
	operator: one(operator, {
		fields: [operatorSettings.operatorId],
		references: [operator.id]
	}),
	user: one(user, {
		fields: [operatorSettings.userId],
		references: [user.id]
	}),
}));

export const passwordResetTokenRelations = relations(passwordResetToken, ({one}) => ({
	user: one(user, {
		fields: [passwordResetToken.userId],
		references: [user.id]
	}),
}));

export const sessionRelations = relations(session, ({one}) => ({
	user: one(user, {
		fields: [session.userId],
		references: [user.id]
	}),
}));

export const invoiceItemsRelations = relations(invoiceItems, ({one}) => ({
	invoice: one(invoices, {
		fields: [invoiceItems.invoiceId],
		references: [invoices.id]
	}),
	job: one(jobs, {
		fields: [invoiceItems.jobId],
		references: [jobs.id]
	}),
	nominalCode: one(nominalCodes, {
		fields: [invoiceItems.nominalCodeId],
		references: [nominalCodes.id]
	}),
}));

export const invoicesRelations = relations(invoices, ({one, many}) => ({
	invoiceItems: many(invoiceItems),
	customer: one(customers, {
		fields: [invoices.customerId],
		references: [customers.id]
	}),
	operator: one(operator, {
		fields: [invoices.operatorId],
		references: [operator.id]
	}),
	payments: many(payments),
}));

export const nominalCodesRelations = relations(nominalCodes, ({many}) => ({
	invoiceItems: many(invoiceItems),
}));

export const journeysRelations = relations(journeys, ({one, many}) => ({
	address_collectionAddressId: one(addresses, {
		fields: [journeys.collectionAddressId],
		references: [addresses.id],
		relationName: "journeys_collectionAddressId_addresses_id"
	}),
	address_destinationAddressId: one(addresses, {
		fields: [journeys.destinationAddressId],
		references: [addresses.id],
		relationName: "journeys_destinationAddressId_addresses_id"
	}),
	job: one(jobs, {
		fields: [journeys.jobId],
		references: [jobs.id]
	}),
	address_returnCollectionAddressId: one(addresses, {
		fields: [journeys.returnCollectionAddressId],
		references: [addresses.id],
		relationName: "journeys_returnCollectionAddressId_addresses_id"
	}),
	address_returnDestinationAddressId: one(addresses, {
		fields: [journeys.returnDestinationAddressId],
		references: [addresses.id],
		relationName: "journeys_returnDestinationAddressId_addresses_id"
	}),
	movements: many(movements),
	vias: many(vias),
}));

export const addressesRelations = relations(addresses, ({many}) => ({
	journeys_collectionAddressId: many(journeys, {
		relationName: "journeys_collectionAddressId_addresses_id"
	}),
	journeys_destinationAddressId: many(journeys, {
		relationName: "journeys_destinationAddressId_addresses_id"
	}),
	journeys_returnCollectionAddressId: many(journeys, {
		relationName: "journeys_returnCollectionAddressId_addresses_id"
	}),
	journeys_returnDestinationAddressId: many(journeys, {
		relationName: "journeys_returnDestinationAddressId_addresses_id"
	}),
	vias: many(vias),
}));

export const paymentsRelations = relations(payments, ({one}) => ({
	invoice: one(invoices, {
		fields: [payments.invoiceId],
		references: [invoices.id]
	}),
	operator: one(operator, {
		fields: [payments.operatorId],
		references: [operator.id]
	}),
}));

export const vehiclesRelations = relations(vehicles, ({one, many}) => ({
	vehicleClass: one(vehicleClasses, {
		fields: [vehicles.class],
		references: [vehicleClasses.id]
	}),
	operator: one(operator, {
		fields: [vehicles.operatorId],
		references: [operator.id]
	}),
	vehicleType: one(vehicleType, {
		fields: [vehicles.type],
		references: [vehicleType.id]
	}),
	movements: many(movements),
}));

export const vehicleTypeRelations = relations(vehicleType, ({many}) => ({
	vehicles: many(vehicles),
	movements: many(movements),
}));

export const movementsRelations = relations(movements, ({one, many}) => ({
	journey: one(journeys, {
		fields: [movements.journeyId],
		references: [journeys.id]
	}),
	vehicle: one(vehicles, {
		fields: [movements.vehicleId],
		references: [vehicles.id]
	}),
	vehicleType: one(vehicleType, {
		fields: [movements.vehicleTypeId],
		references: [vehicleType.id]
	}),
	driverMovements: many(driverMovements),
}));

export const viasRelations = relations(vias, ({one}) => ({
	address: one(addresses, {
		fields: [vias.addressId],
		references: [addresses.id]
	}),
	journey: one(journeys, {
		fields: [vias.journeyId],
		references: [journeys.id]
	}),
}));

export const driverMovementsRelations = relations(driverMovements, ({one}) => ({
	driver: one(drivers, {
		fields: [driverMovements.driverId],
		references: [drivers.id]
	}),
	movement: one(movements, {
		fields: [driverMovements.movementId],
		references: [movements.id]
	}),
}));