# Secure Public Job API

This API allows external websites to create jobs in the Savari system using a secure hash-based authentication method.

## Authentication

The API uses a hash-based authentication system. You need to:

1. **Generate a hash** using the `/api/public/operator-hash` endpoint
2. **Include the hash** in the `x-operator-hash` header with all requests

### Generate Operator Hash

```bash
curl -X POST https://your-domain.com/api/public/operator-hash \
  -H "Content-Type: application/json" \
  -d '{
    "operatorId": "your-operator-uuid"
  }'
```

Response:

```json
{
  "success": true,
  "data": {
    "operatorId": "your-operator-uuid",
    "operatorName": "Operator Name",
    "hashedOperatorId": "a1b2c3d4e5f6g7h8",
    "usage": {
      "header": "x-operator-hash",
      "value": "a1b2c3d4e5f6g7h8",
      "example": "curl command..."
    }
  }
}
```

## Get Available Options

Before creating jobs, you can fetch available vehicle classes, luggage types, and journey types for the operator.

### Get Vehicle Classes

**Endpoint:** `GET /api/public/vehicle-classes`

**Headers:**

- `x-operator-hash: your-hashed-operator-id`

**Response:**

```json
{
  "success": true,
  "data": [
    {
      "id": "uuid-1",
      "name": "Standard",
      "description": "Standard vehicle class"
    },
    {
      "id": "uuid-2",
      "name": "Luxury",
      "description": "Luxury vehicle class with premium amenities"
    }
  ],
  "requestId": "uuid"
}
```

### Get Luggage Types

**Endpoint:** `GET /api/public/luggage-types`

**Headers:**

- `x-operator-hash: your-hashed-operator-id`

**Response:**

```json
{
  "success": true,
  "data": [
    {
      "id": "uuid-1",
      "name": "Standard",
      "description": "Standard luggage allowance"
    },
    {
      "id": "uuid-2",
      "name": "Extra Large",
      "description": "Extra large luggage allowance"
    }
  ],
  "requestId": "uuid"
}
```

### Get Journey Types

**Endpoint:** `GET /api/public/journey-types`

**Headers:**

- `x-operator-hash: your-hashed-operator-id`

**Response:**

```json
{
  "success": true,
  "data": [
    {
      "id": "uuid-1",
      "name": "Airport Transfer"
    },
    {
      "id": "uuid-2",
      "name": "City Transfer"
    }
  ],
  "requestId": "uuid"
}
```

## Create Job

**Endpoint:** `POST /api/public/jobs`

**Headers:**

- `Content-Type: application/json`
- `x-operator-hash: your-hashed-operator-id`

### Request Schema

```json
{
  "customerName": "John Doe",
  "customerEmail": "john.doe@example.com",
  "customerPhone": "+1234567890",
  "vehicleClassId": "uuid-vehicle-class", // Optional - use ID from vehicle-classes endpoint
  "luggageTypeId": "uuid-luggage-type", // Optional - use ID from luggage-types endpoint
  "journeyTypeId": "uuid-journey-type", // Optional - use ID from journey-types endpoint
  "notes": "Special instructions",
  "journeys": [
    {
      "name": "Airport Transfer",
      "flightNumber": "BA123", // Optional - enables flight tracking if provided
      "return": false,
      "collection": {
        "name": "Home Address", // Required
        "firstLineAddress": "123 Main Street", // Optional
        "secondLineAddress": "Apt 4B", // Optional
        "country": "UK", // Optional
        "county": "London", // Optional
        "postCode": "SW1A 1AA", // Optional
        "latitude": "51.5074", // Optional
        "longitude": "-0.1278", // Optional
        "passengers": 2, // Optional, defaults to 0
        "arrivalDate": "2024-01-15T10:00:00", // Optional - ISO date in operator timezone
        "departureDate": "2024-01-15T09:00:00" // Optional - ISO date in operator timezone
      },
      "destination": {
        "name": "Heathrow Airport", // Required
        "firstLineAddress": "Terminal 5", // Optional
        "country": "UK", // Optional
        "passengers": 2 // Optional
      },
      "stops": [
        // Optional
        {
          "name": "Hotel Pickup",
          "firstLineAddress": "456 Hotel Street"
        }
      ]
    }
  ]
}
```

