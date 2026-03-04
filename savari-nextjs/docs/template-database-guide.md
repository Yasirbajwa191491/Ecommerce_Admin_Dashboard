# Template Database Schema Guide

This document explains the template database structure and provides guidance for implementing server actions.

## Overview

The template system mirrors the jobs schema but serves as reusable templates for creating jobs. It consists of multiple related tables with **one-to-many relationships**:

1. **templates** - Main template configuration
2. **template_schedulers** - One-to-many relationship between template and schedulers
3. **template_journeys** - Multiple journeys per template (with recurring off days)
4. **template_addresses** - Address information for journeys
5. **template_movements** - Multiple movements per journey
6. **template_vias** - Via stops for journeys
7. **template_driver_movements** - Driver assignments to movements

## Database Schema

### Templates Table

| Field            | Type      | Required | Default | Description                    |
| ---------------- | --------- | -------- | ------- | ------------------------------ |
| `id`             | serial    | ✅       | auto    | Primary key                    |
| `name`           | text      | ✅       | -       | Template name                  |
| `customerId`     | text      | ✅       | -       | Foreign key to customers       |
| `operatorId`     | text      | ✅       | -       | Foreign key to operators       |
| `notes`          | text      | ❌       | null    | Template notes/description     |
| `sourceId`       | text      | ❌       | null    | Foreign key to sources         |
| `vehicleClassId` | text      | ❌       | null    | Foreign key to vehicle classes |
| `luggageId`      | text      | ❌       | null    | Foreign key to luggage types   |
| `journeyTypeId`  | text      | ❌       | null    | Foreign key to journey types   |
| `createdAt`      | timestamp | ✅       | now()   | Creation timestamp             |
| `updatedAt`      | timestamp | ✅       | now()   | Last update timestamp          |

### Template Schedulers Table (Many-to-Many)

| Field         | Type      | Required | Default | Description               |
| ------------- | --------- | -------- | ------- | ------------------------- |
| `id`          | serial    | ✅       | auto    | Primary key               |
| `templateId`  | integer   | ✅       | -       | Foreign key to templates  |
| `schedulerId` | integer   | ✅       | -       | Foreign key to schedulers |
| `createdAt`   | timestamp | ✅       | now()   | Creation timestamp        |

### Template Journeys Table

| Field                        | Type      | Required | Default | Description                        |
| ---------------------------- | --------- | -------- | ------- | ---------------------------------- |
| `id`                         | serial    | ✅       | auto    | Primary key                        |
| `templateId`                 | integer   | ✅       | -       | Foreign key to templates           |
| `flightNumber`               | text      | ❌       | null    | Flight number                      |
| `notes`                      | text      | ❌       | null    | Journey notes                      |
| `name`                       | text      | ❌       | null    | Journey name                       |
| `isReturn`                   | boolean   | ✅       | false   | Whether this is a return journey   |
| `totalPrice`                 | bigint    | ❌       | 0       | Total journey price                |
| `isFlightEnabled`            | boolean   | ✅       | false   | Whether flight tracking is enabled |
| `collectionAddressId`        | integer   | ❌       | null    | Collection address                 |
| `destinationAddressId`       | integer   | ❌       | null    | Destination address                |
| `returnCollectionAddressId`  | integer   | ❌       | null    | Return collection address          |
| `returnDestinationAddressId` | integer   | ❌       | null    | Return destination address         |
| `recurringOffDays`           | jsonb     | ❌       | null    | Array of recurring off days        |
| `createdAt`                  | timestamp | ✅       | now()   | Creation timestamp                 |
| `updatedAt`                  | timestamp | ✅       | now()   | Last update timestamp              |

### Template Addresses Table

| Field               | Type      | Required | Default | Description            |
| ------------------- | --------- | -------- | ------- | ---------------------- |
| `id`                | serial    | ✅       | auto    | Primary key            |
| `name`              | text      | ❌       | null    | Address name           |
| `firstLineAddress`  | text      | ❌       | null    | First line of address  |
| `secondLineAddress` | text      | ❌       | null    | Second line of address |
| `country`           | text      | ❌       | null    | Country                |
| `county`            | text      | ❌       | null    | County/State           |
| `postCode`          | text      | ❌       | null    | Postal code            |
| `latitude`          | numeric   | ❌       | null    | Latitude coordinate    |
| `longitude`         | numeric   | ❌       | null    | Longitude coordinate   |
| `departureDate`     | timestamp | ❌       | null    | Departure date/time    |
| `arrivalDate`       | timestamp | ❌       | null    | Arrival date/time      |
| `passengers`        | integer   | ✅       | 0       | Number of passengers   |
| `createdAt`         | timestamp | ✅       | now()   | Creation timestamp     |
| `updatedAt`         | timestamp | ✅       | now()   | Last update timestamp  |

