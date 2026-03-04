# Driver Jobs API Documentation

## Overview

The Driver Jobs API provides endpoints for drivers to retrieve and manage their assigned jobs. This document outlines the request/response payloads with examples of both populated values and null/empty cases.

## Base Information

- **Base URL**: `/api/driver/jobs`
- **Authentication**: Requires valid driver session
- **Content-Type**: `application/json`

## Endpoints

### 1. GET `/api/driver/jobs` - Get Driver Jobs List

#### Request Parameters

| Parameter | Type   | Required | Description           | Example Values                               |
| --------- | ------ | -------- | --------------------- | -------------------------------------------- |
| `preset`  | string | No       | Predefined date range | `"today"`, `"currentWeek"`, `"currentMonth"` |
| `from`    | string | No       | Start date (ISO-8601) | `"2024-01-15"`, `"2024-01-15T09:30:00Z"`     |
| `to`      | string | No       | End date (ISO-8601)   | `"2024-01-20"`, `"2024-01-20T18:00:00Z"`     |

#### Example Requests

```http
GET /api/driver/jobs?preset=today
GET /api/driver/jobs?from=2024-01-15&to=2024-01-20
GET /api/driver/jobs?preset=currentWeek
```

#### Success Response (200)

**Structure:**

```json
{
  "data": [
    {
      "job": {
        "id": number,
        "prefix": string ,
        "type": string (Booking you will receive so no need to show),
        "bookingStatus": string | "Confirmed"  only Confirmed booking will show,
        "jobDate": timestamp date ,
        "notes": string | null,
        "customer": {
          "id": string,
          "firstName": string ,
          "lastName": string | null,
          "email": string ,
          "phone": string | null,
          "addressLine1": string | null,
          "addressLine2": string | null,
          "city": string | null,
          "postcode": string | null,
          "country": string | null,
          "notes": string | null
        }
      },
      "journey": {
        "id": number,
        "flightNumber": string | null,
        "isReturn": boolean,
        "collectionAddress": {
          "id": number,
          "name": string | null,
          "firstLineAddress": string | null,
          "secondLineAddress": string | null,
          "country": string | null,
          "county": string | null,
          "postCode": string | null,
          "latitude": number | null,
          "longitude": number | null,
          "passengers": number | 0,
          "departureDate": string | timestamp,
          "arrivalDate": string | timestamp
        } | null,
        "destinationAddress": {
          "id": number,
          "name": string | null,
          "firstLineAddress": string | null,
          "secondLineAddress": string | null,
          "country": string | null,
          "county": string | null,
          "postCode": string | null,
          "latitude": number | null,
          "longitude": number | null,
          "passengers": number | null,
          "passengers": number | 0,
          "departureDate": string | timestamp,
          "arrivalDate": string | timestamp
        } | null,
        "returnCollectionAddress": {  will show only when isReturn true
          "id": number,
          "name": string | null,
          "firstLineAddress": string | null,
          "secondLineAddress": string | null,
          "country": string | null,
          "county": string | null,
          "postCode": string | null,
          "latitude": number | null,
          "longitude": number | null,
          "passengers": number | null,
          "departureDate": timestamp | null,
          "arrivalDate": timestamp | null
        } | null,
        "returnDestinationAddress": { will show only when isReturn true
          "id": number,
          "name": string | null,
          "firstLineAddress": string | null,
          "secondLineAddress": string | null,
          "country": string | null,
          "county": string | null,
          "postCode": string | null,
          "latitude": number | null,
          "longitude": number | null,
          "passengers": number | null,
         "departureDate": timestamp | null,
          "arrivalDate": timestamp | null
        } | null,
        "stops": [
          {
            "id": number,
            "name": string | null,
            "firstLineAddress": string | null,
            "secondLineAddress": string | null,
            "country": string | null,
            "county": string | null,
            "postCode": string | null,
            "latitude": number | null,
            "longitude": number | null,
            "passengers": number | null,
            "departureDate": timestamp | null,
          "arrivalDate": timestamp | null
          }
        ],
        "returnStops": [
          {
            "id": number,
            "name": string | null,
            "firstLineAddress": string | null,
            "secondLineAddress": string | null,
            "country": string | null,
            "county": string | null,
            "postCode": string | null,
            "latitude": number | null,
            "longitude": number | null,
            "passengers": number | null,
            "departureDate": timestamp | null,
          "arrivalDate": timestamp | null
          }
        ]
      },
      "movement": {
        "id": number,
        "price": number | null,
        "vat": number | null,
        "vatType": string | null,
        "totalPrice": number | null,
        "numberOfDrivers": number | null,
        "status": string,
        "vehicle": {
          "id": string,
          "registrationNumber": string | null,
          "make": string | null,
          "model": string | null,
          "maxSeats": number | null,
          "fuelType": string | null,
          "vin": string | null,
          "type": string | null,
          "class": string | null,
          "vehicleClass": {
            "id": string,
            "name": string | null,
            "description": string | null
          } | null,
          "vehicleType": {
            "id": string,
            "name": string | null,
            "description": string | null
          } | null
        } | null
      }
    }
  ]
}
```