### Field Requirements

#### Address Fields

- **`name`**: Required - The name/description of the address
- **`firstLineAddress`**: Optional - First line of the address
- **`secondLineAddress`**: Optional - Second line of the address
- **`country`**: Optional - Country name
- **`county`**: Optional - County/state name
- **`postCode`**: Optional - Postal code
- **`latitude`**: Optional - Latitude coordinate
- **`longitude`**: Optional - Longitude coordinate
- **`passengers`**: Optional - Number of passengers (defaults to 0)
- **`arrivalDate`**: Optional - ISO date string in operator timezone (e.g., "2024-01-15T10:00:00")
- **`departureDate`**: Optional - ISO date string in operator timezone (e.g., "2024-01-15T09:00:00")

#### Job Fields

- **`vehicleClassId`**: Optional - ID of the vehicle class (get from `/api/public/vehicle-classes`)
- **`luggageTypeId`**: Optional - ID of the luggage type (get from `/api/public/luggage-types`)
- **`journeyTypeId`**: Optional - ID of the journey type (get from `/api/public/journey-types`)

### Auto-Creation Features

The API automatically creates missing entities:

- **Customers**: If customer doesn't exist (by email/phone), it will be created
- **Sources**: "Website" source will be created if it doesn't exist

### ID Validation

The API validates provided IDs:

- **Vehicle Class ID**: Must be a valid ID for the operator (if provided)
- **Luggage Type ID**: Must be a valid ID for the operator (if provided)
- **Journey Type ID**: Must be a valid ID for the operator (if provided)
- Invalid IDs will be ignored (set to null/empty)

### Auto-Derived Fields

- **`type`**: Always set to "Quote"
- **`jobDate`**: Set to current date in operator timezone
- **`quoteStatus`**: Always set to "New"
- **`bookingStatus`**: Always set to "New"
- **`isFlightEnabled`**: Set to `true` if `flightNumber` is provided, otherwise `false`
- **`totalPrice`**: Set to 0 (no movements supported in this API)

## Timezone Handling

- **Input dates**: Should be provided in the operator's timezone
- **Storage**: All dates are converted to UTC for database storage
- **Format**: Use ISO date format (YYYY-MM-DDTHH:mm:ss) without timezone suffix

## Response

### Success Response (201)

```json
{
  "success": true,
  "data": {
    "jobId": 123,
    "prefix": "Q123",
    "message": "Job created successfully"
  },
  "requestId": "uuid"
}
```

### Error Response (400/401/500)

```json
{
  "success": false,
  "error": "Error description",
  "message": "Detailed error message",
  "requestId": "uuid"
}
```

## Test Examples

### Basic Job Creation

```bash
curl -X POST https://your-domain.com/api/public/jobs \
  -H "Content-Type: application/json" \
  -H "x-operator-hash: a1b2c3d4e5f6g7h8" \
  -d '{
    "customerName": "John Doe",
    "customerEmail": "john.doe@example.com",
    "journeys": [
      {
        "collection": {
          "name": "Home",
          "firstLineAddress": "123 Main Street"
        },
        "destination": {
          "name": "Airport",
          "firstLineAddress": "Terminal 5"
        }
      }
    ]
  }'
```

### Complex Job with IDs

