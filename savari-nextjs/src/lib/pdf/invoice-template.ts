
import { DateTime } from "luxon";
import { formatMoney, fromCents } from "../utils/financial";

export function generateInvoiceHTML(data: {
    invoice: any;
    operatorData: any;
}): string {
    const { invoice, operatorData } = data;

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

        // Helper function to get earliest payment date as fallback
    const getEarliestPaymentDate = () => {
        if (!invoice?.payments || invoice.payments.length === 0) return null;
        
        const validPaymentDates = invoice.payments
            .map((payment: any) => payment.paymentDate || payment.createdAt)
            .filter((date: any) => date != null && date !== undefined)
            .sort();
            
        return validPaymentDates.length > 0 ? validPaymentDates[0] : null;
    };

    // Helper function to format date as "Monday 4th June 2025" in operator timezone
    const formatInvoiceDate = (dateValue: any, fallbackToPaymentDate: boolean = false) => {
        try {
            // If no date provided and fallback is requested, try payment date
            if (!dateValue && fallbackToPaymentDate) {
                dateValue = getEarliestPaymentDate();
            }

            if (!dateValue) return "-";

            let utcDateTime: DateTime | null = null;

            if (typeof dateValue === "string") {
                if (dateValue.includes('T')) {
                    utcDateTime = DateTime.fromISO(dateValue, { zone: 'utc' });
                } else {
                    // Try parsing various date formats
                    const formats = ["dd/MM/yy", "dd/MM/yyyy", "yyyy-MM-dd"];
                    for (const format of formats) {
                        const parsed = DateTime.fromFormat(dateValue, format, { zone: 'utc' });
                        if (parsed.isValid) {
                            utcDateTime = parsed;
                            break;
                        }
                    }
                }
            }

            if (dateValue instanceof Date) {
                utcDateTime = DateTime.fromJSDate(dateValue, { zone: 'utc' });
            }

            if (utcDateTime && utcDateTime.isValid) {
                const localDateTime = utcDateTime.setZone(operatorTimezone);
                const dayName = localDateTime.toFormat('cccc'); // Monday
                const day = localDateTime.day;
                const suffix = ['th', 'st', 'nd', 'rd'][day % 10 > 3 || (day >= 11 && day <= 13) ? 0 : day % 10];
                const monthYear = localDateTime.toFormat('MMMM yyyy'); // June 2025
                return `${dayName} ${day}${suffix} ${monthYear}`;
            }

            return "-";
        } catch (error) {
            console.error("Error formatting date:", error);
            return "-";
        }
    };

    // Helper function to get today's date formatted in operator timezone
    const formatTodaysDate = () => {
        const now = DateTime.now().setZone(operatorTimezone);
        const dayName = now.toFormat('cccc'); // Monday
        const day = now.day;
        const suffix = ['th', 'st', 'nd', 'rd'][day % 10 > 3 || (day >= 11 && day <= 13) ? 0 : day % 10];
        const monthYear = now.toFormat('MMMM yyyy'); // June 2025
        return `${dayName} ${day}${suffix} ${monthYear}`;
    };

    // Calculate invoice totals
    const items = invoice?.items || [];

    // PROPER CALCULATIONS (matches your data structure)
    const netAmount = items.reduce((sum: number, item: any) => sum + item.unitCost, 0);
    const totalVat = items.reduce((sum: number, item: any) => sum + item.taxAmount, 0);
    const subTotal = items.reduce((sum: number, item: any) => sum + item.totalAmount, 0);


    const vatGroups: { [key: string]: number } = {};
    items.forEach((item: any) => {
        const vatRate = item.vat;
        const taxAmount = item.taxAmount;

        if (taxAmount > 0) {
            if (!vatGroups[vatRate]) vatGroups[vatRate] = 0;
            vatGroups[vatRate] += taxAmount;
        }
    });

    const customerName = invoice?.customer
        ? `${invoice.customer.firstName || ''} ${invoice.customer.lastName || ''}`.trim()
        : 'N/A';

    const customerAddress = invoice?.customer ? [
        invoice.customer.addressLine1,
        invoice.customer.addressLine2,
        invoice.customer.city,
        invoice.customer.postcode,
        invoice.customer.country
    ].filter(Boolean).join(', ') : 'N/A';

    // Format business address professionally with line breaks
    const formatBusinessAddress = (business: any) => {
        if (!business) return null;

        const addressParts = [];
        if (business.addressLine1) addressParts.push(business.addressLine1);
        if (business.addressLine2) addressParts.push(business.addressLine2);

        const cityLine = [];
        if (business.city) cityLine.push(business.city);
        if (business.postcode) cityLine.push(business.postcode);
        if (cityLine.length > 0) addressParts.push(cityLine.join(' '));

        if (business.country) addressParts.push(business.country);

        return addressParts.length > 0 ? addressParts.join('<br/>') : null;
    };

    const businessAddress = formatBusinessAddress(invoice?.business);

    // Operator information
    const operatorAddress = operatorData ? [
        operatorData.address,
        operatorData.addressLine2,
        operatorData.city,
        operatorData.postCode,
        operatorData.country
    ].filter(Boolean).join(', ') : 'N/A';

    return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Invoice #${invoice?.invoiceNumber || invoice?.id || 'N/A'}</title>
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

        /* Header styles - Professional Invoice Design */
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

        .invoice-info {
            text-align: right;
            flex: 1;
            min-width: 0;
            max-width: 350px;
        }

        .invoice-info h1 {
            font-size: 18px;
            font-weight: bold;
            color: #000000;
            margin: 0 0 5px 0;
            word-wrap: break-word;
            overflow-wrap: break-word;
        }

        .invoice-date {
            font-size: 10px;
            color: #666666;
            word-wrap: break-word;
        }

        /* Main info grid - 2 columns with enhanced design */
        .main-info-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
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
            background: linear-gradient(90deg, #dc2626, #b91c1c);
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
            background: #fef2f2;
            border-left-color: #dc2626;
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
            color: #dc2626;
            font-weight: 600;
        }

        /* Invoice Items Table */
        .items-section {
            margin: 20px 0;
            border: 1px solid #000000;
            background: #ffffff;
        }

        .items-title {
            font-size: 16px;
            font-weight: bold;
            color: #000000;
            margin-bottom: 15px;
            padding: 10px 15px;
            background: #f8fafc;
            border-bottom: 1px solid #000000;
            text-transform: uppercase;
        }

        .items-table {
            width: 100%;
            border-collapse: collapse;
        }

        .items-table th {
            background: #f1f5f9;
            padding: 12px 8px;
            text-align: left;
            font-weight: bold;
            font-size: 11px;
            color: #000000;
            border-bottom: 1px solid #000000;
            border-right: 1px solid #e5e7eb;
        }

        .items-table th:last-child {
            border-right: none;
        }

        .items-table th.text-center { text-align: center; }
        .items-table th.text-right { text-align: right; }

        .items-table td {
            padding: 12px 8px;
            font-size: 11px;
            border-bottom: 1px solid #f1f5f9;
            border-right: 1px solid #f1f5f9;
            vertical-align: top;
        }

        .items-table td:last-child {
            border-right: none;
        }

        .items-table td.text-center { text-align: center; }
        .items-table td.text-right { text-align: right; }

        .item-description {
            font-weight: 500;
            margin-bottom: 4px;
        }

        .item-meta {
            font-size: 10px;
            color: #6b7280;
        }

        /* Totals section */
        .totals-section {
            margin: 20px 0;
            display: flex;
            justify-content: flex-end;
        }

        .totals-table {
            width: 400px;
            border: 1px solid #000000;
            background: #ffffff;
        }

        .totals-header {
            background: #f1f5f9;
            padding: 10px 15px;
            font-size: 14px;
            font-weight: bold;
            color: #000000;
            text-transform: uppercase;
            border-bottom: 1px solid #000000;
        }

        .totals-row {
            display: flex;
            justify-content: space-between;
            padding: 8px 15px;
            border-bottom: 1px solid #f1f5f9;
            font-size: 12px;
        }

        .totals-row:last-child {
            border-bottom: none;
        }

        .totals-row.total {
            background: #f8fafc;
            font-weight: bold;
            font-size: 14px;
            border-top: 2px solid #000000;
        }

        .totals-row.outstanding {
            background: #fee2e2;
            color: #dc2626;
            font-weight: bold;
            font-size: 14px;
        }

        /* Payment Status Alert */
        .status-alert {
            margin: 15px 0;
            padding: 15px;
            border-radius: 8px;
            border: 2px solid;
            background: #ffffff;
            page-break-inside: avoid;
        }

        .status-alert.paid {
            border-color: #059669;
            background: #ecfdf5;
        }

        .status-alert.pending {
            border-color: #f59e0b;
            background: #fffbeb;
        }

        .status-alert.overdue {
            border-color: #dc2626;
            background: #fef2f2;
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

        /* Notes section */
        .notes-section {
            margin: 20px 0;
            background: #ffffff;
            border: 1px solid #000000;
            padding: 15px;
            page-break-inside: avoid;
        }

        .notes-section h3 {
            font-size: 14px;
            font-weight: bold;
            color: #000000;
            margin-bottom: 10px;
            padding-bottom: 5px;
            border-bottom: 1px solid #000000;
            text-transform: uppercase;
        }

        .notes-content {
            font-size: 11px;
            line-height: 1.4;
            color: #333333;
            white-space: pre-wrap;
            word-wrap: break-word;
            overflow-wrap: break-word;
        }

        /* Bank Details section */
        .bank-details-section {
            margin: 20px 0;
            background: #f8fafc;
            border: 1px solid #000000;
            padding: 15px;
            page-break-inside: avoid;
        }

        .bank-details-section h3 {
            font-size: 14px;
            font-weight: bold;
            color: #000000;
            margin-bottom: 10px;
            padding-bottom: 5px;
            border-bottom: 1px solid #000000;
            text-transform: uppercase;
        }

        .bank-details-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 15px;
        }

        .bank-detail-item {
            display: flex;
            flex-direction: column;
            gap: 2px;
        }

        .bank-detail-label {
            font-size: 10px;
            font-weight: bold;
            color: #666666;
            text-transform: uppercase;
        }

        .bank-detail-value {
            font-size: 11px;
            color: #000000;
            font-weight: 500;
        }

        /* Payments section */
        .payments-section {
            margin: 20px 0;
        }

        .payments-section h3 {
            background: #f1f5f9;
            padding: 10px 15px;
            margin: 0 0 15px 0;
            font-size: 14px;
            font-weight: bold;
            color: #000000;
            text-transform: uppercase;
            border: 1px solid #000000;
            border-bottom: 2px solid #000000;
        }

        .payments-table {
            width: 100%;
            border-collapse: collapse;
            border: 1px solid #000000;
            background: #ffffff;
            margin-bottom: 15px;
        }

        .payments-table th {
            background: #f8fafc;
            padding: 10px 8px;
            font-size: 11px;
            font-weight: bold;
            text-transform: uppercase;
            border-bottom: 1px solid #000000;
            border-right: 1px solid #e5e7eb;
        }

        .payments-table th:last-child {
            border-right: none;
        }

        .payments-table th.text-center { text-align: center; }
        .payments-table th.text-right { text-align: right; }

        .payments-table td {
            padding: 8px;
            font-size: 11px;
            border-bottom: 1px solid #f1f5f9;
            border-right: 1px solid #f1f5f9;
            vertical-align: top;
        }

        .payments-table td:last-child {
            border-right: none;
        }

        .payments-table td.text-center { text-align: center; }
        .payments-table td.text-right { text-align: right; }

        .payment-type-payment {
            color: #059669;
            font-weight: 500;
        }

        .payment-type-refund {
            color: #dc2626;
            font-weight: 500;
        }

        .no-payments-message {
            padding: 15px;
            text-align: center;
            color: #6b7280;
            font-style: italic;
            border: 1px solid #e5e7eb;
            background: #f9fafb;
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
            `<img src="${operatorData.logoUrl}" alt="${operatorData?.companyName || 'Company logo'}" class="company-logo-large" />` :
            `<div style="width: 200px; height: 100px; border: 2px solid #cccccc; border-radius: 8px; display: flex; align-items: center; justify-content: center; background: #f8f9fa; color: #666; font-size: 14px; font-weight: bold;">${operatorData?.companyName || 'Company Logo'}</div>`
        }
                </div>
            </div>
            
            <!-- Bottom section: Two columns -->
            <div class="header-content">
                <div class="company-details">
                    <div class="company-name-large">${operatorData?.companyName || 'Company Name'}</div>
                    <div class="company-address">${operatorAddress}</div>
                    <div class="company-contact">Email: ${operatorData?.email || operatorData?.contactEmail || 'N/A'}</div>
                    <div class="company-contact">Phone: ${operatorData?.phone || operatorData?.phoneNumber || 'N/A'}</div>
                    <div class="company-registration">Company Reg: ${operatorData?.registrationNo || 'N/A'}</div>
                    <div class="company-registration">VAT Reg: ${operatorData?.vatNumber || 'N/A'}</div>
                </div>
                
                <div class="invoice-info">
                    <h1>INVOICE #${invoice?.invoiceNumber || invoice?.id || 'N/A'}</h1>
                    <div class="invoice-date">Invoice Date: ${formatInvoiceDate(invoice?.invoiceDate, true) || formatTodaysDate()}</div>
                    <div class="invoice-date">Due Date: ${formatInvoiceDate(invoice?.dueDate) || 'N/A'}</div>
                </div>
            </div>
        </div>

        <!-- Enhanced 2-column layout -->
        <div class="main-info-grid">
            <div class="info-section">
                <h3>♦ Customer Details</h3>
                <div class="info-row">
                    <span class="label">Name:</span>
                    <span class="value important">${customerName}</span>
                </div>
                <div class="info-row">
                    <span class="label">Email:</span>
                    <span class="value">${invoice?.customer?.email || 'N/A'}</span>
                </div>
                <div class="info-row">
                    <span class="label">Phone:</span>
                    <span class="value">${invoice?.customer?.phone || 'N/A'}</span>
                </div>
                ${customerAddress && customerAddress !== 'N/A' && !invoice?.business?.name ? `
                <div class="info-row">
                    <span class="label">Customer Address:</span>
                    <span class="value">${customerAddress}</span>
                </div>
                ` : ''}

            </div>

            <div class="info-section">
                <h3>♦ Business Information</h3>
                <div class="info-row">
                    <span class="label">Business Name:</span>
                    <span class="value important">${invoice?.business?.name || 'N/A'}</span>
                </div>
                ${invoice?.business?.email ? `
                <div class="info-row">
                    <span class="label">Business Email:</span>
                    <span class="value">${invoice.business.email}</span>
                </div>
                ` : ''}
                <div class="info-row">
                    <span class="label">PO Number:</span>
                    <span class="value">${invoice?.purchaseOrderNumber || 'N/A'}</span>
                </div>
                ${invoice?.business?.phone ? `
                <div class="info-row">
                    <span class="label">Business Phone:</span>
                    <span class="value">${invoice.business.phone}</span>
                </div>
                ` : ''}
                ${businessAddress ? `
                <div class="info-row">
                    <span class="label">Business Address:</span>
                    <span class="value">${businessAddress}</span>
                </div>
                ` : ''}
            </div>


        </div>

        <!-- Invoice Items Table -->
        ${items.length > 0 ? `
        <div class="items-section">
            <div class="items-title">Invoice Items</div>
            <table class="items-table">
                <thead>
                    <tr>
                        <th style="width: 40%;">Description</th>
                        <th class="text-center" style="width: 10%;">Qty</th>
                        <th class="text-right" style="width: 15%;">Unit Price</th>
                        <th class="text-center" style="width: 10%;">VAT %</th>
                        <th class="text-right" style="width: 15%;">VAT Amount</th>
                        <th class="text-right" style="width: 15%;">Total</th>
                    </tr>
                </thead>
                <tbody>
                    ${items.map((item: any) => {
            const quantity = item.quantity || item.qty || 1;
            const unitPrice = (item.unitCost || item.price || 0) / 100;
            const vatPercent = item.vatPercent || item.vat || 0;
            const totalAmount = (item.totalAmount || item.total || 0) / 100;
            const vatAmount = item.taxAmount
                ? (item.taxAmount / 100)
                : vatPercent > 0
                    ? (totalAmount * vatPercent) / (100 + vatPercent)
                    : 0;

            return `
                        <tr>
                            <td>
                                <div class="item-description">${item.description || 'Service'}</div>
                                ${item.jobId ? `<div class="item-meta">Job ID: ${item.jobId}</div>` : ''}
                            </td>
                            <td class="text-center">${quantity}</td>
                            <td class="text-right">${formatCurrency(unitPrice)}</td>
                            <td class="text-center">${vatPercent}%</td>
                               <td class="text-right">${formatCurrency(vatAmount)}</td>
                            <td class="text-right"><strong>${formatCurrency(totalAmount)}</strong></td>
                        </tr>
                        `;
        }).join('')}
                </tbody>
            </table>
        </div>
        ` : ''}

        <!-- Invoice Totals -->
        <div class="totals-section">
            <div class="totals-table">
                <div class="totals-header">Invoice Summary</div>
                <div class="totals-row">
                    <span>Net Amount:</span>
                    <span>${formatMoney(fromCents(netAmount))}</span>
                </div>
                ${Object.entries(vatGroups).map(([percent, amount]) => `
                <div class="totals-row">
                    <span>VAT (${percent}%):</span>
                    <span>${formatMoney(fromCents(amount))}</span>
                </div>
                `).join('')}
                
                <div class="totals-row total">
                    <span>Total Amount:</span>
                    <span>${formatMoney(fromCents(subTotal))}</span>
                </div>
                ${(invoice?.dueAmount || 0) > 0 ? `
                <div class="totals-row outstanding">
                    <span>Amount Outstanding:</span>
                    <span>${formatMoney(fromCents((invoice.dueAmount || 0)))}</span>
                </div>
                ` : ''}
            </div>
        </div>

        <!-- Payment Status Alert -->
        ${invoice?.status ? `
        <div class="status-alert ${invoice.status.toLowerCase() === 'paid' ? 'paid' :
                invoice.status.toLowerCase() === 'pending' ? 'pending' : 'overdue'}">
            <div class="alert-header">
                <div class="alert-icon">
                    ${invoice.status.toLowerCase() === 'paid' ? '✓' :
                invoice.status.toLowerCase() === 'pending' ? '⏳' : '⚠'}
                </div>
                <div class="alert-title">Invoice Status: ${invoice.status}</div>
            </div>
            <div class="alert-message">
                ${invoice.status.toLowerCase() === 'paid' ? 'This invoice has been paid in full. Thank you for your payment!' :
                invoice.status.toLowerCase() === 'pending' ? 'This invoice is pending payment. Please arrange payment by the due date.' :
                    'This invoice requires immediate attention. Please contact us to arrange payment.'}
            </div>
        </div>
        ` : ''}

        <!-- Payment History -->
        ${invoice?.payments && invoice.payments.length > 0 ? `
        <div class="payments-section">
            <h3>♦ Payment History</h3>
            <table class="payments-table">
                <thead>
                    <tr>
                        <th>Date</th>
                        <th>Payment Method</th>
                        <th>Type</th>
                        <th class="text-right">Amount</th>
                        <th>Notes</th>
                    </tr>
                </thead>
                <tbody>
                                        ${invoice.payments.map((payment: any) => {
                        const isRefund = payment.amount < 0 || payment.paymentType?.toLowerCase() === 'refund' || payment.notes?.startsWith('REFUND:');
                        const displayAmount = Math.abs(payment.amount / 100); // Convert from cents
                        
                        // Handle payment date more gracefully with multiple fallbacks
                        let paymentDate = '-';
                        
                        // Try different date sources and formats
                        const dateToTry = payment.paymentDate || payment.createdAt || new Date();
                        
                        if (dateToTry) {
                            try {
                                let parsedDate: DateTime | null = null;
                                
                                if (dateToTry instanceof Date) {
                                    parsedDate = DateTime.fromJSDate(dateToTry, { zone: 'utc' });
                                } else if (typeof dateToTry === 'string') {
                                    if (dateToTry.includes('T')) {
                                        parsedDate = DateTime.fromISO(dateToTry, { zone: 'utc' });
                                    } else {
                                        // Try parsing various date formats
                                        const formats = ["yyyy-MM-dd", "dd/MM/yyyy", "MM/dd/yyyy"];
                                        for (const format of formats) {
                                            const attempted = DateTime.fromFormat(dateToTry, format, { zone: 'utc' });
                                            if (attempted.isValid) {
                                                parsedDate = attempted;
                                                break;
                                            }
                                        }
                                    }
                                } else if (typeof dateToTry === 'number') {
                                    parsedDate = DateTime.fromMillis(dateToTry, { zone: 'utc' });
                                }
                                
                                if (parsedDate && parsedDate.isValid) {
                                    paymentDate = parsedDate.setZone(operatorTimezone).toFormat('dd/MM/yyyy');
                                } else {
                                    // Final fallback - use today's date
                                    paymentDate = DateTime.now().setZone(operatorTimezone).toFormat('dd/MM/yyyy');
                                }
                            } catch (error) {
                                console.error('Error formatting payment date:', error);
                                // Final fallback - use today's date
                                paymentDate = DateTime.now().setZone(operatorTimezone).toFormat('dd/MM/yyyy');
                            }
                        }

                        return `
                        <tr>
                            <td>${paymentDate}</td>
                            <td>${payment.paymentType || 'Payment'}</td>
                            <td class="${isRefund ? 'payment-type-refund' : 'payment-type-payment'}">${isRefund ? 'Refund' : 'Payment'}</td>
                            <td class="text-right">${isRefund ? '-' : ''}${formatCurrency(displayAmount)}</td>
                            <td>${payment.notes || '-'}</td>
                        </tr>
                        `;
                    }).join('')}
                </tbody>
            </table>
        </div>
        ` : `
        <div class="payments-section">
            <h3>♦ Payment History</h3>
            <div class="no-payments-message">
                No payments have been recorded for this invoice.
            </div>
        </div>
        `}

        <!-- Bank Details -->
        ${operatorData?.bankDetails || operatorData?.companyName ? `
        <div class="bank-details-section">
            <h3>Payment Information</h3>
            <div class="bank-details-grid">
                ${operatorData?.bankDetails ? `
                <div class="bank-detail-item">
                    <div class="bank-detail-label">Bank Details:</div>
                    <div class="bank-detail-value">${(operatorData.bankDetails || '').replace(/\r?\n/g, '<br>')}</div>
                </div>
                ` : ''}
                ${operatorData?.companyName ? `
                <div class="bank-detail-item">
                    <div class="bank-detail-label">Payable To:</div>
                    <div class="bank-detail-value">${operatorData.companyName}</div>
                </div>
                ` : ''}
                ${operatorData?.registrationNo ? `
                <div class="bank-detail-item">
                    <div class="bank-detail-label">Company Registration:</div>
                    <div class="bank-detail-value">${operatorData.registrationNo}</div>
                </div>
                ` : ''}
                ${operatorData?.vatNumber ? `
                <div class="bank-detail-item">
                    <div class="bank-detail-label">VAT Registration:</div>
                    <div class="bank-detail-value">${operatorData.vatNumber}</div>
                </div>
                ` : ''}
            </div>
        </div>
        ` : ''}

        <!-- Notes -->
        ${invoice?.notes ? `
        <div class="notes-section">
            <h3>Additional Notes</h3>
            <div class="notes-content">${invoice.notes}</div>
        </div>
        ` : ''}

        <!-- Footer -->
        <div class="footer">
            <p><strong>${operatorData?.companyName || 'Company Name'}</strong></p>
            <p>${operatorData?.email || 'contact@company.com'} | ${operatorData?.phone || 'Phone Number'}</p>
            <p class="small">This invoice was generated on ${formatTodaysDate()}</p>
        </div>
    </div>
</body>
</html>
    `;
} 