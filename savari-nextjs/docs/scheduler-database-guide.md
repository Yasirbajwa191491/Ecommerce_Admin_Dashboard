# Scheduler Database Schema Guide

This document explains the scheduler database structure and provides guidance for implementing your own server actions.

## Overview

The scheduler system consists of two main tables with a **one-to-many relationship**:

1. **schedulers** - Main scheduler configuration (one scheduler)
2. **scheduler_date_ranges** - Multiple specific date ranges per scheduler (many ranges)

Each scheduler can have multiple date ranges, allowing for flexible scheduling scenarios where a single scheduler manages different time periods.

## Database Schema

### Schedulers Table

| Field              | Type      | Required | Default | Description                             |
| ------------------ | --------- | -------- | ------- | --------------------------------------- |
| `id`               | serial    | ✅       | auto    | Primary key                             |
| `name`             | text      | ✅       | -       | Scheduler name                          |
| `active`           | boolean   | ✅       | true    | Whether scheduler is active             |
| `startDate`        | timestamp | ✅       | -       | Start date of scheduler (with timezone) |
| `endDate`          | timestamp | ✅       | -       | End date of scheduler (with timezone)   |
| `recurringOffDays` | jsonb     | ❌       | null    | Array of recurring off days             |
| `offDays`          | jsonb     | ❌       | null    | Calculated array of all off days        |
| `createdAt`        | timestamp | ✅       | now()   | Creation timestamp                      |
| `updatedAt`        | timestamp | ✅       | now()   | Last update timestamp                   |

### Scheduler Date Ranges Table

| Field         | Type      | Required | Default | Description                      |
| ------------- | --------- | -------- | ------- | -------------------------------- |
| `id`          | serial    | ✅       | auto    | Primary key                      |
| `schedulerId` | integer   | ✅       | -       | Foreign key to schedulers        |
| `fromDate`    | timestamp | ✅       | -       | Range start date (with timezone) |
| `toDate`      | timestamp | ✅       | -       | Range end date (with timezone)   |
| `createdAt`   | timestamp | ✅       | now()   | Creation timestamp               |
| `updatedAt`   | timestamp | ✅       | now()   | Last update timestamp            |

## Database Schema Import

To use the schema in your server actions:

```typescript
import { db } from "@/db/drizzle";
import {
  schedulers,
  schedulerDateRanges,
  schedulersRelations,
  schedulerDateRangesRelations,
} from "@/db/schema/scheduler-schema";
import { eq, and, gte, lte, desc } from "drizzle-orm";
```

## Validation Schemas

Import the validation schemas for type-safe operations:

```typescript
import {
  createSchedulerSchema,
  updateSchedulerSchema,
  createSchedulerDateRangeSchema,
  updateSchedulerDateRangeSchema,
  addOffDaysSchema,
  removeOffDaysSchema,
  validateOffDay,
  validateOffDaysArray,
  type CreateSchedulerInput,
  type UpdateSchedulerInput,
  type CreateSchedulerDateRangeInput,
  type UpdateSchedulerDateRangeInput,
  type AddOffDaysInput,
  type RemoveOffDaysInput,
} from "@/lib/validations/scheduler";
```

## Server Action Implementation Examples

### 1. Creating a Scheduler

```typescript
"use server";

import { db } from "@/db/drizzle";
import { schedulers } from "@/db/schema/scheduler-schema";
import {
  createSchedulerSchema,
  type CreateSchedulerInput,
} from "@/lib/validations/scheduler";

export async function createScheduler(data: CreateSchedulerInput) {
  // Validate input
  const validatedData = createSchedulerSchema.parse(data);

  try {
    const [scheduler] = await db
      .insert(schedulers)
      .values({
        name: validatedData.name,
        active: validatedData.active,
        startDate: validatedData.startDate,
        endDate: validatedData.endDate,
        recurringOffDays: validatedData.recurringOffDays || null,
        offDays: validatedData.offDays || [],
      })
      .returning();

    return { success: true, data: scheduler };
  } catch (error) {
    return { success: false, error: "Failed to create scheduler" };
  }
}
```

### 2. Getting All Schedulers

```typescript
"use server";

import { db } from "@/db/drizzle";
import { schedulers } from "@/db/schema/scheduler-schema";
import { eq, desc } from "drizzle-orm";

export async function getAllSchedulers(activeOnly = false) {
  try {
    let query = db.select().from(schedulers);

    if (activeOnly) {
      query = query.where(eq(schedulers.active, true));
    }

    const result = await query.orderBy(desc(schedulers.createdAt));
    return { success: true, data: result };
  } catch (error) {
    return { success: false, error: "Failed to fetch schedulers" };
  }
}
```

### 3. Updating a Scheduler