#### Example Success Response - Fully Populated

```json
{
  "data": [
    {
      "job": {
        "id": 12345,
        "prefix": "SAV",
        "type": "Transfer",
        "bookingStatus": "Confirmed",
        "jobDate": "2024-01-15T09:30",
        "notes": "VIP customer - handle with care",
        "customer": {
          "id": "cust_123",
          "firstName": "John",
          "lastName": "Smith",
          "email": "john.smith@example.com",
          "phone": "+44 7700 900123",
          "addressLine1": "123 Main Street",
          "addressLine2": "Apartment 4B",
          "city": "London",
          "postcode": "SW1A 1AA",
          "country": "United Kingdom",
          "notes": "Frequent traveler",
          "status": "Active"
        }
      },
      "journey": {
        "id": 67890,
        "flightNumber": "BA123",
        "isReturn": true,
        "collectionAddress": {
          "id": 1001,
          "name": "Heathrow Airport Terminal 5",
          "firstLineAddress": "Heathrow Airport",
          "secondLineAddress": "Terminal 5 Arrivals",
          "country": "United Kingdom",
          "county": "Greater London",
          "postCode": "TW6 2GA",
          "latitude": 51.47,
          "longitude": -0.4543,
          "passengers": 2,
          "departureDate": "2024-01-15T09:30",
          "arrivalDate": "2024-01-15T09:45"
        },
        "destinationAddress": {
          "id": 1002,
          "name": "The Savoy Hotel",
          "firstLineAddress": "Strand",
          "secondLineAddress": "Covent Garden",
          "country": "United Kingdom",
          "county": "Greater London",
          "postCode": "WC2R 0EU",
          "latitude": 51.5108,
          "longitude": -0.1203,
          "passengers": 2,
          "departureDate": "2024-01-15T10:30",
          "arrivalDate": "2024-01-15T11:00"
        },
        "returnCollectionAddress": {
          "id": 1002,
          "name": "The Savoy Hotel",
          "firstLineAddress": "Strand",
          "secondLineAddress": "Covent Garden",
          "country": "United Kingdom",
          "county": "Greater London",
          "postCode": "WC2R 0EU",
          "latitude": 51.5108,
          "longitude": -0.1203,
          "passengers": 2,
          "departureDate": "2024-01-20T14:00",
          "arrivalDate": "2024-01-20T14:15"
        },
        "returnDestinationAddress": {
          "id": 1001,
          "name": "Heathrow Airport Terminal 5",
          "firstLineAddress": "Heathrow Airport",
          "secondLineAddress": "Terminal 5 Departures",
          "country": "United Kingdom",
          "county": "Greater London",
          "postCode": "TW6 2GA",
          "latitude": 51.47,
          "longitude": -0.4543,
          "passengers": 2,
          "departureDate": "2024-01-20T15:00",
          "arrivalDate": "2024-01-20T15:30"
        },
        "stops": [
          {
            "id": 1003,
            "name": "Oxford Street Shopping Center",
            "firstLineAddress": "300 Oxford Street",
            "secondLineAddress": null,
            "country": "United Kingdom",
            "county": "Greater London",
            "postCode": "W1C 1DX",
            "latitude": 51.5154,
            "longitude": -0.1423,
            "passengers": 1,
            "departureDate": "2024-01-15T11:30",
            "arrivalDate": "2024-01-15T11:45"
          }
        ],
        "returnStops": [
          {
            "id": 1004,
            "name": "Buckingham Palace",
            "firstLineAddress": "Buckingham Palace",
            "secondLineAddress": "Westminster",
            "country": "United Kingdom",
            "county": "Greater London",
            "postCode": "SW1A 1AA",
            "latitude": 51.5014,
            "longitude": -0.1419,
            "passengers": 2,
            "departureDate": "2024-01-20T13:00",
            "arrivalDate": "2024-01-20T13:15"
          }
        ]
      },
      "movement": {
        "id": 999,
        "price": 85.0,
        "vat": 17.0,
        "vatType": "Standard",
        "totalPrice": 102.0,
        "numberOfDrivers": 1,
        "status": "Accepted",
        "vehicle": {
          "id": "veh_456",
          "registrationNumber": "AB12 CDE",
          "make": "Mercedes-Benz",
          "model": "E-Class",
          "maxSeats": 4,
          "fuelType": "Hybrid",
          "vin": "WDD2130451A123456",
          "type": "sedan",
          "class": "executive",
          "vehicleClass": {
            "id": "class_exec",
            "name": "Executive",
            "description": "Premium executive vehicles"
          },
          "vehicleType": {
            "id": "type_sedan",
            "name": "Sedan",
            "description": "4-door sedan vehicles"
          }
        }
      }
    }
  ]
}
```

