# Date & Time Handling Best Practices

## Storage Strategy: ISO Strings in UTC

### ✅ **Recommended Database Schema**

```sql
-- Store ALL dates as timestamptz (timestamp with timezone)
job_date timestamptz NOT NULL,
created_at timestamptz DEFAULT now() NOT NULL,
updated_at timestamptz DEFAULT now() NOT NULL
```

### ❌ **Avoid This Pattern**

```sql
-- Don't use bigint for business dates
job_date bigint -- This makes queries harder and less readable
```

### **Why ISO Strings in UTC Are Superior**

1. **Human Readable**: `2024-01-15T14:30:00Z` vs `1705327800000`
2. **Database Functions**: Native PostgreSQL date functions work properly
3. **Query Performance**: Proper indexing and range queries
4. **Standards Compliance**: ISO 8601 international standard
5. **Timezone Safety**: PostgreSQL handles timezone conversions correctly

## Storage Implementation

### **Database Schema Pattern**

```ts
// Use this pattern for ALL date fields
export const jobs = pgTable("jobs", {
    id: serial("id").primaryKey(),
    operatorId: text("operator_id").notNull(),
    
    // Business date - store as timestamptz
    jobDate: timestamp("job_date", { withTimezone: true, mode: "date" }).notNull(),
    
    // System dates - store as timestamptz
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
});
```

### **Migration Strategy**

```sql
-- Convert existing bigint dates to timestamptz
ALTER TABLE jobs ADD COLUMN job_date_new timestamptz;
UPDATE jobs SET job_date_new = to_timestamp(job_date / 1000);
ALTER TABLE jobs DROP COLUMN job_date;
ALTER TABLE jobs RENAME COLUMN job_date_new TO job_date;
```

## Display Strategy: Always Convert to Operator Timezone

### **Simplified Display Component**

```tsx
interface DateDisplayProps {
    date: Date | string | null;
    operatorTimeZone: string;
    format?: string;
}

export function DateDisplay({ date, operatorTimeZone, format = "dd/MM/yyyy HH:mm" }: DateDisplayProps) {
    if (!date) return <span className="text-muted-foreground">-</span>;
    
    try {
        const dt = typeof date === "string" 
            ? DateTime.fromISO(date, { zone: "utc" })
            : DateTime.fromJSDate(date, { zone: "utc" });
            
        return <span>{dt.setZone(operatorTimeZone).toFormat(format)}</span>;
    } catch {
        return <span className="text-muted-foreground">Invalid date</span>;
    }
}
```

### **Simplified Input Component**

```tsx
interface DateTimePickerProps {
    value: Date | null;
    onChange: (date: Date | null) => void;
    operatorTimeZone: string;
}

export function DateTimePicker({ value, onChange, operatorTimeZone }: DateTimePickerProps) {
    const handleChange = (localDate: Date) => {
        // Convert from operator timezone to UTC for storage
        const utcDate = DateTime.fromJSDate(localDate, { zone: operatorTimeZone }).toUTC().toJSDate();
        onChange(utcDate);
    };
    
    // Display value in operator timezone
    const displayValue = value 
        ? DateTime.fromJSDate(value, { zone: "utc" }).setZone(operatorTimeZone).toJSDate()
        : null;
    
    return (
        <Calendar
            mode="single"
            selected={displayValue}
            onSelect={handleChange}
        />
    );
}
```

## Type Safety Strategy

### **Consistent Type Definitions**

```ts
// Use consistent types throughout your app
export interface JobDates {
    jobDate: Date;           // Always Date object in UTC
    createdAt: Date;         // Always Date object in UTC
    updatedAt: Date;         // Always Date object in UTC
}

// Server functions return UTC dates
export async function getJob(id: string): Promise<Job> {
    const result = await db.select().from(jobs).where(eq(jobs.id, id));
    return {
        ...result[0],
        jobDate: result[0].jobDate,     // Already a Date object from Drizzle
        createdAt: result[0].createdAt, // Already a Date object from Drizzle
        updatedAt: result[0].updatedAt, // Already a Date object from Drizzle
    };
}
```

## Query Strategy

### **Proper Date Queries**

```ts
// Range queries work naturally with timestamptz
export async function getJobsInRange(startDate: Date, endDate: Date) {
    return db.select()
        .from(jobs)
        .where(
            and(
                gte(jobs.jobDate, startDate),
                lte(jobs.jobDate, endDate)
            )
        );
}

// Use database functions for complex queries
export async function getJobsThisWeek() {
    return db.select()
        .from(jobs)
        .where(
            sql`${jobs.jobDate} >= date_trunc('week', now()) 
                AND ${jobs.jobDate} < date_trunc('week', now()) + interval '1 week'`
        );
}
```

## Migration Plan

### **Phase 1: Database Schema**

1. Add new timestamptz columns alongside existing bigint columns
2. Create data migration script to convert milliseconds to timestamps
3. Update all queries to use new columns
4. Drop old columns

### **Phase 2: Application Code**

1. Update all date validations to expect Date objects
2. Simplify DateTimePicker component
3. Update all server functions to return Date objects
4. Add type safety with proper interfaces

### **Phase 3: Testing**

1. Test timezone conversions thoroughly
2. Test date range queries
3. Test edge cases (DST transitions, leap years)
4. Performance test with large datasets

## Performance Considerations

### **Database Indexing**

```sql
-- Create proper indexes for date queries
CREATE INDEX jobs_job_date_idx ON jobs(job_date);
CREATE INDEX jobs_operator_job_date_idx ON jobs(operator_id, job_date);
```

### **Query Optimization**

```ts
// Use database-level date functions instead of application-level filtering
const recentJobs = await db.select()
    .from(jobs)
    .where(sql`${jobs.jobDate} >= now() - interval '7 days'`)
    .orderBy(desc(jobs.jobDate));
```

## Error Handling

### **Robust Date Validation**

```ts
export function validateDate(date: unknown): Date | null {
    if (date instanceof Date && !isNaN(date.getTime())) {
        return date;
    }
    
    if (typeof date === "string") {
        const parsed = DateTime.fromISO(date);
        if (parsed.isValid) {
            return parsed.toJSDate();
        }
    }
    
    return null;
}
```

## Summary

1. **Storage**: Use `timestamptz` for all date fields, not `bigint`
2. **Display**: Convert UTC dates to operator timezone for display
3. **Input**: Convert operator timezone to UTC for storage
4. **Types**: Use consistent Date objects throughout the application
5. **Performance**: Leverage database date functions and proper indexing

This approach provides:

- **Consistency**: All dates handled the same way
- **Reliability**: Proper timezone handling
- **Performance**: Database-optimized queries
- **Maintainability**: Simple, clear code
- **Standards Compliance**: ISO 8601 format