```bash
curl -X POST https://your-domain.com/api/public/jobs \
  -H "Content-Type: application/json" \
  -H "x-operator-hash: a1b2c3d4e5f6g7h8" \
  -d '{
    "customerName": "Jane Smith",
    "customerEmail": "jane.smith@example.com",
    "vehicleClassId": "uuid-luxury-class",
    "luggageTypeId": "uuid-large-luggage",
    "journeyTypeId": "uuid-airport-transfer",
    "journeys": [
      {
        "name": "Airport Transfer",
        "flightNumber": "BA123",
        "collection": {
          "name": "Hotel",
          "firstLineAddress": "456 Hotel Street",
          "arrivalDate": "2024-01-15T09:00:00",
          "departureDate": "2024-01-15T08:30:00"
        },
        "destination": {
          "name": "Heathrow Airport",
          "firstLineAddress": "Terminal 5"
        }
      }
    ]
  }'
```

## JavaScript Example

```javascript
// First, get available options
const getOptions = async (operatorHash) => {
  const [vehicleClasses, luggageTypes, journeyTypes] = await Promise.all([
    fetch("/api/public/vehicle-classes", {
      headers: { "x-operator-hash": operatorHash },
    }).then((r) => r.json()),
    fetch("/api/public/luggage-types", {
      headers: { "x-operator-hash": operatorHash },
    }).then((r) => r.json()),
    fetch("/api/public/journey-types", {
      headers: { "x-operator-hash": operatorHash },
    }).then((r) => r.json()),
  ]);

  return { vehicleClasses, luggageTypes, journeyTypes };
};

const createJob = async (operatorHash, jobData) => {
  const response = await fetch("/api/public/jobs", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-operator-hash": operatorHash,
    },
    body: JSON.stringify(jobData),
  });

  const result = await response.json();

  if (result.success) {
    console.log("Job created:", result.data);
  } else {
    console.error("Error:", result.error, result.message);
  }
};

// Usage
const operatorHash = "a1b2c3d4e5f6g7h8";

// Get available options first
getOptions(operatorHash).then((options) => {
  console.log("Available vehicle classes:", options.vehicleClasses.data);
  console.log("Available luggage types:", options.luggageTypes.data);
  console.log("Available journey types:", options.journeyTypes.data);

  // Create job with selected IDs
  createJob(operatorHash, {
    customerName: "John Doe",
    customerEmail: "john@example.com",
    vehicleClassId: options.vehicleClasses.data[0]?.id,
    journeys: [
      {
        collection: { name: "Home", firstLineAddress: "123 Main St" },
        destination: { name: "Airport", firstLineAddress: "Terminal 5" },
      },
    ],
  });
});
```

## PHP Example

```php
<?php
function createJob($operatorHash, $jobData) {
    $ch = curl_init();
    curl_setopt($ch, CURLOPT_URL, 'https://your-domain.com/api/public/jobs');
    curl_setopt($ch, CURLOPT_POST, true);
    curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($jobData));
    curl_setopt($ch, CURLOPT_HTTPHEADER, [
        'Content-Type: application/json',
        'x-operator-hash: ' . $operatorHash
    ]);
    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);

    $response = curl_exec($ch);
    curl_close($ch);

    return json_decode($response, true);
}

// Usage
$result = createJob('a1b2c3d4e5f6g7h8', [
    'customerName' => 'John Doe',
    'customerEmail' => 'john@example.com',
    'journeys' => [[
        'collection' => ['name' => 'Home', 'firstLineAddress' => '123 Main St'],
        'destination' => ['name' => 'Airport', 'firstLineAddress' => 'Terminal 5']
    ]]
]);

if ($result['success']) {
    echo "Job created: " . $result['data']['jobId'];
} else {
    echo "Error: " . $result['error'];
}
?>
```

## Troubleshooting

### Common Errors

1. **"Missing operator hash"**: Include the `x-operator-hash` header
2. **"Invalid operator hash"**: Generate a new hash using the operator-hash endpoint
3. **"Validation failed"**: Check that required fields are provided
4. **"Invalid vehicle class ID"**: Use a valid ID from `/api/public/vehicle-classes` endpoint
5. **"Invalid luggage type ID"**: Use a valid ID from `/api/public/luggage-types` endpoint
6. **"Invalid journey type ID"**: Use a valid ID from `/api/public/journey-types` endpoint

