# Utility Libraries

## Database Helpers

The database helpers provide standardized error handling, logging, and monitoring for database operations and API endpoints.

### Database Operations

#### Basic Usage

```typescript
import {
  safeDbInsert,
  safeDbUpdate,
  safeDbSelect,
  safeDbDelete,
} from "~/lib/utils/db-helpers";

// Database Insert
await safeDbInsert(
  "create_job",
  () => db.insert(jobs).values({ id, operatorId, title }),
  { userId, operatorId, metadata: { title } },
);

// Database Update
await safeDbUpdate(
  "update_job_status",
  () => db.update(jobs).set({ status: "completed" }).where(eq(jobs.id, jobId)),
  { userId, operatorId, metadata: { jobId, newStatus: "completed" } },
);

// Database Select (with slow query monitoring)
const user = await safeDbSelect(
  "fetch_user_profile",
  () => db.select().from(users).where(eq(users.id, userId)),
  { userId },
);

// Database Delete
await safeDbDelete(
  "remove_job",
  () => db.delete(jobs).where(eq(jobs.id, jobId)),
  { userId, operatorId, metadata: { jobId } },
);
```

#### Enhanced Operations with Retry Logic

```typescript
import { safeDbOperation } from "~/lib/utils/db-helpers";

// Auto-retry for transient connection errors
await safeDbOperation(
  "insert",
  "create_critical_record",
  () => db.insert(records).values(data),
  { userId, operatorId },
  2, // retry up to 2 times
);
```

### API Endpoint Wrappers

```typescript
import { safeApiOperation, captureBusinessEvent } from "~/lib/utils/db-helpers";

export async function POST(request: NextRequest) {
  return await safeApiOperation(
    "create_job_api",
    async () => {
      const body = await request.json();

      // Your API logic here
      const result = await createJob(body);

      // Capture business events
      captureBusinessEvent("job_created", {
        userId: body.userId,
        jobType: body.type,
      });

      return NextResponse.json({ success: true, data: result });
    },
    {
      userId: body?.userId,
      operation: "create_job_endpoint",
      metadata: { endpoint: "/api/jobs", method: "POST" },
    },
  );
}
```

### Business Event Tracking

```typescript
import { captureBusinessEvent } from "~/lib/utils/db-helpers";

// Track important business events
captureBusinessEvent("user_login", { userId, source: "clerk" });
captureBusinessEvent("job_completed", { jobId, duration: 1200 });
captureBusinessEvent("critical_error", { error: "payment_failed" }, "error");
```

### Error Context

All operations automatically include:

- Operation timing and performance metrics
- User and operator context for debugging
- Detailed error context and stack traces
- Automatic logging for console output and structured logging
- Integration with existing logger for consistent output

### Features

- **Performance Monitoring**: Automatic timing of operations
- **Error Classification**: Different wrappers for different operation types
- **Retry Logic**: Built-in retry for transient connection errors
- **Context Enrichment**: Automatic user and operation context for debugging
- **Business Events**: Track important business metrics and events
- **Slow Query Detection**: Automatic warnings for slow database queries
- **Structured Logging**: Consistent error and operation logging

### Best Practices

1. Always include context with userId when available
2. Use descriptive operation names for easier debugging
3. Include relevant metadata for business context
4. Use business events for important milestones
5. Choose appropriate error levels (info/warning/error) for business events

## Date Utilities

### formatDate

Formats dates consistently in the British format (DD/MM/YYYY).

```typescript
import { formatDate } from "~/lib/utils/formatDate";

// Basic usage
formatDate(new Date()); // Returns current date as "DD/MM/YYYY"

// Handles string dates
formatDate("2023-12-25"); // Returns "25/12/2023"

// Safely handles null/undefined
formatDate(null); // Returns ""

// Safely handles invalid dates
formatDate("invalid-date"); // Returns ""
```

Features:

- Consistent date formatting in British format (DD/MM/YYYY)
- Handles Date objects and date strings
- Safely handles null/undefined values
- Error handling for invalid dates