#### Example Success Response - Minimal/Null Values

```json
{
  "data": [
    {
      "job": {
        "id": 12346,
        "prefix": null,
        "type": null,
        "bookingStatus": "Pending",
        "jobDate": null,
        "notes": null,
        "customer": {
          "id": "cust_124",
          "firstName": "Jane",
          "lastName": null,
          "email": null,
          "phone": null,
          "addressLine1": null,
          "addressLine2": null,
          "city": null,
          "postcode": null,
          "country": null,
          "notes": null,
          "status": null
        }
      },
      "journey": {
        "id": 67891,
        "flightNumber": null,
        "isReturn": false,
        "collectionAddress": {
          "id": 1005,
          "name": null,
          "firstLineAddress": "Unknown Location",
          "secondLineAddress": null,
          "country": null,
          "county": null,
          "postCode": null,
          "latitude": null,
          "longitude": null,
          "passengers": null,
          "departureDate": null,
          "arrivalDate": null
        },
        "destinationAddress": null,
        "returnCollectionAddress": null,
        "returnDestinationAddress": null,
        "stops": [],
        "returnStops": []
      },
      "movement": {
        "id": 1000,
        "price": null,
        "vat": null,
        "vatType": null,
        "totalPrice": null,
        "numberOfDrivers": null,
        "status": "Dispatched",
        "vehicle": null
      }
    }
  ]
}
```

#### Example Empty Response

```json
{
  "data": []
}
```

### 2. GET `/api/driver/jobs/dashboard` - Get Driver Jobs Dashboard

#### Request Parameters

Same as the main jobs endpoint.

#### Success Response (200)

**Structure:**

```json
{
  "jobs": [
    {
      "id": number,
      "prefix": string | null,
      "journeyTypeName": string | null,
      "name": string | null,
      "collectionAddress": {
        "name": string | null,
        "firstLineAddress": string | null,
        "departureDate": string | null
      },
      "vehicle": {
        "nickname": string | null,
        "registrationNumber": string | null,
        "make": string | null,
        "model": string | null
      },
      "movementStatus": string,
      "movementId": number
    }
  ],
  "statistics": {
    "totalJobs": number,
    "pendingJobs": number,
    "acceptedJobs": number
  }
}
```