### Template Movements Table

| Field             | Type      | Required | Default      | Description                      |
| ----------------- | --------- | -------- | ------------ | -------------------------------- |
| `id`              | serial    | ✅       | auto         | Primary key                      |
| `journeyId`       | integer   | ✅       | -            | Foreign key to template journeys |
| `vehicleId`       | text      | ❌       | null         | Foreign key to vehicles          |
| `vehicleTypeId`   | text      | ❌       | null         | Foreign key to vehicle types     |
| `price`           | bigint    | ✅       | 0            | Base price                       |
| `vat`             | text      | ✅       | "income"     | VAT type                         |
| `vatType`         | text      | ❌       | null         | VAT category                     |
| `totalPrice`      | bigint    | ✅       | 0            | Total price (price + VAT)        |
| `numberOfDrivers` | integer   | ✅       | 1            | Number of drivers required       |
| `status`          | text      | ✅       | "Unassigned" | Movement status                  |
| `createdAt`       | timestamp | ✅       | now()        | Creation timestamp               |
| `updatedAt`       | timestamp | ✅       | now()        | Last update timestamp            |

### Template Vias Table

| Field       | Type    | Required | Default | Description                       |
| ----------- | ------- | -------- | ------- | --------------------------------- |
| `id`        | serial  | ✅       | auto    | Primary key                       |
| `journeyId` | integer | ✅       | -       | Foreign key to template journeys  |
| `addressId` | integer | ✅       | -       | Foreign key to template addresses |
| `type`      | text    | ✅       | -       | Via type ("pickup" or "drop_off") |

### Template Driver Movements Table

| Field        | Type      | Required | Default | Description                       |
| ------------ | --------- | -------- | ------- | --------------------------------- |
| `id`         | serial    | ✅       | auto    | Primary key                       |
| `notes`      | text      | ❌       | null    | Driver assignment notes           |
| `movementId` | integer   | ✅       | -       | Foreign key to template movements |
| `driverId`   | text      | ✅       | -       | Foreign key to drivers            |
| `createdAt`  | timestamp | ✅       | now()   | Creation timestamp                |

## Database Schema Import

To use the schema in your server actions:

```typescript
import { db } from "@/db/drizzle";
import {
  templates,
  templateSchedulers,
  templateJourneys,
  templateAddresses,
  templateMovements,
  templateVias,
  templateDriverMovements,
  templatesRelations,
  templateSchedulersRelations,
  templateJourneysRelations,
  templateAddressesRelations,
  templateMovementsRelations,
  templateViasRelations,
  templateDriverMovementsRelations,
} from "@/db/schema/template-schema";
import { eq, and, gte, lte, desc } from "drizzle-orm";
```

## Validation Schemas

Import the validation schemas for type-safe operations:

```typescript
import {
  createTemplateSchema,
  updateTemplateSchema,
  createTemplateSchedulerSchema,
  createTemplateJourneySchema,
  updateTemplateJourneySchema,
  createTemplateAddressSchema,
  createTemplateMovementSchema,
  createTemplateViaSchema,
  createTemplateDriverMovementSchema,
  bulkCreateTemplateJourneysSchema,
  createTemplateWithJourneysSchema,
  type CreateTemplateInput,
  type UpdateTemplateInput,
  type CreateTemplateJourneyInput,
  type CreateTemplateWithJourneysInput,
} from "@/lib/validations/template";
```

## Server Action Implementation Examples

### 1. Creating a Template