### Timezone Issues

- Ensure dates are provided in the operator's timezone
- Use ISO format without timezone suffix (e.g., "2024-01-15T10:00:00")
- The system automatically converts to UTC for storage

### Address Validation

- **`name`** is required for all addresses
- **`firstLineAddress`** and **`secondLineAddress`** are optional
- All other address fields are optional

### ID Validation Issues

- **Vehicle Class ID**: Must be obtained from the `/api/public/vehicle-classes` endpoint
- **Luggage Type ID**: Must be obtained from the `/api/public/luggage-types` endpoint
- **Journey Type ID**: Must be obtained from the `/api/public/journey-types` endpoint
- Invalid or missing IDs will be ignored (set to null/empty)
- Always fetch fresh IDs from the respective endpoints to ensure validity

## Complete Payload Examples

### Minimal Job Payload

The absolute minimum required fields to create a job:

```json
{
  "customerName": "John Doe",
  "customerEmail": "john.doe@example.com",
  "journeys": [
    {
      "collection": {
        "name": "Pickup Location"
      },
      "destination": {
        "name": "Drop-off Location"
      }
    }
  ]
}
```

### Full Featured Job Payload

Complete example with all optional fields:

```json
{
  "customerName": "Sarah Johnson",
  "customerEmail": "sarah.johnson@example.com",
  "customerPhone": "+44 20 7946 0958",
  "vehicleClassId": "uuid-executive-class",
  "luggageTypeId": "uuid-large-luggage",
  "journeyTypeId": "uuid-airport-transfer",
  "notes": "VIP customer - Please ensure vehicle is clean and driver is punctual. Customer has mobility assistance requirements.",
  "journeys": [
    {
      "name": "Airport Transfer Service",
      "flightNumber": "BA285",
      "return": true,
      "collection": {
        "name": "Savoy Hotel London",
        "firstLineAddress": "Strand",
        "secondLineAddress": "Covent Garden",
        "country": "United Kingdom",
        "county": "London",
        "postCode": "WC2R 0EU",
        "latitude": "51.5103",
        "longitude": "-0.1201",
        "passengers": 3,
        "arrivalDate": "2024-03-15T14:30:00",
        "departureDate": "2024-03-15T14:00:00"
      },
      "destination": {
        "name": "London Heathrow Airport",
        "firstLineAddress": "Terminal 5",
        "secondLineAddress": "Arrivals Hall",
        "country": "United Kingdom",
        "county": "London",
        "postCode": "TW6 2GA",
        "latitude": "51.4700",
        "longitude": "-0.4543",
        "passengers": 3,
        "arrivalDate": "2024-03-15T16:00:00",
        "departureDate": "2024-03-15T15:30:00"
      },
      "stops": [
        {
          "name": "Corporate Office",
          "firstLineAddress": "25 Canada Square",
          "secondLineAddress": "Canary Wharf",
          "country": "United Kingdom",
          "county": "London",
          "postCode": "E14 5LQ",
          "latitude": "51.5054",
          "longitude": "-0.0235",
          "passengers": 1,
          "arrivalDate": "2024-03-15T15:00:00",
          "departureDate": "2024-03-15T15:15:00"
        }
      ],
      "returnCollection": {
        "name": "London Heathrow Airport",
        "firstLineAddress": "Terminal 5",
        "secondLineAddress": "Departures Hall",
        "country": "United Kingdom",
        "county": "London",
        "postCode": "TW6 2GA",
        "latitude": "51.4700",
        "longitude": "-0.4543",
        "passengers": 3,
        "arrivalDate": "2024-03-20T18:00:00",
        "departureDate": "2024-03-20T17:30:00"
      },
      "returnDestination": {
        "name": "Savoy Hotel London",
        "firstLineAddress": "Strand",
        "secondLineAddress": "Covent Garden",
        "country": "United Kingdom",
        "county": "London",
        "postCode": "WC2R 0EU",
        "latitude": "51.5103",
        "longitude": "-0.1201",
        "passengers": 3,
        "arrivalDate": "2024-03-20T19:30:00",
        "departureDate": "2024-03-20T19:00:00"
      },
      "returnStops": [
        {
          "name": "Shopping Centre",
          "firstLineAddress": "Westfield London",
          "secondLineAddress": "Ariel Way",
          "country": "United Kingdom",
          "county": "London",
          "postCode": "W12 7GF",
          "latitude": "51.5077",
          "longitude": "-0.2208",
          "passengers": 3,
          "arrivalDate": "2024-03-20T19:00:00",
          "departureDate": "2024-03-20T19:15:00"
        }
      ]
    }
  ]
}
```

