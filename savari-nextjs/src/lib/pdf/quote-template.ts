import { DateTime } from "luxon";

export function generateQuoteHTML(data: {
    job: any;
    operatorData: any;
    type: 'quote' | 'booking';
}): string {
    const { job, operatorData, type } = data;

    // Get operator timezone, fallback to UTC if not available
    const operatorTimezone = operatorData?.timeZone || 'UTC';

    // Helper function to format currency
    const formatCurrency = (amount: number) => {
        const currencySymbol = operatorData?.currency
            ? new Intl.NumberFormat('en', {
                style: 'currency',
                currency: operatorData.currency,
                minimumFractionDigits: 0,
                maximumFractionDigits: 0
            }).format(0).replace(/\d/g, '').trim()
            : '£';
        return `${currencySymbol}${(amount || 0).toFixed(2)}`;
    };

    // Helper function to format date as "Monday 4th June 2025" in operator timezone
    const formatQuoteDate = () => {
        const now = DateTime.now().setZone(operatorTimezone);
        const dayName = now.toFormat('cccc'); // Monday
        const day = now.day;
        const suffix = ['th', 'st', 'nd', 'rd'][day % 10 > 3 || (day >= 11 && day <= 13) ? 0 : day % 10];
        const monthYear = now.toFormat('MMMM yyyy'); // June 2025
        return `${dayName} ${day}${suffix} ${monthYear}`;
    };

    // Helper function to calculate deposit amount
    const calculateDepositAmount = () => {
        if (!operatorData?.depositRequired || type !== 'booking' || job?.bookingStatus !== 'Provisional') {
            return null;
        }

        const totalPrice = job?.journeys?.reduce((total: number, journey: any) => {
            const journeyTotal = journey.movements?.reduce((movTotal: number, movement: any) => {
                return movTotal + (movement.totalPrice || 0);
            }, 0) || 0;
            return total + journeyTotal;
        }, 0) || 0;

        let depositAmount = 0;
        if (operatorData.depositType === 'Fixed' && operatorData.depositFixedAmount) {
            depositAmount = parseFloat(operatorData.depositFixedAmount.toString());
        } else if (operatorData.depositType === 'Percentage' && operatorData.depositPercentage) {
            depositAmount = (totalPrice * parseFloat(operatorData.depositPercentage.toString())) / 100;
        }

        return depositAmount;
    };

    // Helper function to get booking status message
    const getBookingStatusMessage = () => {
        if (type !== 'booking') return null;

        switch (job?.bookingStatus) {
            case 'New':
                return {
                    type: 'warning',
                    title: 'Awaiting Confirmation',
                    message: `This booking is awaiting confirmation from ${operatorData?.companyName || 'the operator'}. You will receive a notification once your booking has been confirmed.`,
                    icon: '⌛'
                };
            case 'Provisional':
                const depositAmount = calculateDepositAmount();
                if (operatorData?.depositRequired && depositAmount && depositAmount > 0) {
                    return {
                        type: 'urgent',
                        title: 'Deposit Required',
                        message: `Provisional booking. Please pay the deposit of ${formatCurrency(depositAmount)} to confirm your booking.`,
                        icon: '$',
                        depositAmount: formatCurrency(depositAmount)
                    };
                } else {
                    return {
                        type: 'info',
                        title: 'Provisional Booking',
                        message: 'Provisional booking awaiting final confirmation.',
                        icon: '⚐'
                    };
                }
            case 'Confirmed':
                return {
                    type: 'success',
                    title: 'Booking Confirmed',
                    message: `Your booking has been confirmed by ${operatorData?.companyName || 'the operator'}. You will receive further details closer to your journey date.`,
                    icon: '✓'
                };
            default:
                return null;
        }
    };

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
            console.error('PDF date error:', error);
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

    return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${type === 'quote' ? 'Transportation Quote' : 'Booking Confirmation'}</title>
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

        /* Header styles - Centered Logo Design */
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

        .quote-info {
            text-align: right;
            flex: 1;
            min-width: 0;
            max-width: 350px;
        }

        .quote-info h1 {
            font-size: 16px;
            font-weight: bold;
            color: #000000;
            margin: 0 0 5px 0;
            word-wrap: break-word;
            overflow-wrap: break-word;
        }

        .quote-date {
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

        /* Total section styles */
        .total-section {
            text-align: center;
            background: linear-gradient(135deg, #f8fafc, #e2e8f0) !important;
            border: 2px solid #059669 !important;
        }

        .total-section::before {
            background: linear-gradient(90deg, #059669, #047857) !important;
        }

        .total-display {
            margin-top: 8px;
            padding: 8px;
            background: rgba(255, 255, 255, 0.8);
            border-radius: 6px;
            border: 1px solid #d1fae5;
        }

        .total-amount {
            font-size: 22px;
            font-weight: bold;
            color: #000000;
            margin-bottom: 5px;
            border: 2px solid #000000 !important;
            border-top: 2px solid #000000 !important;
            border-right: 2px solid #000000 !important;
            border-bottom: 2px solid #000000 !important;
            border-left: 2px solid #000000 !important;
            padding: 8px;
            background: #ffffff;
            box-sizing: border-box;
        }

        .total-details {
            font-size: 9px;
            color: #333333;
            margin-bottom: 2px;
        }

        /* Notes section styles */
        .notes-section {
            margin: 10px 0;
            background: #ffffff;
            border: 1px solid #000000;
            padding: 8px;
            page-break-inside: avoid;
        }

        .notes-section h3 {
            font-size: 11px;
            font-weight: bold;
            color: #000000;
            margin-bottom: 6px;
            padding-bottom: 3px;

            border-bottom: 1px solid #000000;
            text-transform: uppercase;
        }

        .notes-content {
            font-size: 10px;
            line-height: 1.3;
            color: #333333;
            white-space: pre-wrap;
            word-wrap: break-word;
            overflow-wrap: break-word;
            max-width: 100%;
            min-height: 30px;
            max-height: 80px;
            overflow: hidden;
        }

        /* Journey styles - Minimal Design */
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





        /* Timeline styles - Minimal */
        .timeline {
            margin-bottom: 15px;
        }

        .timeline-item {
            margin-bottom: 15px;
            border: 1px solid #cccccc;
            padding: 10px;
            background: #ffffff;
            position: relative;
            display: flex;
            align-items: center;
        }

        .times-pax {
            position: absolute;
            top: 8px;
            right: 8px;
            z-index: 10;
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



        .pax-badge {
            background: #000000;
            color: #ffffff;
            padding: 6px 12px;
            font-size: 12px;
            font-weight: bold;
            text-transform: uppercase;
            border: 2px solid #000000;
            border-radius: 4px;
            box-shadow: 0 2px 4px rgba(0,0,0,0.3);
            display: inline-block;
            min-width: 50px;
            text-align: center;
        }

        /* Return separator - Minimal */
        .return-separator {
            margin: 20px 0;
            text-align: center;
        }

        .return-label {
            background: #000000;
            color: #ffffff;
            padding: 5px 15px;
            font-size: 11px;
            font-weight: bold;
            text-transform: uppercase;
            display: inline-block;
        }

        /* Journey price summary - Minimal */
        .journey-price-summary {
            background: #f5f5f5;
            border: 1px solid #000000;
            padding: 10px;
            margin-top: 10px;
        }

        .journey-price-row {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 8px;
            padding: 5px;
            background: #ffffff;
            border: 1px solid #cccccc;
        }

        .journey-price-label {
            font-size: 12px;
            font-weight: bold;
            color: #000000;
            text-transform: uppercase;
        }

        .journey-price-value {
            font-size: 14px;
            font-weight: bold;
            color: #000000;
        }

        .journey-price-detail {
            display: flex;
            justify-content: space-between;
            align-items: center;
            font-size: 11px;
            color: #333333;
            margin-top: 5px;
            padding: 5px;
            background: #f9f9f9;
        }

        .journey-detail-label {
            font-weight: bold;
        }

        .journey-detail-value {
            font-weight: bold;
            color: #000000;
        }

        /* Vehicle row styles - Clean and modern */
        .vehicle-row {
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding: 8px 0;
            border-bottom: 1px solid #e5e5e5;
            margin-bottom: 5px;
        }

        .vehicle-row:last-child {
            border-bottom: none;
            margin-bottom: 0;
        }

        .vehicle-info {
            flex: 1;
            display: flex;
            flex-direction: column;
            gap: 3px;
        }

        .vehicle-type {
            font-size: 12px;
            font-weight: bold;
            color: #000000;
            text-transform: uppercase;
        }

        .vehicle-meta {
            font-size: 10px;
            color: #666666;
            line-height: 1.2;
        }

        .vehicle-total {
            font-size: 12px;
            font-weight: bold;
            color: #000000;
            background: #ffffff;
            padding: 4px 8px;
            border: 1px solid #000000;
            border-radius: 2px;
        }
        /* Booking Status Alert Styles */
        .booking-status-alert {
            margin: 15px 0;
            padding: 15px;
            border-radius: 8px;
            border: 2px solid;
            background: #ffffff;
            page-break-inside: avoid;
        }

        .booking-status-alert.warning {
            border-color: #f59e0b;
            background: #fffbeb;
        }

        .booking-status-alert.urgent {
            border-color: #dc2626;
            background: #fef2f2;
        }

        .booking-status-alert.success {
            border-color: #059669;
            background: #ecfdf5;
        }

        .booking-status-alert.info {
            border-color: #3b82f6;
            background: #eff6ff;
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

        .deposit-highlight {
            background: #ffffff;
            border: 2px solid #000000;
            padding: 8px 12px;
            margin: 10px 0;
            text-align: center;
            font-weight: bold;
            font-size: 16px;
            border-radius: 4px;
        }

        /* Footer */
        .footer {
            margin-top: 20px;
            padding-top: 12px;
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
            `<div style="width: 200px; height: 100px; border: 2px solid #cccccc; border-radius: 8px; display: flex; align-items: center; justify-content: center; background: #f8f9fa; color: #666; font-size: 14px; font-weight: bold;">${operatorData?.companyName || 'Company Logo'}</div>`
        }
                </div>
            </div>
            
            <!-- Bottom section: Two columns -->
            <div class="header-content">
                <div class="company-details">
                    <div class="company-name-large">${operatorData?.companyName || 'Company Name'}</div>
                    <div class="company-address">${[operatorData?.address, operatorData?.addressLine2, operatorData?.city, operatorData?.postCode, operatorData?.country].filter(Boolean).join(', ') || operatorData?.businessAddress || 'N/A'}</div>
                    <div class="company-contact">Email: ${operatorData?.email || operatorData?.contactEmail || 'N/A'}</div>
                    <div class="company-contact">Phone: ${operatorData?.phone || operatorData?.phoneNumber || 'N/A'}</div>
                    <div class="company-registration">Company Reg: ${operatorData?.registrationNo || 'N/A'}</div>
                    <div class="company-registration">VAT Reg: ${operatorData?.vatNumber || 'N/A'}</div>
                </div>
                
                <div class="quote-info">
                    <h1>${type === 'quote' ? 'Transportation Quote' : 'Booking Confirmation'}</h1>
                    <div class="quote-date">Quote Issue Date: ${formatQuoteDate()}</div>
                    
                    <!-- Prominent Job Prefix Display -->
                    <div style="
                        margin-top: 15px;
                        padding: 12px 20px;
                        background: linear-gradient(135deg, #1e40af 0%, #3b82f6 100%);
                        border-radius: 8px;
                        text-align: center;
                        box-shadow: 0 4px 12px rgba(59, 130, 246, 0.3);
                    ">
                        <div style="
                            color: white;
                            font-size: 28px;
                            font-weight: bold;
                            letter-spacing: 2px;
                            margin-bottom: 4px;
                        ">${job?.prefix || job?.id || 'N/A'}</div>
                        <div style="
                            color: rgba(255, 255, 255, 0.9);
                            font-size: 11px;
                            font-weight: 500;
                            text-transform: uppercase;
                            letter-spacing: 1px;
                        ">${type === 'quote' ? 'Quote Reference' : 'Booking Reference'}</div>
                    </div>
                </div>
            </div>
        </div>

        <!-- Enhanced 3-column layout -->
        <div class="main-info-grid">
            <div class="info-section">
                <h3>♦ Customer Details</h3>
                <div class="info-row">
                    <span class="label">Business:</span>
                    <span class="value important">${job?.customer?.business?.name || job?.customer?.businessName || 'N/A'}</span>
                </div>
                <div class="info-row">
                    <span class="label">Name:</span>
                    <span class="value">${job?.customer?.firstName ? `${job.customer.firstName} ${job?.customer?.lastName || ''}`.trim() : 'N/A'}</span>
                </div>
                <div class="info-row">
                    <span class="label">Email:</span>
                    <span class="value">${job?.customer?.email || 'N/A'}</span>
                </div>
                <div class="info-row">
                    <span class="label">Phone:</span>
                    <span class="value">${job?.customer?.phoneNumber || job?.customer?.phone || 'N/A'}</span>
                </div>
            </div>

            <div class="info-section">
                <h3>🚗 Service Details</h3>
                <div class="info-row">
                    <span class="label">Vehicle Class:</span>
                    <span class="value">${job?.vehicleClassName || '-'}</span>
                </div>
                <div class="info-row">
                    <span class="label">Journey Type:</span>
                    <span class="value">${job?.journeyTypeName || '-'}</span>
                </div>
                <div class="info-row">
                    <span class="label">Luggage:</span>
                    <span class="value">${job?.luggageTypeName || '-'}</span>
                </div>
                <div class="info-row">
                    <span class="label">Customer Ref:</span>
                    <span class="value">${job?.customerReference || '-'}</span>
                </div>
            </div>

            <div class="info-section total-section">
                <h3>💰 ${type === 'quote' ? 'Quote Total' : 'Booking Total'}</h3>
                <div class="total-display">
                    <div class="total-amount">${formatCurrency(job?.totalPrice || 0)}</div>
                    <div class="total-details">All journeys included</div>
                    ${type === 'booking' && operatorData?.depositRequired && job?.bookingStatus === 'Provisional' ? `
                        <div style="margin-top: 8px; font-size: 10px; color: #dc2626; font-weight: bold;">
                            * Deposit required to confirm booking
                        </div>
                    ` : ''}
                </div>
            </div>
        </div>

                        ${(() => {
            const statusMessage = getBookingStatusMessage();
            if (!statusMessage) return '';

            return `
                <div class="booking-status-alert ${statusMessage.type}">
                    <div class="alert-header">
                        <div class="alert-icon">${statusMessage.icon}</div>
                        <div class="alert-title">${statusMessage.title}</div>
                    </div>
                    <div class="alert-message">
                        ${statusMessage.message}
                    </div>
                    ${statusMessage.depositAmount ? `
                        <div class="deposit-highlight">
                            Deposit Amount: ${statusMessage.depositAmount}
                        </div>
                    ` : ''}
                </div>
            `;
        })()}

        ${((job?.notes && job.notes.trim()) || (job?.description && job.description.trim())) ? `
        <!-- Notes Section -->
        <div class="notes-section">
            <h3>Additional Notes</h3>
            <div class="notes-content">
                ${job?.notes?.trim() || job?.description?.trim() || ''}
            </div>
        </div>
        ` : ''}

        ${job?.journeys && Array.isArray(job.journeys) && job.journeys.length > 0 ? job.journeys.filter((journey: any, index: number, arr: any[]) => {
            // Remove any duplicate journeys based on ID
            return journey && arr.findIndex((j: any) => j && j.id === journey.id) === index;
        })?.map((journey: any, journeyIndex: number) => `
            <div class="journey-section avoid-break-before">
                <div class="journey-title">${journey?.name || `Journey ${journeyIndex + 1}`}</div>

                
                <div class="timeline">
                    ${journey.collection ? `
                        <div class="timeline-item">
                            <div class="timeline-number">1</div>
                            <div class="timeline-content">
                                <div class="timeline-location">Collection</div>
                                <div class="timeline-address">
                                    ${[journey.collection?.name, journey.collection?.firstLineAddress, journey.collection?.secondLineAddress, journey.collection?.postCode, journey.collection?.country].filter(Boolean).join(', ') || 'Address not provided'}
                                </div>
                                <div class="timeline-times">
                                    ${journey.collection?.arrivalDate ? `<div>Arrive: ${formatDateTime(journey.collection.arrivalDate)}</div>` : ''}
                                    ${journey.collection?.departureDate ? `<div>Depart: ${formatDateTime(journey.collection.departureDate)}</div>` : ''}
                                    <div class="times-pax">
                                        <span class="pax-badge">${Math.max(0, journey.collection?.passengers || 0)} PAX</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    ` : ''}

                    ${journey.stops?.map((stop: any, stopIndex: number) => `
                        <div class="timeline-item">
                            <div class="timeline-number">${stopIndex + 2}</div>
                            <div class="timeline-content">
                                <div class="timeline-location">Stop ${stopIndex + 1}</div>
                                <div class="timeline-address">
                                    ${[stop.name, stop.firstLineAddress, stop.secondLineAddress, stop.postCode, stop.country].filter(Boolean).join(', ') || 'Address not provided'}
                                </div>
                                <div class="timeline-times">
                                    ${stop.arrivalDate ? `<div>Arrive: ${formatDateTime(stop.arrivalDate)}</div>` : ''}
                                    ${stop.departureDate ? `<div>Depart: ${formatDateTime(stop.departureDate)}</div>` : ''}
                                </div>
                            </div>
                        </div>
                    `).join('') || ''}
                    
                    ${journey.destination ? `
                        <div class="timeline-item">
                            <div class="timeline-number">${(journey.stops?.length || 0) + 2}</div>
                            <div class="timeline-content">
                                <div class="timeline-location">Destination</div>
                                <div class="timeline-address">
                                    ${[journey.destination?.name, journey.destination?.firstLineAddress, journey.destination?.secondLineAddress, journey.destination?.postCode, journey.destination?.country].filter(Boolean).join(', ') || 'Address not provided'}
                                </div>
                                <div class="timeline-times">
                                    ${journey.destination?.arrivalDate ? `<div>Arrive: ${formatDateTime(journey.destination.arrivalDate)}</div>` : ''}
                                    ${journey.destination?.departureDate ? `<div>Depart: ${formatDateTime(journey.destination.departureDate)}</div>` : ''}
                                </div>
                            </div>
                        </div>
                    ` : ''}
                    
                    ${journey.return && (journey.returnCollection || journey.returnDestination || journey.returnStops?.length > 0) ? `
                        <div class="return-separator">
                            <div class="return-label">Vehicle to stay return</div>
                        </div>
                        
                        ${journey.returnCollection ? `
                            <div class="timeline-item">
                                <div class="timeline-number">${(journey.stops?.length || 0) + 3}</div>
                                <div class="timeline-content">
                                    <div class="timeline-location">Return Collection</div>
                                    <div class="timeline-address">
                                        ${[journey.returnCollection.name, journey.returnCollection.firstLineAddress, journey.returnCollection.secondLineAddress, journey.returnCollection.postCode, journey.returnCollection.country].filter(Boolean).join(', ') || 'Address not provided'}
                                    </div>
                                    <div class="timeline-times">
                                        ${journey.returnCollection.arrivalDate ? `<div>Arrive: ${formatDateTime(journey.returnCollection.arrivalDate)}</div>` : ''}
                                        ${journey.returnCollection.departureDate ? `<div>Depart: ${formatDateTime(journey.returnCollection.departureDate)}</div>` : ''}
                                    </div>
                                </div>
                            </div>
                        ` : ''}
                        
                        ${journey.returnStops?.map((returnStop: any, returnStopIndex: number) => `
                            <div class="timeline-item">
                                <div class="timeline-number">${(journey.stops?.length || 0) + (journey.returnStops?.length || 0) + returnStopIndex + 4}</div>
                                <div class="timeline-content">
                                    <div class="timeline-location">Return Stop ${returnStopIndex + 1}</div>
                                    <div class="timeline-address">
                                        ${[returnStop.name, returnStop.firstLineAddress, returnStop.secondLineAddress, returnStop.postCode, returnStop.country].filter(Boolean).join(', ') || 'Address not provided'}
                                    </div>
                                    <div class="timeline-times">
                                        ${returnStop.arrivalDate ? `<div>Arrive: ${formatDateTime(returnStop.arrivalDate)}</div>` : ''}
                                        ${returnStop.departureDate ? `<div>Depart: ${formatDateTime(returnStop.departureDate)}</div>` : ''}
                                    </div>
                                </div>
                            </div>
                        `).join('') || ''}
                        
                        ${journey.returnDestination ? `
                            <div class="timeline-item">
                                <div class="timeline-number">${(journey.stops?.length || 0) + (journey.returnStops?.length || 0) + 4}</div>
                                <div class="timeline-content">
                                    <div class="timeline-location">Return Destination</div>
                                    <div class="timeline-address">
                                        ${[journey.returnDestination.name, journey.returnDestination.firstLineAddress, journey.returnDestination.secondLineAddress, journey.returnDestination.postCode, journey.returnDestination.country].filter(Boolean).join(', ') || 'Address not provided'}
                                    </div>
                                    <div class="timeline-times">
                                        ${journey.returnDestination.arrivalDate ? `<div>Arrive: ${formatDateTime(journey.returnDestination.arrivalDate)}</div>` : ''}
                                        ${journey.returnDestination.departureDate ? `<div>Depart: ${formatDateTime(journey.returnDestination.departureDate)}</div>` : ''}
                                    </div>
                                </div>
                            </div>
                        ` : ''}
                    ` : ''}
                    
                </div>
                
                <!-- Journey Price Summary -->
                <div class="journey-price-summary keep-together">
                    <div class="journey-price-row">
                        <span class="journey-price-label">${journey.name || `Journey ${journeyIndex + 1}`} Price:</span>
                        <span class="journey-price-value">${formatCurrency(journey.totalPrice || 0)}</span>
                    </div>
                    
                    <!-- Vehicle Details -->
                    ${journey.movements?.length > 0 ?
                journey.movements.map((movement: any, movIndex: number) => `
                            <div class="vehicle-row">
                                <div class="vehicle-info">
                                    <span class="vehicle-type">${movement.vehicleType?.name || 'Standard Vehicle'}</span>
                                    <span class="vehicle-meta">Vehicle ${movIndex + 1} • Price: ${formatCurrency(movement.price || 0)} • VAT: ${formatCurrency((movement.totalPrice || movement.price || 0) - (movement.price || 0) || 0)}</span>
                                </div>
                                <div class="vehicle-total">${formatCurrency(movement.totalPrice || movement.price || 0)}</div>
                            </div>
                        `).join('') : `
                        <div class="vehicle-row">
                            <div class="vehicle-info">
                                <span class="vehicle-type">${journey.vehicleType?.name || 'Standard Vehicle'}</span>
                                <span class="vehicle-meta">Price: ${formatCurrency(journey.price || journey.netPrice || 0)} • VAT: ${formatCurrency(journey.vatAmount || 0)}</span>
                            </div>
                            <div class="vehicle-total">${formatCurrency(journey.totalPrice || journey.price || 0)}</div>
                        </div>
                    `}
                    
                    ${journey.passengers ? `
                    <div class="journey-price-detail">
                        <span class="journey-detail-label">Total Passengers:</span>
                        <span class="journey-detail-value">${Math.max(0, journey.passengers || 0)} PAX</span>
                    </div>
                    ` : ''}
                </div>
            </div>
        `).join('') : `
            <div class="journey-section">
                <div class="journey-title">No Journey Information Available</div>
                <p>Journey details will be updated once the booking is confirmed.</p>
            </div>
        `}

        <div class="footer">
            <p>Thank you for choosing ${operatorData?.companyName || 'N/A'}.</p>
            <p>The quote is given based on the details above, any changes to this could result in an increase of price.</p>
                            <p class="small">Generated on ${DateTime.now().setZone(operatorTimezone).toFormat('dd/MM/yyyy')} • Quote Prefix: ${job?.prefix || job?.id || job?.reference || 'N/A'}</p>
        </div>
    </div>
</body>
</html>
  `;
} 