```typescript
"use server";

import { db } from "@/db/drizzle";
import { templates } from "@/db/schema/template-schema";
import {
  createTemplateSchema,
  type CreateTemplateInput,
} from "@/lib/validations/template";

export async function createTemplate(data: CreateTemplateInput) {
  // Validate input
  const validatedData = createTemplateSchema.parse(data);

  try {
    const [template] = await db
      .insert(templates)
      .values(validatedData)
      .returning();

    return { success: true, data: template };
  } catch (error) {
    return { success: false, error: "Failed to create template" };
  }
}
```

### 2. Creating Template with Journeys

```typescript
"use server";

import { db } from "@/db/drizzle";
import {
  templates,
  templateJourneys,
  templateSchedulers,
} from "@/db/schema/template-schema";
import {
  createTemplateWithJourneysSchema,
  type CreateTemplateWithJourneysInput,
} from "@/lib/validations/template";

export async function createTemplateWithJourneys(
  data: CreateTemplateWithJourneysInput,
) {
  // Validate input
  const validatedData = createTemplateWithJourneysSchema.parse(data);

  try {
    return await db.transaction(async (tx) => {
      // Create template
      const [template] = await tx
        .insert(templates)
        .values(validatedData.template)
        .returning();

      // Create journeys if provided
      let journeys = [];
      if (validatedData.journeys && validatedData.journeys.length > 0) {
        journeys = await tx
          .insert(templateJourneys)
          .values(
            validatedData.journeys.map((journey) => ({
              ...journey,
              templateId: template.id,
            })),
          )
          .returning();
      }

      // Assign schedulers if provided
      let schedulerAssignments = [];
      if (validatedData.schedulerIds && validatedData.schedulerIds.length > 0) {
        schedulerAssignments = await tx
          .insert(templateSchedulers)
          .values(
            validatedData.schedulerIds.map((schedulerId) => ({
              templateId: template.id,
              schedulerId,
            })),
          )
          .returning();
      }

      return {
        template,
        journeys,
        schedulerAssignments,
      };
    });
  } catch (error) {
    return { success: false, error: "Failed to create template with journeys" };
  }
}
```

### 3. Getting Template with Related Data

```typescript
"use server";

import { db } from "@/db/drizzle";
import {
  templates,
  templateJourneys,
  templateSchedulers,
  templateMovements,
} from "@/db/schema/template-schema";
import { schedulers } from "@/db/schema/scheduler-schema";
import { eq } from "drizzle-orm";

export async function getTemplateWithDetails(templateId: number) {
  try {
    // Get template with all related data
    const templateData = await db
      .select({
        template: templates,
        journey: templateJourneys,
        scheduler: schedulers,
        movement: templateMovements,
      })
      .from(templates)
      .leftJoin(templateJourneys, eq(templates.id, templateJourneys.templateId))
      .leftJoin(
        templateSchedulers,
        eq(templates.id, templateSchedulers.templateId),
      )
      .leftJoin(schedulers, eq(templateSchedulers.schedulerId, schedulers.id))
      .leftJoin(
        templateMovements,
        eq(templateJourneys.id, templateMovements.journeyId),
      )
      .where(eq(templates.id, templateId));

    if (!templateData.length) {
      return { success: false, error: "Template not found" };
    }

    // Group the data
    const template = templateData[0].template;
    const journeys = templateData
      .filter((row) => row.journey)
      .reduce((acc, row) => {
        const existing = acc.find((j) => j.id === row.journey!.id);
        if (!existing) {
          acc.push({
            ...row.journey!,
            movements: row.movement ? [row.movement] : [],
          });
        } else if (row.movement) {
          existing.movements.push(row.movement);
        }
        return acc;
      }, [] as any[]);

    const schedulers = templateData
      .filter((row) => row.scheduler)
      .map((row) => row.scheduler!)
      .filter(
        (scheduler, index, self) =>
          self.findIndex((s) => s.id === scheduler.id) === index,
      );

    return {
      success: true,
      data: {
        template,
        journeys,
        schedulers,
      },
    };
  } catch (error) {
    return { success: false, error: "Failed to fetch template details" };
  }
}
```

### 4. Assigning Schedulers to Template