### Multiple Journeys Example

Example with multiple separate journeys for the same customer:

```json
{
  "customerName": "Michael Chen",
  "customerEmail": "m.chen@company.com",
  "customerPhone": "+44 207 123 4567",
  "vehicleClassId": "uuid-business-class",
  "journeyTypeId": "uuid-airport-transfer",
  "notes": "Corporate account - Invoice to company",
  "journeys": [
    {
      "name": "Morning Airport Transfer",
      "flightNumber": "LH924",
      "collection": {
        "name": "Conrad London St. James",
        "firstLineAddress": "22-28 Broadway",
        "postCode": "SW1H 0BH",
        "passengers": 2,
        "departureDate": "2024-03-18T06:00:00"
      },
      "destination": {
        "name": "London Gatwick Airport",
        "firstLineAddress": "South Terminal",
        "postCode": "RH6 0NP",
        "passengers": 2,
        "arrivalDate": "2024-03-18T07:30:00"
      }
    },
    {
      "name": "Evening City Transfer",
      "collection": {
        "name": "London Bridge Station",
        "firstLineAddress": "Railway Approach",
        "postCode": "SE1 9SP",
        "passengers": 1,
        "departureDate": "2024-03-18T18:45:00"
      },
      "destination": {
        "name": "Canary Wharf",
        "firstLineAddress": "1 Canada Square",
        "postCode": "E14 5AB",
        "passengers": 1,
        "arrivalDate": "2024-03-18T19:15:00"
      }
    }
  ]
}
```

## Implementation Guides

### JavaScript/Node.js Implementation