```typescript
"use server";

import { db } from "@/db/drizzle";
import { schedulers } from "@/db/schema/scheduler-schema";
import {
  updateSchedulerSchema,
  type UpdateSchedulerInput,
} from "@/lib/validations/scheduler";
import { eq } from "drizzle-orm";

export async function updateScheduler(
  id: number,
  data: Omit<UpdateSchedulerInput, "id">,
) {
  // Validate input
  const validatedData = updateSchedulerSchema.parse({ ...data, id });

  try {
    const [updatedScheduler] = await db
      .update(schedulers)
      .set({
        ...validatedData,
        updatedAt: new Date(),
      })
      .where(eq(schedulers.id, id))
      .returning();

    if (!updatedScheduler) {
      return { success: false, error: "Scheduler not found" };
    }

    return { success: true, data: updatedScheduler };
  } catch (error) {
    return { success: false, error: "Failed to update scheduler" };
  }
}
```

### 4. Managing Off Days

```typescript
"use server";

import { db } from "@/db/drizzle";
import { schedulers } from "@/db/schema/scheduler-schema";
import {
  addOffDaysSchema,
  type AddOffDaysInput,
} from "@/lib/validations/scheduler";
import { eq } from "drizzle-orm";

export async function addOffDaysToScheduler(data: AddOffDaysInput) {
  // Validate input
  const validatedData = addOffDaysSchema.parse(data);

  try {
    // Get existing scheduler
    const [existingScheduler] = await db
      .select()
      .from(schedulers)
      .where(eq(schedulers.id, validatedData.schedulerId))
      .limit(1);

    if (!existingScheduler) {
      return { success: false, error: "Scheduler not found" };
    }

    // Merge off days (remove duplicates)
    const currentOffDays = (existingScheduler.offDays as string[]) || [];
    const updatedOffDays = [
      ...new Set([...currentOffDays, ...validatedData.offDays]),
    ];

    // Update scheduler
    const [updatedScheduler] = await db
      .update(schedulers)
      .set({
        offDays: updatedOffDays,
        updatedAt: new Date(),
      })
      .where(eq(schedulers.id, validatedData.schedulerId))
      .returning();

    return { success: true, data: updatedScheduler };
  } catch (error) {
    return { success: false, error: "Failed to add off days" };
  }
}
```

### 5. Creating Date Ranges

```typescript
"use server";

import { db } from "@/db/drizzle";
import { schedulerDateRanges } from "@/db/schema/scheduler-schema";
import {
  createSchedulerDateRangeSchema,
  type CreateSchedulerDateRangeInput,
} from "@/lib/validations/scheduler";

export async function createSchedulerDateRange(
  data: CreateSchedulerDateRangeInput,
) {
  // Validate input
  const validatedData = createSchedulerDateRangeSchema.parse(data);

  try {
    const [dateRange] = await db
      .insert(schedulerDateRanges)
      .values(validatedData)
      .returning();

    return { success: true, data: dateRange };
  } catch (error) {
    return { success: false, error: "Failed to create date range" };
  }
}
```

### 6. Getting Date Ranges for a Scheduler

```typescript
"use server";

import { db } from "@/db/drizzle";
import { schedulerDateRanges } from "@/db/schema/scheduler-schema";
import { eq } from "drizzle-orm";

export async function getSchedulerDateRanges(schedulerId: number) {
  try {
    const ranges = await db
      .select()
      .from(schedulerDateRanges)
      .where(eq(schedulerDateRanges.schedulerId, schedulerId))
      .orderBy(schedulerDateRanges.fromDate);

    return { success: true, data: ranges };
  } catch (error) {
    return { success: false, error: "Failed to fetch date ranges" };
  }
}
```

### 7. Complex Query - Check if Date is Off Day

```typescript
"use server";

import { db } from "@/db/drizzle";
import { schedulers } from "@/db/schema/scheduler-schema";
import { and, eq, lte, gte } from "drizzle-orm";

export async function isDateOffDay(date: string) {
  try {
    const activeSchedulers = await db
      .select()
      .from(schedulers)
      .where(
        and(
          eq(schedulers.active, true),
          lte(schedulers.startDate, date),
          gte(schedulers.endDate, date),
        ),
      );

    for (const scheduler of activeSchedulers) {
      const offDays = (scheduler.offDays as string[]) || [];
      if (offDays.includes(date)) {
        return { success: true, data: { isOffDay: true, scheduler } };
      }
    }

    return { success: true, data: { isOffDay: false } };
  } catch (error) {
    return { success: false, error: "Failed to check off day status" };
  }
}
```

## Best Practices for Server Actions

### 1. Error Handling Pattern

Always use consistent error handling:

```typescript
export async function yourServerAction(data: InputType) {
  try {
    // Validate input
    const validatedData = schema.parse(data);

    // Database operation
    const result = await db.operation();

    return { success: true, data: result };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return {
        success: false,
        error: "Validation failed",
        details: error.errors,
      };
    }
    return { success: false, error: "Operation failed" };
  }
}
```

### 2. Validation First

Always validate inputs before database operations:

```typescript
// ✅ Good
const validatedData = createSchedulerSchema.parse(data);
const result = await db.insert(schedulers).values(validatedData);

// ❌ Bad
const result = await db.insert(schedulers).values(data);
```

### 3. Return Type Consistency

Use consistent return types across all server actions:

```typescript
type ServerActionResult<T> =
  | {
      success: true;
      data: T;
    }
  | {
      success: false;
      error: string;
      details?: any;
    };
```

### 4. Off Days Validation

Always validate off days format:

```typescript
import { validateOffDaysArray } from "@/lib/validations/scheduler";

if (data.offDays && !validateOffDaysArray(data.offDays)) {
  return {
    success: false,
    error: "Invalid off day format. Use YYYY-MM-DD format.",
  };
}
```

## Data Structure Examples

### Recurring Off Days

The `recurringOffDays` field stores an array of day names:

```json
["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
```

### Off Days

The `offDays` field stores calculated specific dates:

```json
[
  "2025-01-04", // Saturday
  "2025-01-05", // Sunday
  "2025-01-11", // Saturday
  "2025-01-12" // Sunday
  // ... all weekends for the year
]
```

## Helper Functions Available

### Validation Helpers

```typescript
import {
  validateOffDay,
  validateOffDaysArray,
  validateDayOfWeek,
  validateDateRange,
} from "@/lib/validations/scheduler";

// Validate single off day
const isValid = validateOffDay("2025-12-25"); // Returns true

// Validate array of off days
const offDays = ["2025-12-25", "2025-01-01"];
const allValid = validateOffDaysArray(offDays); // Returns true

// Validate day of week
const isDayValid = validateDayOfWeek("Monday"); // Returns true

// Validate date range
const isRangeValid = validateDateRange(
  new Date("2025-01-01"),
  new Date("2025-12-31"),
); // Returns true
```

### Schema Helpers

```typescript
import {
  isOffDay,
  getDayOfWeek,
  isValidDateRange,
} from "@/db/schema/scheduler-schema";

// Check if date is in off days array
const offDays = ["2025-12-25", "2025-01-01"];
const isChristmasOff = isOffDay("2025-12-25", offDays); // Returns true

// Get day of week from date string
const dayName = getDayOfWeek("2025-12-25"); // Returns "Wednesday"

// Validate date range
const isValid = isValidDateRange("2025-01-01", "2025-12-31"); // Returns true
```

## Database Migration

To add these tables to your existing database:

```sql
-- Create schedulers table
CREATE TABLE schedulers (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT true,
  start_date TIMESTAMP WITH TIME ZONE NOT NULL,
  end_date TIMESTAMP WITH TIME ZONE NOT NULL,
  recurring_off_days JSONB,
  off_days JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- Create scheduler_date_ranges table
CREATE TABLE scheduler_date_ranges (
  id SERIAL PRIMARY KEY,
  scheduler_id INTEGER NOT NULL REFERENCES schedulers(id) ON DELETE CASCADE,
  from_date TIMESTAMP WITH TIME ZONE NOT NULL,
  to_date TIMESTAMP WITH TIME ZONE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- Add indexes for performance
CREATE INDEX schedulers_name_idx ON schedulers(name);
CREATE INDEX schedulers_active_idx ON schedulers(active);
CREATE INDEX schedulers_date_range_idx ON schedulers(start_date, end_date);
CREATE INDEX scheduler_date_ranges_scheduler_id_idx ON scheduler_date_ranges(scheduler_id);
CREATE INDEX scheduler_date_ranges_date_range_idx ON scheduler_date_ranges(from_date, to_date);
```

## Integration with Jobs System

You can integrate this with your existing jobs system by checking scheduler availability before creating jobs:

```typescript
"use server";

import { isDateOffDay } from "./your-scheduler-actions";
import { createJob } from "./your-job-actions";

export async function createJobIfAvailable(jobData: CreateJobInput) {
  const offDayCheck = await isDateOffDay(jobData.jobDate);

  if (!offDayCheck.success) {
    return { success: false, error: "Failed to check scheduler availability" };
  }

  if (offDayCheck.data.isOffDay) {
    return { success: false, error: "Cannot create job on scheduled off day" };
  }

  return await createJob(jobData);
}
```

This guide provides all the tools and patterns you need to implement robust server actions for the scheduler system while maintaining type safety and proper validation.