#### Example Dashboard Response

```json
{
  "jobs": [
    {
      "id": 12345,
      "prefix": "SAV",
      "journeyTypeName": "Airport Transfer",
      "name": "Heathrow to Central London",
      "collectionAddress": {
        "name": "Heathrow Airport Terminal 5",
        "firstLineAddress": "Heathrow Airport",
        "departureDate": "2024-01-15T09:30"
      },
      "vehicle": {
        "nickname": "Executive 1",
        "registrationNumber": "AB12 CDE",
        "make": "Mercedes-Benz",
        "model": "E-Class"
      },
      "movementStatus": "Accepted",
      "movementId": 999
    },
    {
      "id": 12346,
      "prefix": null,
      "journeyTypeName": null,
      "name": null,
      "collectionAddress": {
        "name": null,
        "firstLineAddress": "Unknown Location",
        "departureDate": null
      },
      "vehicle": {
        "nickname": null,
        "registrationNumber": null,
        "make": null,
        "model": null
      },
      "movementStatus": "Dispatched",
      "movementId": 1000
    }
  ],
  "statistics": {
    "totalJobs": 5,
    "pendingJobs": 2,
    "acceptedJobs": 3
  }
}
```

### 3. GET `/api/driver/jobs/{movementId}` - Get Specific Job by Movement ID

#### Path Parameters

| Parameter    | Type   | Required | Description     |
| ------------ | ------ | -------- | --------------- |
| `movementId` | number | Yes      | The movement ID |

#### Success Response (200)

Returns the same structure as a single item from the main jobs endpoint.

#### Error Response (404)

```json
{
  "message": "Job not found or not assigned to this driver",
  "errors": []
}
```

## Error Responses

### Validation Error (400)

```json
{
  "message": "Invalid parameters",
  "errors": ["Invalid 'from' date", "Invalid 'to' date"]
}
```

### Authentication Error (401)

```json
{
  "message": "Unauthorized",
  "errors": ["Invalid or expired session"]
}
```

### Method Not Allowed (405)

```json
{
  "message": "Method not allowed",
  "errors": []
}
```

### Internal Server Error (500)

```json
{
  "message": "Internal server error",
  "errors": ["Error details"]
}
```

## Data Types & Notes

### Date Format

- All dates are returned in ISO-8601 format: `"yyyy-MM-dd'T'HH:mm"`
- Dates are converted to the operator's timezone
- Null dates are represented as `null`

### Movement Status Values

- `"Unassigned"` - Not yet assigned to any driver
- `"Assigned"` - Assigned but not yet dispatched
- `"Dispatched"` - Sent to driver, awaiting response
- `"Accepted"` - Driver has accepted the job
- `"Rejected"` - Driver has rejected the job
- Additional statuses may be available

### Booking Status Values

- `"Confirmed"` - Booking is confirmed
- `"Pending"` - Awaiting confirmation
- `"Cancelled"` - Booking cancelled
- Additional statuses may be available

### Null Value Patterns

The following fields commonly have `null` values:

- **Customer contact details**: `email`, `phone`, `addressLine2`
- **Address details**: `secondLineAddress`, `county`, `latitude`, `longitude`
- **Vehicle details**: All vehicle-related fields when no vehicle assigned
- **Journey details**: `flightNumber`, return addresses for one-way trips
- **Pricing**: `price`, `vat`, `totalPrice` when not yet calculated
- **Stops**: Empty arrays `[]` when no intermediate stops

### Array Fields

- `stops`: Array of pickup stops (filtered by type 'pickup')
- `returnStops`: Array of drop-off stops (filtered by type 'drop_off')
- Both arrays can be empty `[]`

## Authentication

All endpoints require a valid driver session. Include the session token in your request headers or cookies as configured by your authentication system.

## Rate Limiting

API calls may be subject to rate limiting. Implement appropriate retry logic with exponential backoff.

## Caching

- Operator timezone data is cached for 1 hour
- Consider implementing client-side caching for job data with appropriate TTL values
