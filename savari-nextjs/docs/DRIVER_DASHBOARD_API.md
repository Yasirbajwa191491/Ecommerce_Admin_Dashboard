# Driver Dashboard Jobs API Documentation

## Overview

The Driver Dashboard Jobs API provides filtered job data for drivers with enhanced filtering capabilities including date ranges, presets, and status filtering.

**Endpoint:** `GET /api/driver/jobs/dashboard`

**Authentication:** Bearer token required in Authorization header

## Query Parameters

### Date Filtering

#### Preset Filters

Use predefined date ranges for common filtering scenarios.

| Parameter | Type   | Values                                               | Description                   |
| --------- | ------ | ---------------------------------------------------- | ----------------------------- |
| `preset`  | string | `"today"`, `"currentWeek"`, `"currentMonth"`, `null` | Predefined date range filters |

#### Custom Date Range

Use custom date ranges when preset is not provided or set to `null`.

| Parameter | Type   | Format        | Description                           |
| --------- | ------ | ------------- | ------------------------------------- |
| `from`    | string | ISO-8601 date | Start date for filtering (YYYY-MM-DD) |
| `to`      | string | ISO-8601 date | End date for filtering (YYYY-MM-DD)   |

### Status Filtering

Filter jobs by movement status.

| Parameter | Type   | Values                                                          | Description               |
| --------- | ------ | --------------------------------------------------------------- | ------------------------- |
| `status`  | string | `"Pending"`, `"Dispatched"`, `"Accepted"`, `"Rejected"`, `null` | Filter by movement status |

#### Status Mapping

- `"Pending"` → Filters jobs with `movementStatus = "Dispatched"`
- `"Dispatched"` → Filters jobs with `movementStatus = "Dispatched"`
- `"Accepted"` → Filters jobs with `movementStatus = "Accepted"`
- `"Rejected"` → Filters jobs with `movementStatus = "Rejected"`

### Null Values

All parameters accept `null` as a value, which disables that specific filter.

## Usage Examples

### 1. Today's Jobs

```bash
GET /api/driver/jobs/dashboard?preset=today
```

### 2. Current Week's Accepted Jobs

```bash
GET /api/driver/jobs/dashboard?preset=currentWeek&status=Accepted
```

### 3. Custom Date Range with Status Filter

```bash
GET /api/driver/jobs/dashboard?preset=null&from=2024-01-01&to=2024-01-31&status=Pending
```

### 4. Only Status Filter (No Date Filtering)

```bash
GET /api/driver/jobs/dashboard?preset=null&from=null&to=null&status=Dispatched
```

### 5. Custom Date Range (No Status Filter)

```bash
GET /api/driver/jobs/dashboard?preset=null&from=2024-01-15&to=2024-01-20&status=null
```

### 6. All Jobs (No Filtering)

```bash
GET /api/driver/jobs/dashboard?preset=null&from=null&to=null&status=null
```

## JavaScript/TypeScript Examples

### Using Fetch API

```javascript
// Today's pending jobs
const response = await fetch(
  "/api/driver/jobs/dashboard?preset=today&status=Pending",
  {
    headers: {
      Authorization: `Bearer ${driverToken}`,
      "Content-Type": "application/json",
    },
  },
);

const data = await response.json();
```

### Using Axios

```javascript
import axios from "axios";

// Custom date range with accepted jobs
const response = await axios.get("/api/driver/jobs/dashboard", {
  params: {
    preset: null,
    from: "2024-01-01",
    to: "2024-01-31",
    status: "Accepted",
  },
  headers: {
    Authorization: `Bearer ${driverToken}`,
  },
});
```

### React Hook Example