```javascript
class SavariJobAPI {
  constructor(baseUrl, operatorHash) {
    this.baseUrl = baseUrl;
    this.operatorHash = operatorHash;
  }

  async getVehicleClasses() {
    const response = await fetch(`${this.baseUrl}/api/public/vehicle-classes`, {
      headers: { "x-operator-hash": this.operatorHash },
    });
    return await response.json();
  }

  async getLuggageTypes() {
    const response = await fetch(`${this.baseUrl}/api/public/luggage-types`, {
      headers: { "x-operator-hash": this.operatorHash },
    });
    return await response.json();
  }

  async getJourneyTypes() {
    const response = await fetch(`${this.baseUrl}/api/public/journey-types`, {
      headers: { "x-operator-hash": this.operatorHash },
    });
    return await response.json();
  }

  async getOptions() {
    const [vehicleClasses, luggageTypes, journeyTypes] = await Promise.all([
      this.getVehicleClasses(),
      this.getLuggageTypes(),
      this.getJourneyTypes(),
    ]);
    return { vehicleClasses, luggageTypes, journeyTypes };
  }

  async createJob(jobData) {
    try {
      const response = await fetch(`${this.baseUrl}/api/public/jobs`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-operator-hash": this.operatorHash,
        },
        body: JSON.stringify(jobData),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(`API Error: ${result.error} - ${result.message}`);
      }

      return result;
    } catch (error) {
      console.error("Failed to create job:", error);
      throw error;
    }
  }

  // Helper method to create a simple job
  async createSimpleJob(customerName, customerEmail, fromAddress, toAddress) {
    const jobData = {
      customerName,
      customerEmail,
      journeys: [
        {
          collection: { name: fromAddress },
          destination: { name: toAddress },
        },
      ],
    };

    return await this.createJob(jobData);
  }

  // Helper method to create airport transfer
  async createAirportTransfer(
    customerData,
    flightDetails,
    addresses,
    options = {},
  ) {
    const jobData = {
      customerName: customerData.name,
      customerEmail: customerData.email,
      customerPhone: customerData.phone,
      vehicleClassId: options.vehicleClassId,
      luggageTypeId: options.luggageTypeId,
      journeyTypeId: options.journeyTypeId,
      journeys: [
        {
          name: "Airport Transfer",
          flightNumber: flightDetails.flightNumber,
          return: flightDetails.isReturn || false,
          collection: {
            name: addresses.pickup.name,
            firstLineAddress: addresses.pickup.address,
            departureDate: addresses.pickup.time,
          },
          destination: {
            name: addresses.dropoff.name,
            firstLineAddress: addresses.dropoff.address,
            arrivalDate: addresses.dropoff.time,
          },
        },
      ],
    };

    return await this.createJob(jobData);
  }
}

// Usage Examples
const api = new SavariJobAPI("https://your-domain.com", "your-operator-hash");

// Get available options first
api.getOptions().then((options) => {
  console.log("Available options:", options);

  const vehicleClassId = options.vehicleClasses.data[0]?.id;
  const luggageTypeId = options.luggageTypes.data[0]?.id;
  const journeyTypeId = options.journeyTypes.data[0]?.id;

  // Simple job
  api
    .createSimpleJob(
      "John Doe",
      "john@example.com",
      "Home Address",
      "Airport Terminal 5",
    )
    .then((result) => {
      console.log("Job created:", result.data.jobId);
    })
    .catch((error) => {
      console.error("Error:", error.message);
    });

  // Airport transfer with options
  api
    .createAirportTransfer(
      {
        name: "Jane Smith",
        email: "jane@example.com",
        phone: "+44 20 1234 5678",
      },
      {
        flightNumber: "BA123",
        isReturn: false,
      },
      {
        pickup: {
          name: "Hotel Pickup",
          address: "123 Hotel Street",
          time: "2024-03-15T08:00:00",
        },
        dropoff: {
          name: "Heathrow Terminal 5",
          address: "Terminal 5 Departures",
          time: "2024-03-15T10:00:00",
        },
      },
      {
        vehicleClassId,
        luggageTypeId,
        journeyTypeId,
      },
    )
    .then((result) => {
      console.log("Airport transfer created:", result.data);
    });
});
```

### PHP Implementation

