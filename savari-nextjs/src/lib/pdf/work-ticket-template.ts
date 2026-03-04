import { DateTime } from "luxon";

export interface WorkTicketData {
    movement: {
        id: number;
        driver?: Array<{
            id: number;
            firstName: string;
            lastName: string;
            phoneNumber?: string;
        }>;
        vehicle?: Array<{
            id: number;
            registrationNumber: string;
            className?: string;
        }>;
    };
    job: {
        id: number;
        prefix?: string;
        customer?: {
            firstName?: string;
            lastName?: string;
            phoneNumber?: string;
            email?: string;
        };
        flightNumber?: string;
        isFlightEnabled?: boolean;
        luggageTypes?: Array<{ name: string }>;
    };
    journey: {
        collection?: {
            name?: string;
            firstLineAddress?: string;
            arrivalDate?: Date | string;
            departureDate?: Date | string;
            passengers?: number;
        };
        destination?: {
            name?: string;
            firstLineAddress?: string;
            arrivalDate?: Date | string;
            departureDate?: Date | string;
            passengers?: number;
        };
        stops?: Array<{
            name?: string;
            firstLineAddress?: string;
            arrivalDate?: Date | string;
            departureDate?: Date | string;
            passengers?: number;
        }>;
        returnPickup?: {
            name?: string;
            firstLineAddress?: string;
            arrivalDate?: Date | string;
            departureDate?: Date | string;
            passengers?: number;
        };
        returnDestination?: {
            name?: string;
            firstLineAddress?: string;
            arrivalDate?: Date | string;
            departureDate?: Date | string;
            passengers?: number;
        };
        returnStops?: Array<{
            name?: string;
            firstLineAddress?: string;
            arrivalDate?: Date | string;
            departureDate?: Date | string;
            passengers?: number;
        }>;
        flightNumber?: string;
        isFlightEnabled?: boolean;
    };
    operatorData: {
        name?: string;
        logoUrl?: string;
        timeZone?: string;
        phoneNumber?: string;
        email?: string;
        addressLine1?: string;
        addressLine2?: string;
        city?: string;
        postcode?: string;
    };
}