```typescript
import { useState, useEffect } from "react";

interface DashboardFilters {
  preset?: "today" | "currentWeek" | "currentMonth" | null;
  from?: string | null;
  to?: string | null;
  status?: "Pending" | "Dispatched" | "Accepted" | "Rejected" | null;
}

const useDashboardJobs = (filters: DashboardFilters) => {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchJobs = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();

        if (filters.preset !== undefined)
          params.append("preset", filters.preset?.toString() ?? "null");
        if (filters.from !== undefined)
          params.append("from", filters.from ?? "null");
        if (filters.to !== undefined) params.append("to", filters.to ?? "null");
        if (filters.status !== undefined)
          params.append("status", filters.status ?? "null");

        const response = await fetch(`/api/driver/jobs/dashboard?${params}`, {
          headers: {
            Authorization: `Bearer ${driverToken}`,
          },
        });

        const data = await response.json();
        setJobs(data.jobs);
      } catch (error) {
        console.error("Failed to fetch jobs:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchJobs();
  }, [filters]);

  return { jobs, loading };
};
```

## Response Format

### Success Response (200)

```json
{
  "success": true,
  "data": {
    "jobs": [
      {
        "id": 123,
        "prefix": "B001234",
        "journeyTypeName": "Airport Transfer",
        "luggageTypeName": "Standard",
        "name": "Airport to Hotel",
        "collectionAddress": {
          "name": "Heathrow Airport",
          "firstLineAddress": "Terminal 1, Heathrow Airport",
          "departureDate": "2024-01-15T10:30"
        },
        "vehicle": {
          "nickname": "Black Cab 01",
          "registrationNumber": "ABC123",
          "make": "Toyota",
          "model": "Prius"
        },
        "movementStatus": "Dispatched",
        "movementId": 456
      }
    ],
    "statistics": {
      "totalJobs": 15,
      "pendingJobs": 5,
      "acceptedJobs": 8
    }
  }
}
```

### Error Responses

#### Authentication Error (401)

```json
{
  "success": false,
  "message": "Invalid token",
  "errors": ["invalid_token"]
}
```

#### Validation Error (400)

```json
{
  "success": false,
  "message": "Invalid parameters",
  "errors": ["Invalid 'from' date"]
}
```

## Filter Logic

### Date Filtering Priority

1. If `preset` is provided and not `null`, use preset date range
2. If `preset` is `null` or not provided, use custom `from`/`to` dates
3. If only `from` is provided, filter from that date to end of day
4. If only `to` is provided, filter up to that date
5. If neither preset nor custom dates are provided, no date filtering is applied

### Status Filtering

- Status filtering is independent of date filtering
- If `status` is `null` or not provided, no status filtering is applied
- Status filtering uses exact matching based on the mapping table above

### Null Handling

- Any parameter set to `"null"` (string) is treated as if the parameter was not provided
- This allows frontend applications to explicitly disable filters by sending `null`

## Best Practices

### 1. Parameter Validation

Always validate parameters on the frontend before making requests:

```javascript
const validateFilters = (filters) => {
  if (filters.from && !isValidDate(filters.from)) {
    throw new Error("Invalid from date format");
  }
  if (filters.to && !isValidDate(filters.to)) {
    throw new Error("Invalid to date format");
  }
  if (
    filters.status &&
    !["Pending", "Dispatched", "Accepted", "Rejected"].includes(filters.status)
  ) {
    throw new Error("Invalid status value");
  }
};
```

### 2. Error Handling

Always handle potential errors gracefully:

```javascript
try {
  const response = await fetch("/api/driver/jobs/dashboard?" + params);

  if (!response.ok) {
    if (response.status === 401) {
      // Handle authentication error - redirect to login
      redirectToLogin();
      return;
    }
    throw new Error(`API Error: ${response.status}`);
  }

  const data = await response.json();
  // Handle success
} catch (error) {
  console.error("Failed to fetch dashboard jobs:", error);
  // Show error message to user
}
```

### 3. Efficient Filtering

For better user experience, consider:

- Debouncing filter changes to avoid excessive API calls
- Caching results for recently used filter combinations
- Showing loading states during API calls
- Providing clear feedback when no results are found

## Rate Limiting

The API follows standard rate limiting practices. If you encounter rate limiting:

- Implement exponential backoff for retries
- Cache results when possible
- Avoid making unnecessary requests

## Security Notes

- Always include the Bearer token in the Authorization header
- Tokens are validated on each request
- Invalid or expired tokens will return 401 Unauthorized
- Never expose tokens in URL parameters or logs