```php
<?php
class SavariJobAPI {
    private $baseUrl;
    private $operatorHash;

    public function __construct($baseUrl, $operatorHash) {
        $this->baseUrl = $baseUrl;
        $this->operatorHash = $operatorHash;
    }

    public function getVehicleClasses() {
        return $this->makeRequest('/api/public/vehicle-classes');
    }

    public function getLuggageTypes() {
        return $this->makeRequest('/api/public/luggage-types');
    }

    public function getJourneyTypes() {
        return $this->makeRequest('/api/public/journey-types');
    }

    public function getOptions() {
        return [
            'vehicleClasses' => $this->getVehicleClasses(),
            'luggageTypes' => $this->getLuggageTypes(),
            'journeyTypes' => $this->getJourneyTypes()
        ];
    }

    private function makeRequest($endpoint, $data = null) {
        $ch = curl_init();

        $options = [
            CURLOPT_URL => $this->baseUrl . $endpoint,
            CURLOPT_HTTPHEADER => [
                'Content-Type: application/json',
                'x-operator-hash: ' . $this->operatorHash
            ],
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_SSL_VERIFYPEER => true,
            CURLOPT_TIMEOUT => 30
        ];

        if ($data !== null) {
            $options[CURLOPT_POST] = true;
            $options[CURLOPT_POSTFIELDS] = json_encode($data);
        }

        curl_setopt_array($ch, $options);

        $response = curl_exec($ch);
        $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $error = curl_error($ch);
        curl_close($ch);

        if ($error) {
            throw new Exception("cURL Error: " . $error);
        }

        $result = json_decode($response, true);

        if ($httpCode < 200 || $httpCode >= 300) {
            throw new Exception("API Error: " . $result['error'] . " - " . $result['message']);
        }

        return $result;
    }

    public function createJob($jobData) {
        return $this->makeRequest('/api/public/jobs', $jobData);
    }

    public function createSimpleJob($customerName, $customerEmail, $fromAddress, $toAddress) {
        $jobData = [
            'customerName' => $customerName,
            'customerEmail' => $customerEmail,
            'journeys' => [[
                'collection' => ['name' => $fromAddress],
                'destination' => ['name' => $toAddress]
            ]]
        ];

        return $this->createJob($jobData);
    }

    public function createDetailedJob($customerData, $journeyData) {
        $jobData = [
            'customerName' => $customerData['name'],
            'customerEmail' => $customerData['email'],
            'customerPhone' => $customerData['phone'] ?? null,
            'vehicleClassName' => $customerData['vehicleClass'] ?? null,
            'notes' => $customerData['notes'] ?? null,
            'journeys' => $journeyData
        ];

        return $this->createJob($jobData);
    }
}

// Usage Examples
try {
    $api = new SavariJobAPI('https://your-domain.com', 'your-operator-hash');

    // Get available options first
    $options = $api->getOptions();
    echo "Available vehicle classes: " . count($options['vehicleClasses']['data']) . "\n";
    echo "Available luggage types: " . count($options['luggageTypes']['data']) . "\n";
    echo "Available journey types: " . count($options['journeyTypes']['data']) . "\n";

    $vehicleClassId = $options['vehicleClasses']['data'][0]['id'] ?? null;
    $luggageTypeId = $options['luggageTypes']['data'][0]['id'] ?? null;
    $journeyTypeId = $options['journeyTypes']['data'][0]['id'] ?? null;

    // Simple job creation
    $result = $api->createSimpleJob(
        'John Doe',
        'john@example.com',
        'Home Address',
        'Heathrow Airport'
    );

    echo "Job created successfully! ID: " . $result['data']['jobId'] . "\n";

    // Detailed job creation with IDs
    $customerData = [
        'name' => 'Sarah Wilson',
        'email' => 'sarah@example.com',
        'phone' => '+44 20 1234 5678',
        'vehicleClassId' => $vehicleClassId,
        'luggageTypeId' => $luggageTypeId,
        'journeyTypeId' => $journeyTypeId,
        'notes' => 'VIP customer'
    ];

    $journeyData = [[
        'name' => 'Corporate Transfer',
        'collection' => [
            'name' => 'Office Building',
            'firstLineAddress' => '25 Bank Street',
            'postCode' => 'E14 5JP',
            'departureDate' => '2024-03-15T09:00:00'
        ],
        'destination' => [
            'name' => 'Client Office',
            'firstLineAddress' => '1 Poultry',
            'postCode' => 'EC2R 8EJ',
            'arrivalDate' => '2024-03-15T10:00:00'
        ]
    ]];

    $result = $api->createDetailedJob($customerData, $journeyData);
    echo "Detailed job created! Prefix: " . $result['data']['prefix'] . "\n";

} catch (Exception $e) {
    echo "Error: " . $e->getMessage() . "\n";
}
?>
```

### Python Implementation