export function generateWorkTicketHTML(data: WorkTicketData): string {
    const { movement, job, journey, operatorData } = data;

    // Get operator timezone, fallback to UTC if not available
    const operatorTimezone = operatorData?.timeZone || 'UTC';

    // Simple date formatter - converts UTC to operator timezone
    const formatDateTime = (dateValue: any) => {
        try {
            if (!dateValue) return '';

            let dt: DateTime;

            // Handle Date objects (from database)
            if (dateValue instanceof Date) {
                // Treat as UTC (same as UI components do)
                dt = DateTime.fromJSDate(dateValue, { zone: 'utc' });
            }
            // Handle ISO strings
            else if (typeof dateValue === 'string') {
                dt = DateTime.fromISO(dateValue, { zone: 'utc' });
            } else {
                return '';
            }

            if (!dt.isValid) return '';

            // Convert to operator timezone and format
            const local = dt.setZone(operatorTimezone);
            return `${local.toFormat('HH:mm')} ${local.toFormat('cccc')} ${local.day}${getOrdinalSuffix(local.day)} ${local.toFormat('MMMM yyyy')}`;

        } catch (error) {
            // Silently handle date formatting errors in production
            return '';
        }
    };

    // Helper for ordinal suffix
    const getOrdinalSuffix = (day: number) => {
        if (day >= 11 && day <= 13) return 'th';
        switch (day % 10) {
            case 1: return 'st';
            case 2: return 'nd';
            case 3: return 'rd';
            default: return 'th';
        }
    };

    // Helper function to format current date as "Monday 4th June 2025"
    const formatCurrentDate = () => {
        const now = DateTime.now().setZone(operatorTimezone);
        const dayName = now.toFormat('cccc'); // Monday
        const day = now.day;
        const suffix = ['th', 'st', 'nd', 'rd'][day % 10 > 3 || (day >= 11 && day <= 13) ? 0 : day % 10];
        const monthYear = now.toFormat('MMMM yyyy'); // June 2025
        return `${dayName} ${day}${suffix} ${monthYear}`;
    };

        // Format addresses - using the correct journey data structure
    const formatAddress = (location: any) => {
        if (!location) return 'Address not specified';
        
        const parts = [];
        if (location.name) parts.push(location.name);
        if (location.firstLineAddress) parts.push(location.firstLineAddress);
        if (location.secondLineAddress) parts.push(location.secondLineAddress);
        if (location.postCode) parts.push(location.postCode);
        if (location.country) parts.push(location.country);
        
        return parts.length > 0 ? parts.join(', ') : 'Address not specified';
    };

    return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Work Ticket - ${job?.prefix || movement?.id || 'N/A'}</title>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }
        
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Arial', sans-serif;
            font-size: 13px;
            line-height: 1.3;
            color: #374151;
            background: white;
            padding: 4px;
            margin: 0;
            /* Professional page break controls */
            orphans: 3;
            widows: 3;
        }

        /* Professional page break controls */
        .page-break-before {
            page-break-before: always;
        }
        
        .page-break-after {
            page-break-after: always;
        }
        
        .keep-together {
            page-break-inside: avoid;
        }
        
        .avoid-break-before {
            page-break-before: avoid;
        }
        
        .avoid-break-after {
            page-break-after: avoid;
        }

        @media print {
            body {
                margin: 0;
                padding: 0;
            }
        }

        .container {
            max-width: 800px;
            margin: 0 auto;
            background: white;
        }

        /* Header styles - Professional Work Ticket Design */
        .header {
            margin-bottom: 10px;
            padding-bottom: 8px;
            border-bottom: 2px solid #000000;
        }

        .logo-section {
            text-align: center;
            margin-bottom: 15px;
            display: flex;
            justify-content: center;
            align-items: center;
            width: 100%;
        }

        .company-logo-large {
            max-width: 200px;
            max-height: 100px;
            margin: 0 auto;
            display: block;
        }

        .company-name-large {
            font-size: 16px;
            font-weight: bold;
            color: #000000;
            margin-bottom: 6px;
            text-align: left;
        }

        .header-content {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            gap: 20px;
        }

        .company-details {
            text-align: left;
            font-size: 10px;
            line-height: 1.4;
            flex: 1;
            min-width: 0;
        }

        .company-address, .company-contact, .company-registration {
            color: #333333;
            margin-bottom: 2px;
        }

        .work-ticket-info {
            text-align: right;
            flex: 1;
            min-width: 0;
            max-width: 350px;
        }

        .work-ticket-info h1 {
            font-size: 18px;
            font-weight: bold;
            color: #000000;
            margin: 0 0 5px 0;
            word-wrap: break-word;
            overflow-wrap: break-word;
        }

        .work-ticket-date {
            font-size: 10px;
            color: #666666;
            word-wrap: break-word;
        }

        /* Main info grid - 3 columns with enhanced design */
        .main-info-grid {
            display: grid;
            grid-template-columns: 1fr 1fr 1fr;
            gap: 12px;
            margin-bottom: 15px;
        }

        .info-section {
            background: #ffffff;
            border: 2px solid #e5e7eb;
            border-radius: 8px;
            padding: 12px;
            box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
            position: relative;
        }

        .info-section::before {
            content: '';
            position: absolute;
            top: 0;
            left: 0;
            right: 0;
            height: 3px;
            background: linear-gradient(90deg, #3b82f6, #1d4ed8);
            border-radius: 6px 6px 0 0;
        }

        .info-section h3 {
            font-size: 13px;
            font-weight: bold;
            color: #1f2937;
            margin-bottom: 10px;
            padding-bottom: 6px;
            border-bottom: 2px solid #f3f4f6;
            text-transform: uppercase;
            letter-spacing: 0.5px;
        }

        .info-section .info-row {
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding: 6px 8px;
            margin-bottom: 2px;
            border-radius: 4px;
            background: #ffffff;
            border-left: 3px solid transparent;
            transition: all 0.2s ease;
        }

        .info-section .info-row:nth-child(even) {
            background: #f8fafc;
        }

        .info-section .info-row:hover {
            background: #f1f5f9;
            border-left-color: #3b82f6;
        }

        .info-section .label {
            color: #374151;
            font-weight: 600;
            font-size: 10px;
            text-transform: uppercase;
            letter-spacing: 0.3px;
            flex-shrink: 0;
            min-width: 85px;
        }

        .info-section .value {
            color: #1f2937;
            font-weight: 500;
            font-size: 11px;
            text-align: right;
            flex-grow: 1;
        }

        .info-section .value.important {
            color: #059669;
            font-weight: 600;
        }

        .info-section .value.warning {
            color: #dc2626;
            font-weight: 600;
        }

        /* Journey section styles */
        .journey-section {
            margin-bottom: 20px;
            border: 1px solid #000000;
            padding: 15px;
            background: #ffffff;
            position: relative;
        }

        .journey-title {
            font-size: 16px;
            font-weight: bold;
            color: #000000;
            margin-bottom: 10px;
            padding-bottom: 5px;
            border-bottom: 1px solid #000000;
            text-transform: uppercase;
        }

        /* Timeline styles */
        .timeline {
            margin-bottom: 15px;
            page-break-inside: avoid;
        }

        .timeline-item {
            margin-bottom: 15px;
            border: 1px solid #cccccc;
            padding: 10px;
            background: #ffffff;
            position: relative;
            display: flex;
            align-items: center;
            page-break-inside: avoid;
        }

        .timeline-number {
            width: 20px;
            height: 20px;
            border: 1px solid #000000;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 10px;
            font-weight: bold;
            color: #000000;
            background: #ffffff;
            flex-shrink: 0;
        }

        .timeline-content {
            flex: 1;
            margin-left: 10px;
        }

        .timeline-location {
            font-weight: bold;
            font-size: 14px;
            color: #000000;
            margin-bottom: 5px;
            text-transform: uppercase;
        }

        .timeline-address {
            font-size: 12px;
            color: #333333;
            margin-bottom: 8px;
            line-height: 1.4;
        }

        .timeline-times {
            background: #f5f5f5;
            border: 1px solid #cccccc;
            padding: 8px;
            margin-top: 5px;
            position: relative;
        }

        .timeline-times div {
            font-size: 11px;
            font-weight: normal;
            color: #000000;
            margin-bottom: 3px;
        }

        .timeline-times div:last-child {
            margin-bottom: 0;
        }

        .times-pax {
            display: flex;
            align-items: center;
            gap: 8px;
            margin-top: 5px;
        }

        .pax-badge {
            background: #16a34a;
            color: #ffffff;
            padding: 4px 8px;
            font-size: 10px;
            font-weight: bold;
            text-transform: uppercase;
            border: 1px solid #16a34a;
            border-radius: 3px;
            display: inline-block;
            text-align: center;
        }

        /* Return journey styles */
        .return-journey {
            page-break-inside: avoid;
            margin-top: 20px;
        }

        .return-section-title {
            background: #000000;
            color: #ffffff;
            padding: 8px 15px;
            font-size: 12px;
            font-weight: bold;
            text-transform: uppercase;
            text-align: center;
            margin-bottom: 15px;
            page-break-after: avoid;
        }

        .flight-badge {
            background: #2196f3;
            color: #ffffff;
            padding: 4px 8px;
            font-size: 10px;
            font-weight: bold;
            text-transform: uppercase;
            border: 1px solid #2196f3;
            border-radius: 3px;
            display: inline-block;
            margin-left: 8px;
            text-align: center;
        }

        /* Page break controls */
        .main-info-grid {
            page-break-inside: avoid;
        }

        .journey-section {
            page-break-inside: avoid;
        }

        /* Prevent orphaned headers */
        h1, h2, h3, .journey-title, .return-section-title {
            page-break-after: avoid;
        }

        /* Keep related content together */
        .info-section {
            page-break-inside: avoid;
        }

        /* Driver notes section */
        .notes-section {
            margin: 20px 0;
            background: #e3f2fd;
            border: 2px solid #2196f3;
            padding: 15px;
            border-radius: 8px;
            page-break-inside: avoid;
        }

        .notes-section h3 {
            font-size: 14px;
            font-weight: bold;
            color: #1565c0;
            margin-bottom: 10px;
            padding-bottom: 5px;
            border-bottom: 1px solid #2196f3;
            text-transform: uppercase;
        }

        .notes-content {
            font-size: 11px;
            line-height: 1.4;
            color: #1976d2;
            white-space: pre-wrap;
            word-wrap: break-word;
            overflow-wrap: break-word;
            min-height: 60px;
            background: #ffffff;
            border: 1px solid #2196f3;
            padding: 10px;
            border-radius: 4px;
        }

        /* Assignment alert styles */
        .assignment-alert {
            margin: 15px 0;
            padding: 15px;
            border-radius: 8px;
            border: 2px solid;
            background: #ffffff;
            page-break-inside: avoid;
        }

        .assignment-alert.warning {
            border-color: #dc2626;
            background: #fef2f2;
        }

        .assignment-alert.success {
            border-color: #059669;
            background: #ecfdf5;
        }

        .alert-header {
            display: flex;
            align-items: center;
            margin-bottom: 10px;
        }

        .alert-icon {
            font-size: 20px;
            margin-right: 10px;
            width: 30px;
            height: 30px;
            display: flex;
            align-items: center;
            justify-content: center;
            border-radius: 50%;
            background: rgba(0, 0, 0, 0.1);
        }

        .alert-title {
            font-size: 14px;
            font-weight: bold;
            color: #000000;
            text-transform: uppercase;
        }

        .alert-message {
            font-size: 12px;
            line-height: 1.5;
            color: #333333;
            margin-left: 40px;
        }

        /* Footer */
        .footer {
            margin-top: 30px;
            padding-top: 15px;
            border-top: 1px solid #e5e7eb;
            text-align: center;
            font-size: 10px;
            color: #6b7280;
        }

        .footer p {
            margin-bottom: 3px;
        }

        .footer .small {
            font-size: 9px;
            color: #9ca3af;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <!-- Top section: Centered logo only -->
            <div class="logo-section">
                <div style="width: 100%; display: flex; justify-content: center;">
                    ${operatorData?.logoUrl ?
            `<img src="${operatorData.logoUrl}" alt="Company Logo" class="company-logo-large" />` :
            `<div class="company-name-large">${operatorData?.companyName || 'Transportation Company'}</div>`
        }
                </div>
            </div>

            <!-- Bottom section: Company details and work ticket info -->
            <div class="header-content">
                <!-- Left: Company contact details -->
                <div class="company-details">
                    <div class="company-name-large">${operatorData?.companyName || 'Transportation Company'}</div>
                    ${operatorData?.address ? `<div class="company-address">${operatorData.address}</div>` : ''}
                    ${operatorData?.phoneNumber ? `<div class="company-contact">Tel: ${operatorData.phoneNumber}</div>` : ''}
                    ${operatorData?.email ? `<div class="company-contact">Email: ${operatorData.email}</div>` : ''}
                    ${operatorData?.website ? `<div class="company-contact">Web: ${operatorData.website}</div>` : ''}
                </div>

                <!-- Right: Work ticket information -->
                <div class="work-ticket-info">
                    <h1>WORK TICKET${(() => {
                        const collectionDate = journey?.collection?.arrivalDate || journey?.collection?.departureDate;
                        if (!collectionDate) return '';
                        
                        try {
                            let dt;
                            if (collectionDate instanceof Date) {
                                dt = DateTime.fromJSDate(collectionDate, { zone: 'utc' });
                            } else if (typeof collectionDate === 'string') {
                                dt = DateTime.fromISO(collectionDate, { zone: 'utc' });
                            } else {
                                return '';
                            }
                            
                            if (!dt.isValid) return '';
                            
                            const local = dt.setZone(operatorTimezone);
                            return ` - ${local.day}${getOrdinalSuffix(local.day)} ${local.toFormat('MMMM yyyy')}`;
                        } catch (error) {
                            return '';
                        }
                    })()}</h1>
                    <div class="work-ticket-date">Generated: ${formatCurrentDate()}</div>
                    <div class="work-ticket-date">Job: ${job?.prefix || job?.id || 'N/A'}</div>
                    <div class="work-ticket-date">Movement: ${movement?.id || 'N/A'}</div>
                </div>
            </div>
        </div>

        <!-- Main information grid -->
        <div class="main-info-grid">
            <!-- Customer Information -->
            <div class="info-section">
                <h3>Customer Details</h3>
                <div class="info-row">
                    <span class="label">Name</span>
                    <span class="value">${job?.customer ? `${job.customer.firstName || ''} ${job.customer.lastName || ''}`.trim() : 'Not specified'}</span>
                </div>
                ${job?.customer?.phone ? `
                <div class="info-row">
                    <span class="label">Phone</span>
                    <span class="value">${job.customer.phone}</span>
                </div>
                ` : ''}
                ${job?.customerReference ? `
                <div class="info-row">
                    <span class="label">Reference</span>
                    <span class="value">${job.customerReference}</span>
                </div>
                ` : ''}

                ${journey?.flightNumber && journey?.isFlightEnabled ? `
                <div class="info-row">
                    <span class="label">Flight Number</span>
                    <span class="value important">${journey.flightNumber}</span>
                </div>
                ` : ''}
            </div>

            <!-- Driver Assignment -->
            <div class="info-section">
                <h3>Driver Assignment</h3>
                ${movement?.driver && movement.driver.length > 0 ? (() => {
                    const assignedDriver = movement.driver[0]; // Get the primary/assigned driver only
                    return `
                        <div class="info-row">
                            <span class="label">Driver</span>
                            <span class="value important">${assignedDriver.firstName || ''} ${assignedDriver.lastName || ''}</span>
                        </div>
                        ${assignedDriver.phoneNumber ? `
                        <div class="info-row">
                            <span class="label">Phone</span>
                            <span class="value">${assignedDriver.phoneNumber}</span>
                        </div>
                        ` : ''}
                    `;
                })() :
            `<div class="info-row">
                        <span class="label">Status</span>
                        <span class="value warning">NO DRIVER ASSIGNED</span>
                    </div>`
        }
            </div>

            <!-- Vehicle Assignment -->
            <div class="info-section">
                <h3>Vehicle Assignment</h3>
                ${movement?.vehicle && movement.vehicle.length > 0 ?
            movement.vehicle.map((vehicle: any) => `
                        <div class="info-row">
                            <span class="label">Vehicle</span>
                            <span class="value important">${vehicle.nickname || vehicle.registrationNumber || 'Unknown'}</span>
                        </div>
                        ${vehicle.registrationNumber && vehicle.nickname ? `
                        <div class="info-row">
                            <span class="label">Reg</span>
                            <span class="value">${vehicle.registrationNumber}</span>
                        </div>
                        ` : ''}
                        ${vehicle.className ? `
                        <div class="info-row">
                            <span class="label">Class</span>
                            <span class="value">${vehicle.className}</span>
                        </div>
                        ` : ''}
                        ${job?.luggageTypeName ? `
                        <div class="info-row">
                            <span class="label">Luggage</span>
                            <span class="value">${job.luggageTypeName}</span>
                        </div>
                        ` : ''}
                    `).join('') :
            `<div class="info-row">
                        <span class="label">Status</span>
                        <span class="value warning">NO VEHICLE ASSIGNED</span>
                    </div>`
        }
            </div>
        </div>

        <!-- Assignment Alerts -->
        ${(!movement?.driver || movement.driver.length === 0) || (!movement?.vehicle || movement.vehicle.length === 0) ? `
        <div class="assignment-alert warning">
            <div class="alert-header">
                <div class="alert-icon">⚠</div>
                <div class="alert-title">Assignment Required</div>
            </div>
            <div class="alert-message">
                ${!movement?.driver || movement.driver.length === 0 ? 'No driver assigned to this movement. ' : ''}
                ${!movement?.vehicle || movement.vehicle.length === 0 ? 'No vehicle assigned to this movement. ' : ''}
                Please ensure all assignments are completed before dispatch.
            </div>
        </div>
        ` : `
        <div class="assignment-alert success">
            <div class="alert-header">
                <div class="alert-icon">✓</div>
                <div class="alert-title">Ready for Dispatch</div>
            </div>
            <div class="alert-message">
                Driver and vehicle have been assigned to this movement.
            </div>
        </div>
        `}

        <!-- Journey Details -->
        <div class="journey-section">
            <div class="journey-title">Movement Details</div>
            
            <div class="timeline">
                <!-- Collection Point -->
                <div class="timeline-item">
                    <div class="timeline-number">1</div>
                    <div class="timeline-content">
                        <div class="timeline-location">Collection</div>
                        <div class="timeline-address">${formatAddress(journey?.collection)}</div>
                        <div class="timeline-times">
                            ${journey?.collection?.arrivalDate ? `<div><strong>Arrive:</strong> ${formatDateTime(journey.collection.arrivalDate)}</div>` : ''}
                            ${journey?.collection?.departureDate ? `<div><strong>Depart:</strong> ${formatDateTime(journey.collection.departureDate)}</div>` : ''}
                            ${!journey?.collection?.arrivalDate && !journey?.collection?.departureDate ? '<div><strong>Time:</strong> Not specified</div>' : ''}
                            ${journey?.collection?.notes ? `<div><strong>Notes:</strong> ${journey.collection.notes}</div>` : ''}
                            <div class="times-pax">
                                <span class="pax-badge">${Math.max(0, journey?.collection?.passengers || 0)} PAX</span>
                                ${journey?.flightNumber && journey?.isFlightEnabled ? `<span class="flight-badge">✈ ${journey.flightNumber}</span>` : ''}
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Stops (if any) -->
                ${journey?.stops && journey.stops.length > 0 ?
            journey.stops.map((stop: any, index: number) => `
                        <div class="timeline-item">
                            <div class="timeline-number">${index + 2}</div>
                            <div class="timeline-content">
                                <div class="timeline-location">Stop ${index + 1}</div>
                                <div class="timeline-address">${formatAddress(stop)}</div>
                                <div class="timeline-times">
                                    ${stop.arrivalDate ? `<div><strong>Arrive:</strong> ${formatDateTime(stop.arrivalDate)}</div>` : ''}
                                    ${stop.departureDate ? `<div><strong>Depart:</strong> ${formatDateTime(stop.departureDate)}</div>` : ''}
                                    ${!stop.arrivalDate && !stop.departureDate ? '<div><strong>Time:</strong> Not specified</div>' : ''}
                                    ${stop.notes ? `<div><strong>Notes:</strong> ${stop.notes}</div>` : ''}
                                    <div class="times-pax">
                                        <span class="pax-badge">${Math.max(0, stop.passengers || 0)} PAX</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    `).join('') : ''
        }

                <!-- Destination -->
                <div class="timeline-item">
                    <div class="timeline-number">${(journey?.stops?.length || 0) + 2}</div>
                    <div class="timeline-content">
                        <div class="timeline-location">Destination</div>
                        <div class="timeline-address">${formatAddress(journey?.destination)}</div>
                        <div class="timeline-times">
                            ${journey?.destination?.arrivalDate ? `<div><strong>Arrive:</strong> ${formatDateTime(journey.destination.arrivalDate)}</div>` : ''}
                            ${journey?.destination?.departureDate ? `<div><strong>Depart:</strong> ${formatDateTime(journey.destination.departureDate)}</div>` : ''}
                            ${!journey?.destination?.arrivalDate && !journey?.destination?.departureDate ? '<div><strong>Time:</strong> Not specified</div>' : ''}
                            ${journey?.destination?.notes ? `<div><strong>Notes:</strong> ${journey.destination.notes}</div>` : ''}
                            ${journey?.flightNumber && journey?.isFlightEnabled ? `
                            <div class="times-pax">
                                <span class="flight-badge">✈ ${journey.flightNumber}</span>
                            </div>
                            ` : ''}
                        </div>
                    </div>
                </div>

                <!-- Return Journey (if applicable) -->
                ${journey?.return && journey?.returnCollection ? `
                <div class="return-journey">
                    <div class="return-section-title">
                        Return Journey
                    </div>

                <div class="timeline-item">
                    <div class="timeline-number">R1</div>
                    <div class="timeline-content">
                        <div class="timeline-location">Return Collection</div>
                        <div class="timeline-address">${formatAddress(journey.returnCollection)}</div>
                        <div class="timeline-times">
                            ${journey.returnCollection.arrivalDate ? `<div><strong>Arrive:</strong> ${formatDateTime(journey.returnCollection.arrivalDate)}</div>` : ''}
                            ${journey.returnCollection.departureDate ? `<div><strong>Depart:</strong> ${formatDateTime(journey.returnCollection.departureDate)}</div>` : ''}
                            ${!journey.returnCollection.arrivalDate && !journey.returnCollection.departureDate ? '<div><strong>Time:</strong> Not specified</div>' : ''}
                            ${journey.returnCollection.notes ? `<div><strong>Notes:</strong> ${journey.returnCollection.notes}</div>` : ''}
                            <div class="times-pax">
                                <span class="pax-badge">${Math.max(0, journey.returnCollection?.passengers || 0)} PAX</span>
                            </div>
                        </div>
                    </div>
                </div>

                ${journey.returnStops && journey.returnStops.length > 0 ?
                journey.returnStops.map((stop: any, index: number) => `
                        <div class="timeline-item">
                            <div class="timeline-number">R${index + 2}</div>
                            <div class="timeline-content">
                                <div class="timeline-location">Return Stop ${index + 1}</div>
                                <div class="timeline-address">${formatAddress(stop)}</div>
                                <div class="timeline-times">
                                    ${stop.arrivalDate ? `<div><strong>Arrive:</strong> ${formatDateTime(stop.arrivalDate)}</div>` : ''}
                                    ${stop.departureDate ? `<div><strong>Depart:</strong> ${formatDateTime(stop.departureDate)}</div>` : ''}
                                    ${!stop.arrivalDate && !stop.departureDate ? '<div><strong>Time:</strong> Not specified</div>' : ''}
                                    ${stop.notes ? `<div><strong>Notes:</strong> ${stop.notes}</div>` : ''}
                                    <div class="times-pax">
                                        <span class="pax-badge">${Math.max(0, stop.passengers || 0)} PAX</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    `).join('') : ''
            }

                <div class="timeline-item">
                    <div class="timeline-number">R${(journey.returnStops?.length || 0) + 2}</div>
                    <div class="timeline-content">
                        <div class="timeline-location">Return Destination</div>
                        <div class="timeline-address">${formatAddress(journey.returnDestination)}</div>
                        <div class="timeline-times">
                            ${journey.returnDestination?.arrivalDate ? `<div><strong>Arrive:</strong> ${formatDateTime(journey.returnDestination.arrivalDate)}</div>` : ''}
                            ${journey.returnDestination?.departureDate ? `<div><strong>Depart:</strong> ${formatDateTime(journey.returnDestination.departureDate)}</div>` : ''}
                            ${!journey.returnDestination?.arrivalDate && !journey.returnDestination?.departureDate ? '<div><strong>Time:</strong> Not specified</div>' : ''}
                            ${journey.returnDestination?.notes ? `<div><strong>Notes:</strong> ${journey.returnDestination.notes}</div>` : ''}
                            <div class="times-pax">
                                <span class="pax-badge">${Math.max(0, journey.returnDestination?.passengers || 0)} PAX</span>
                            </div>
                        </div>
                    </div>
                </div>
                </div>
                ` : ''}
            </div>
        </div>

        <!-- Driver Notes Section -->
        <div class="notes-section">
            <h3>Driver Notes & Instructions</h3>
            ${job?.notes ? `
            <div style="margin-bottom: 15px;">
                <strong>Job Notes:</strong><br/>
                <div style="background: #ffffff; border: 1px solid #2196f3; padding: 8px; border-radius: 4px; margin-top: 5px;">
                    ${job.notes}
                </div>
            </div>
            ` : ''}
            <div>
                <strong>Additional Notes:</strong><br/>
                <div class="notes-content">
                    <!-- Space for handwritten notes -->
                </div>
            </div>
        </div>

        <!-- Footer -->
        <div class="footer">
            <p><strong>${operatorData?.companyName || 'Transportation Company'}</strong></p>
            <p class="small">This work ticket was generated on ${formatCurrentDate()}</p>
            <p class="small">Please ensure all safety protocols are followed</p>
        </div>
    </div>
</body>
</html>
    `;
} 