```typescript
"use server";

import { db } from "@/db/drizzle";
import { templateSchedulers } from "@/db/schema/template-schema";
import { eq } from "drizzle-orm";

export async function assignSchedulersToTemplate(
  templateId: number,
  schedulerIds: number[],
) {
  try {
    // Remove existing assignments
    await db
      .delete(templateSchedulers)
      .where(eq(templateSchedulers.templateId, templateId));

    // Add new assignments
    if (schedulerIds.length > 0) {
      const assignments = await db
        .insert(templateSchedulers)
        .values(
          schedulerIds.map((schedulerId) => ({
            templateId,
            schedulerId,
          })),
        )
        .returning();

      return { success: true, data: assignments };
    }

    return { success: true, data: [] };
  } catch (error) {
    return { success: false, error: "Failed to assign schedulers" };
  }
}
```

### 5. Creating Job from Template

```typescript
"use server";

import { db } from "@/db/drizzle";
import { jobs, journeys } from "@/db/schema/jobs-schema";
import { templates, templateJourneys } from "@/db/schema/template-schema";
import { eq } from "drizzle-orm";

export async function createJobFromTemplate(
  templateId: number,
  jobData: {
    jobDate: Date;
    customerReference?: string;
    notes?: string;
  },
) {
  try {
    return await db.transaction(async (tx) => {
      // Get template
      const [template] = await tx
        .select()
        .from(templates)
        .where(eq(templates.id, templateId))
        .limit(1);

      if (!template) {
        throw new Error("Template not found");
      }

      // Get template journeys
      const templateJourneysList = await tx
        .select()
        .from(templateJourneys)
        .where(eq(templateJourneys.templateId, templateId));

      // Create job from template
      const [job] = await tx
        .insert(jobs)
        .values({
          operatorId: template.operatorId,
          customerId: template.customerId,
          sourceId: template.sourceId,
          vehicleClassId: template.vehicleClassId,
          luggageId: template.luggageId,
          journeyTypeId: template.journeyTypeId,
          jobDate: jobData.jobDate,
          customerReference: jobData.customerReference,
          notes: jobData.notes,
          type: "Booking", // Default to booking
          totalPrice: 0, // Will be calculated from journeys
          prefix: `B${Date.now()}`, // Temporary prefix, should use proper generation
        })
        .returning();

      // Create journeys from template journeys
      const createdJourneys = [];
      for (const templateJourney of templateJourneysList) {
        const [journey] = await tx
          .insert(journeys)
          .values({
            jobId: job.id,
            flightNumber: templateJourney.flightNumber,
            notes: templateJourney.notes,
            name: templateJourney.name,
            isReturn: templateJourney.isReturn,
            totalPrice: templateJourney.totalPrice,
            isFlightEnabled: templateJourney.isFlightEnabled,
            // Note: addresses would need to be copied too
          })
          .returning();

        createdJourneys.push(journey);
      }

      return {
        job,
        journeys: createdJourneys,
      };
    });
  } catch (error) {
    return { success: false, error: "Failed to create job from template" };
  }
}
```

## Best Practices

### 1. Template Reusability

Design templates to be reusable across multiple jobs:

```typescript
// ✅ Good - Generic template
const template = {
  name: "Airport Transfer Template",
  customerId: "customer-123",
  notes: "Standard airport transfer template for VIP customers",
  // Nullable fields allow flexibility
  sourceId: null,
  vehicleClassId: null,
};

// ❌ Bad - Too specific
const template = {
  name: "John Smith Airport Transfer on 2025-01-15",
  customerId: "customer-123",
  specificJobDate: "2025-01-15", // This shouldn't be in template
};
```

### 2. Journey Recurring Off Days

Use recurring off days in journeys for scheduling:

```typescript
const journey = {
  templateId: 1,
  name: "Daily Commute",
  recurringOffDays: ["Saturday", "Sunday"], // No service on weekends
  // ... other fields
};
```

### 3. Hierarchical Structure

Maintain the same hierarchical structure as jobs:

```
Template
├── Journeys
│   ├── Addresses (collection, destination, etc.)
│   ├── Movements
│   │   └── Driver Assignments
│   └── Vias (pickup/dropoff stops)
└── Scheduler Assignments
```

### 4. Validation

Always validate template data integrity:

```typescript
import {
  validateTemplateHasRequiredRelations,
  validateJourneyAddresses,
  validateMovementPricing,
} from "@/lib/validations/template";

// Validate template
if (!validateTemplateHasRequiredRelations(template)) {
  throw new Error("Template must have customer and operator");
}

// Validate journey
if (!validateJourneyAddresses(journey)) {
  throw new Error("Journey must have at least one address");
}

// Validate movement
if (!validateMovementPricing(movement)) {
  throw new Error("Movement total price must include VAT");
}
```

## Database Migration

To add template tables to your existing database:

```sql
-- Create templates table
CREATE TABLE templates (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  customer_id TEXT NOT NULL REFERENCES customers(id),
  operator_id TEXT NOT NULL REFERENCES operators(id) ON DELETE CASCADE,
  notes TEXT,
  source_id TEXT REFERENCES sources(id),
  vehicle_class_id TEXT REFERENCES vehicle_classes(id),
  luggage_id TEXT REFERENCES luggage_types(id),
  journey_type_id TEXT REFERENCES journey_types(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- Create template_schedulers table (many-to-many)
CREATE TABLE template_schedulers (
  id SERIAL PRIMARY KEY,
  template_id INTEGER NOT NULL REFERENCES templates(id) ON DELETE CASCADE,
  scheduler_id INTEGER NOT NULL REFERENCES schedulers(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  UNIQUE(template_id, scheduler_id)
);

-- Create template_addresses table
CREATE TABLE template_addresses (
  id SERIAL PRIMARY KEY,
  name TEXT,
  first_line_address TEXT,
  second_line_address TEXT,
  country TEXT,
  county TEXT,
  post_code TEXT,
  latitude NUMERIC,
  longitude NUMERIC,
  departure_date TIMESTAMP WITH TIME ZONE,
  arrival_date TIMESTAMP WITH TIME ZONE,
  passengers INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- Create template_journeys table
CREATE TABLE template_journeys (
  id SERIAL PRIMARY KEY,
  template_id INTEGER NOT NULL REFERENCES templates(id) ON DELETE CASCADE,
  flight_number TEXT,
  notes TEXT,
  name TEXT,
  is_return BOOLEAN NOT NULL DEFAULT false,
  total_price BIGINT DEFAULT 0,
  is_flight_enabled BOOLEAN NOT NULL DEFAULT false,
  collection_address_id INTEGER REFERENCES template_addresses(id),
  destination_address_id INTEGER REFERENCES template_addresses(id),
  return_collection_address_id INTEGER REFERENCES template_addresses(id),
  return_destination_address_id INTEGER REFERENCES template_addresses(id),
  recurring_off_days JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- Create template_movements table
CREATE TABLE template_movements (
  id SERIAL PRIMARY KEY,
  journey_id INTEGER NOT NULL REFERENCES template_journeys(id) ON DELETE CASCADE,
  vehicle_id TEXT REFERENCES vehicles(id),
  vehicle_type_id TEXT REFERENCES vehicle_types(id),
  price BIGINT NOT NULL DEFAULT 0,
  vat TEXT NOT NULL DEFAULT 'income',
  vat_type TEXT,
  total_price BIGINT NOT NULL DEFAULT 0,
  number_of_drivers INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'Unassigned',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- Create template_vias table
CREATE TABLE template_vias (
  id SERIAL PRIMARY KEY,
  journey_id INTEGER NOT NULL REFERENCES template_journeys(id) ON DELETE CASCADE,
  address_id INTEGER NOT NULL REFERENCES template_addresses(id),
  type TEXT NOT NULL CHECK (type IN ('pickup', 'drop_off'))
);

-- Create template_driver_movements table
CREATE TABLE template_driver_movements (
  id SERIAL PRIMARY KEY,
  notes TEXT,
  movement_id INTEGER NOT NULL REFERENCES template_movements(id) ON DELETE CASCADE,
  driver_id TEXT NOT NULL REFERENCES drivers(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  UNIQUE(movement_id, driver_id)
);

-- Add indexes for performance
CREATE INDEX templates_name_idx ON templates(name);
CREATE INDEX templates_customer_id_idx ON templates(customer_id);
CREATE INDEX templates_operator_id_idx ON templates(operator_id);
CREATE INDEX template_schedulers_template_id_idx ON template_schedulers(template_id);
CREATE INDEX template_schedulers_scheduler_id_idx ON template_schedulers(scheduler_id);
CREATE INDEX template_journeys_template_id_idx ON template_journeys(template_id);
CREATE INDEX template_movements_journey_id_idx ON template_movements(journey_id);
CREATE INDEX template_vias_journey_id_idx ON template_vias(journey_id);
CREATE INDEX template_driver_movements_movement_id_idx ON template_driver_movements(movement_id);
```