```python
import requests
import json
from typing import Dict, List, Optional

class SavariJobAPI:
    def __init__(self, base_url: str, operator_hash: str):
        self.base_url = base_url
        self.operator_hash = operator_hash
        self.headers = {
            'Content-Type': 'application/json',
            'x-operator-hash': operator_hash
        }

    def create_job(self, job_data: Dict) -> Dict:
        """Create a job using the Savari API"""
        url = f"{self.base_url}/api/public/jobs"

        try:
            response = requests.post(
                url,
                headers=self.headers,
                json=job_data,
                timeout=30
            )

            result = response.json()

            if response.status_code != 201:
                raise Exception(f"API Error: {result.get('error')} - {result.get('message')}")

            return result

        except requests.exceptions.RequestException as e:
            raise Exception(f"Request failed: {str(e)}")

    def create_simple_job(self, customer_name: str, customer_email: str,
                         from_address: str, to_address: str) -> Dict:
        """Create a simple job with minimal required fields"""
        job_data = {
            "customerName": customer_name,
            "customerEmail": customer_email,
            "journeys": [{
                "collection": {"name": from_address},
                "destination": {"name": to_address}
            }]
        }

        return self.create_job(job_data)

    def create_airport_transfer(self, customer_data: Dict, flight_data: Dict,
                              addresses: Dict) -> Dict:
        """Create an airport transfer job"""
        journey = {
            "name": "Airport Transfer",
            "collection": {
                "name": addresses["pickup"]["name"],
                "firstLineAddress": addresses["pickup"].get("address", ""),
                "departureDate": addresses["pickup"].get("time")
            },
            "destination": {
                "name": addresses["dropoff"]["name"],
                "firstLineAddress": addresses["dropoff"].get("address", ""),
                "arrivalDate": addresses["dropoff"].get("time")
            }
        }

        if flight_data.get("flight_number"):
            journey["flightNumber"] = flight_data["flight_number"]

        if flight_data.get("is_return"):
            journey["return"] = True

        job_data = {
            "customerName": customer_data["name"],
            "customerEmail": customer_data["email"],
            "journeys": [journey]
        }

        if customer_data.get("phone"):
            job_data["customerPhone"] = customer_data["phone"]

        return self.create_job(job_data)

# Usage Examples
if __name__ == "__main__":
    api = SavariJobAPI('https://your-domain.com', 'your-operator-hash')

    try:
        # Simple job
        result = api.create_simple_job(
            "John Doe",
            "john@example.com",
            "Home Address",
            "London Heathrow Airport"
        )
        print(f"Job created: {result['data']['jobId']}")

        # Airport transfer
        customer = {
            "name": "Jane Smith",
            "email": "jane@example.com",
            "phone": "+44 20 1234 5678"
        }

        flight = {
            "flight_number": "BA285",
            "is_return": False
        }

        addresses = {
            "pickup": {
                "name": "Savoy Hotel",
                "address": "Strand, London",
                "time": "2024-03-15T08:00:00"
            },
            "dropoff": {
                "name": "Heathrow Terminal 5",
                "address": "Terminal 5 Departures",
                "time": "2024-03-15T10:30:00"
            }
        }

        result = api.create_airport_transfer(customer, flight, addresses)
        print(f"Airport transfer created: {result['data']['prefix']}")

    except Exception as e:
        print(f"Error: {e}")
```

## Best Practices

### Date and Time Handling

- Always provide dates in ISO format: `YYYY-MM-DDTHH:mm:ss`
- Use the operator's local timezone (do not include timezone offset)
- Ensure departure times are before arrival times
- Allow reasonable buffer time between stops

### Address Information

- Always provide the `name` field for addresses (required)
- Include `postCode` for better location accuracy
- Add `latitude` and `longitude` for precise positioning
- Use `firstLineAddress` for street addresses

### Error Handling

- Always check the `success` field in responses
- Log `requestId` for debugging failed requests
- Implement retry logic for network failures
- Validate required fields before sending requests

### Performance Tips

- Batch multiple journeys in a single request when possible
- Cache operator hashes (they don't change frequently)
- Use connection pooling for multiple requests
- Implement request timeouts (recommended: 30 seconds)

## Security Notes

- All requests are logged for security auditing
- Operator hashes are one-way and cannot be reversed
- Each operator has a unique hash that must be generated via the operator-hash endpoint
- Invalid hashes are rejected immediately