This template system provides a flexible foundation for creating reusable job templates while maintaining the same structure and relationships as the main jobs system.

## How to Use Database Structure Schemas

### Importing Schemas and Types

To use the template database structures in your application:

```typescript
// Import database schemas
import {
  templates,
  templateSchedulers,
  templateJourneys,
  templateAddresses,
  templateMovements,
  templateVias,
  templateDriverMovements,
} from "@/db/schema/template-schema";

// Import validation schemas
import {
  createTemplateSchema,
  templateJourneySchema,
  templateAddressSchema,
  templateMovementSchema,
  templateDriverMovementSchema,
  type CreateTemplateInput,
  type TemplateJourneyInput,
  type TemplateAddressInput,
  type TransformedTemplate,
} from "@/lib/validations/template";

// Import Drizzle ORM operators
import { eq, and, or, desc, asc } from "drizzle-orm";
```

### Basic CRUD Operations

#### 1. Creating Records

```typescript
// Create a template driver movement with notes
const driverMovement = await db
  .insert(templateDriverMovements)
  .values({
    movementId: 1,
    driverId: "driver-123",
    notes: "Primary driver for this route, familiar with customer preferences",
  })
  .returning();

// Create template address
const address = await db
  .insert(templateAddresses)
  .values({
    name: "Airport Terminal 1",
    firstLineAddress: "London Heathrow Airport",
    country: "United Kingdom",
    latitude: "51.4700",
    longitude: "-0.4543",
    passengers: 2,
  })
  .returning();
```

#### 2. Querying with Relations

```typescript
// Get template with all related data
const templateWithDetails = await db
  .select({
    template: templates,
    journey: templateJourneys,
    movement: templateMovements,
    driverMovement: templateDriverMovements,
    address: templateAddresses,
  })
  .from(templates)
  .leftJoin(templateJourneys, eq(templates.id, templateJourneys.templateId))
  .leftJoin(
    templateMovements,
    eq(templateJourneys.id, templateMovements.journeyId),
  )
  .leftJoin(
    templateDriverMovements,
    eq(templateMovements.id, templateDriverMovements.movementId),
  )
  .leftJoin(
    templateAddresses,
    eq(templateJourneys.collectionAddressId, templateAddresses.id),
  )
  .where(eq(templates.id, templateId));
```

#### 3. Updating Records

```typescript
// Update template driver movement notes
await db
  .update(templateDriverMovements)
  .set({
    notes: "Updated: Driver has special training for wheelchair accessibility",
  })
  .where(eq(templateDriverMovements.id, driverMovementId));

// Update template with new notes
await db
  .update(templates)
  .set({
    notes: "VIP customer template - handle with extra care",
    updatedAt: new Date(),
  })
  .where(eq(templates.id, templateId));
```

### Using Validation Schemas

#### 1. Validate Input Data

```typescript
import { templateDriverMovementSchema } from "@/lib/validations/template";

export async function createTemplateDriverMovement(data: unknown) {
  try {
    // Validate input data
    const validatedData = templateDriverMovementSchema.parse(data);

    // Create record with validated data
    const result = await db
      .insert(templateDriverMovements)
      .values(validatedData)
      .returning();

    return { success: true, data: result[0] };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return {
        success: false,
        error: "Validation failed",
        details: error.errors,
      };
    }
    return { success: false, error: "Failed to create driver movement" };
  }
}
```

#### 2. Type-Safe Operations

```typescript
import { type TemplateJourneyInput } from "@/lib/validations/template";

function processTemplateJourney(journey: TemplateJourneyInput) {
  // TypeScript knows the exact structure of journey
  if (journey.isFlightEnabled && journey.flightNumber) {
    console.log(`Flight tracking enabled for ${journey.flightNumber}`);
  }

  // Access recurring off days (template-specific field)
  if (journey.recurringOffDays?.length) {
    console.log(`No service on: ${journey.recurringOffDays.join(", ")}`);
  }

  // Process addresses with full type safety
  if (journey.collection.latitude && journey.collection.longitude) {
    const coordinates = {
      lat: parseFloat(journey.collection.latitude),
      lng: parseFloat(journey.collection.longitude),
    };
  }
}
```

### Advanced Query Patterns

#### 1. Complex Filtering

```typescript
// Find templates with specific criteria
const templatesWithFilters = await db
  .select()
  .from(templates)
  .where(
    and(
      eq(templates.customerId, "customer-123"),
      or(
        eq(templates.vehicleClassId, "luxury"),
        eq(templates.vehicleClassId, "executive"),
      ),
    ),
  )
  .orderBy(desc(templates.createdAt));

// Find driver movements with notes
const driverMovementsWithNotes = await db
  .select({
    movement: templateDriverMovements,
    driver: drivers,
    template: templates,
  })
  .from(templateDriverMovements)
  .innerJoin(drivers, eq(templateDriverMovements.driverId, drivers.id))
  .innerJoin(
    templateMovements,
    eq(templateDriverMovements.movementId, templateMovements.id),
  )
  .innerJoin(
    templateJourneys,
    eq(templateMovements.journeyId, templateJourneys.id),
  )
  .innerJoin(templates, eq(templateJourneys.templateId, templates.id))
  .where(
    and(
      isNotNull(templateDriverMovements.notes),
      eq(templates.customerId, customerId),
    ),
  );
```

#### 2. Aggregation Queries

```typescript
// Count templates by customer
const templateCounts = await db
  .select({
    customerId: templates.customerId,
    count: count(templates.id),
    totalJourneys: count(templateJourneys.id),
  })
  .from(templates)
  .leftJoin(templateJourneys, eq(templates.id, templateJourneys.templateId))
  .groupBy(templates.customerId);

// Get template usage statistics
const templateStats = await db
  .select({
    templateId: templates.id,
    templateName: templates.name,
    journeyCount: count(templateJourneys.id),
    movementCount: count(templateMovements.id),
    driverAssignments: count(templateDriverMovements.id),
  })
  .from(templates)
  .leftJoin(templateJourneys, eq(templates.id, templateJourneys.templateId))
  .leftJoin(
    templateMovements,
    eq(templateJourneys.id, templateMovements.journeyId),
  )
  .leftJoin(
    templateDriverMovements,
    eq(templateMovements.id, templateDriverMovements.movementId),
  )
  .groupBy(templates.id, templates.name);
```

### Best Practices for Using Schemas

#### 1. Always Validate Input

```typescript
// ✅ Good - Always validate before database operations
const validatedData = createTemplateSchema.parse(inputData);
await db.insert(templates).values(validatedData);

// ❌ Bad - Direct database insertion without validation
await db.insert(templates).values(inputData);
```

#### 2. Use Transactions for Related Data

```typescript
// ✅ Good - Use transactions for complex operations
await db.transaction(async (tx) => {
  const [template] = await tx
    .insert(templates)
    .values(templateData)
    .returning();

  for (const journey of journeysData) {
    const [createdJourney] = await tx
      .insert(templateJourneys)
      .values({ ...journey, templateId: template.id })
      .returning();

    await tx
      .insert(templateMovements)
      .values(
        journey.movements.map((m) => ({ ...m, journeyId: createdJourney.id })),
      );
  }
});
```

#### 3. Handle Optional Fields Properly

```typescript
// ✅ Good - Handle nullable fields properly
const template = await createTemplateSchema.parse({
  name: "Airport Transfer",
  customerId: "customer-123",
  operatorId: "operator-456",
  notes: null, // Explicitly set nullable fields
  sourceId: null,
  vehicleClassId: null,
  // ... other fields
});
```

#### 4. Use Type Guards for Safety

```typescript
function isValidTemplateDriverMovement(
  data: unknown,
): data is TemplateDriverMovementInput {
  try {
    templateDriverMovementSchema.parse(data);
    return true;
  } catch {
    return false;
  }
}

// Usage
if (isValidTemplateDriverMovement(inputData)) {
  // TypeScript now knows inputData is properly typed
  await processDriverMovement(inputData);
}
```

This guide provides comprehensive examples of how to use the template database structure schemas effectively while maintaining type safety and data integrity.
