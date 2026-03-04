# Booking Confirmation Logic Documentation

## Overview

This document outlines the exact booking confirmation logic that must be followed for different customer types in the Savari TMS system. The logic ensures proper invoice creation, payment collection, and email restrictions based on customer configuration.

## Customer Types & Configuration

### Customer Classifications

1. **Normal Customer** - Individual customer with no business profile
2. **Customer with Business** - Customer linked to a business profile (no credit terms)
3. **Customer with Business and Credit** - Customer linked to business with `paymentTerms: true`
4. **Customer with Business, Credit, and Grouped Invoice** - Customer linked to business with both `paymentTerms: true` and `groupedInvoice: true`

### Business Schema Reference

```typescript
// From src/db/schema/business-schema.ts
businesses: {
  paymentTerms: boolean("payment_terms").default(false),    // Credit terms enabled
  groupedInvoice: boolean("grouped_invoice").default(false) // Group multiple jobs into single invoice
}
```

## Booking Status Flow

### Status Definitions

- **New** - Initial state when booking is created
- **Provisional** - Booking accepted but pending invoice/payment requirements
- **Confirmed** - Booking fully confirmed and ready for operations
- **Cancelled** - Booking declined or cancelled

## Invoice Management Rules

### When to Void and Recreate vs. Create Additional Invoice

**Void and Recreate is ONLY allowed when:**
1. Only one active invoice exists for the booking
2. The invoice has NOT been sent to the customer
3. The invoice has NOT been paid (no payments received)
4. The booking total has changed and needs invoice correction

**Create Additional Invoice is REQUIRED when:**
1. The original invoice has been sent to the customer, OR
2. The original invoice has been paid (any payment amount > 0), OR
3. Multiple invoices already exist for the booking
4. The booking total is greater than the current invoice total

### Business Logic Reasoning

- **Sent invoices** should not be voided to maintain audit trail and customer communication history
- **Paid invoices** should not be voided to preserve payment records and accounting integrity
- **Additional invoices** allow for proper tracking of changes while maintaining historical accuracy

---

## Detailed Logic by Customer Type

---

### 1. Normal Customer (No Business Profile)

**Configuration:**
- `customer.businessId` = `null`

**Flow:**
```
Customer Accepts/Manual Accept → Provisional → Invoice Created → Confirmed
```

**Rules:**
- ✅ **Accept Action**: Booking goes to `Provisional` state
- ❌ **Email Restrictions**: Cannot send booking confirmation emails until invoice is created
- ✅ **Invoice Creation**: Once invoice is created, emails can be sent
- ✅ **Confirmation Requirements**: Booking goes to `Confirmed` only when:
  - **If deposit is ON**: Deposit amount is paid
  - **If deposit is OFF**: Full amount is paid

**Critical Requirements:**
- Invoice creation is **mandatory** before any confirmation emails
- Payment (deposit or full) is **mandatory** for confirmation
- No bypassing invoice-first workflow

---

### 2. Customer with Business (No Credit Terms)

**Configuration:**
- `customer.businessId` = `valid_business_id`
- `business.paymentTerms` = `false`

**Flow:**
```
Customer Accepts/Manual Accept → Provisional → Invoice Created → Confirmed
```

**Rules:**
- ✅ **Accept Action**: Booking goes to `Provisional` state
- ❌ **Email Restrictions**: Cannot send booking confirmation emails until invoice is created
- ✅ **Invoice Creation**: Once invoice is created, emails can be sent
- ✅ **Confirmation Requirements**: Booking goes to `Confirmed` only when:
  - **If deposit is ON**: Deposit amount is paid
  - **If deposit is OFF**: Full amount is paid

**Critical Requirements:**
- Same as Normal Customer - no special treatment
- Invoice creation is **mandatory** before any confirmation emails
- Payment (deposit or full) is **mandatory** for confirmation

---

### 3. Customer with Business and Credit

**Configuration:**
- `customer.businessId` = `valid_business_id`
- `business.paymentTerms` = `true`
- `business.groupedInvoice` = `false`

**Flow:**
```
Customer Accepts/Manual Accept → Provisional → Invoice Created → Confirmed
```

**Rules:**
- ✅ **Accept Action**: Booking goes to `Provisional` state
- ❌ **Email Restrictions**: Cannot send booking confirmation emails until invoice is created
- ✅ **Invoice Creation**: Once invoice is created, emails can be sent
- ✅ **Confirmation Requirements**: Booking goes to `Confirmed` immediately when invoice is created
  - **No payment required** - credit terms allow deferred payment

**Critical Requirements:**
- Invoice creation is **mandatory** before any confirmation emails
- **No payment required** for confirmation (credit terms)
- Confirmation happens automatically upon invoice creation

---

### 4. Customer with Business, Credit, and Grouped Invoice

**Configuration:**
- `customer.businessId` = `valid_business_id`
- `business.paymentTerms` = `true`
- `business.groupedInvoice` = `true`

**Flow:**
```
Customer Accepts/Manual Accept → Confirmed (immediate)
```

**Rules:**
- ✅ **Accept Action**: Booking goes **straight to `Confirmed`** state
- ✅ **Email Restrictions**: **No restrictions** - can send and save immediately
- ✅ **Invoice Creation**: **Not required** - grouped billing handled later
- ✅ **Confirmation Requirements**: **Immediate confirmation** - no additional requirements

**Critical Requirements:**
- **Immediate confirmation** upon acceptance
- **No invoice creation required**
- **No payment required**
- **No email restrictions**

---

## Implementation Requirements

### Core Functions to Update

1. **`updateJobStatus()` in `src/server/jobs.ts`**
   - Handle initial booking acceptance logic
   - Route to correct status based on customer type

2. **`convertQuoteToBooking()` in `src/server/jobs.ts`**
   - Apply same logic when converting quotes to bookings

3. **`updateBookingStatusOnInvoiceCreation()` in `src/server/booking-status.ts`**
   - Handle automatic confirmation for credit customers (Type 3)

4. **`updateBookingStatusAfterPayment()` in `src/server/booking-status.ts`**
   - Handle confirmation after payment for non-credit customers (Types 1 & 2)

5. **Email validation in booking components**
   - Enforce email restrictions based on customer type and invoice status

### Decision Matrix

| Customer Type | Accept Action | Email Before Invoice | Confirmation Trigger |
|---------------|---------------|---------------------|---------------------|
| Normal | → Provisional | ❌ Blocked | Payment Required |
| Business (No Credit) | → Provisional | ❌ Blocked | Payment Required |
| Business + Credit | → Provisional | ❌ Blocked | Invoice Creation |
| Business + Credit + Grouped | → **Confirmed** | ✅ **Allowed** | **Immediate** |

### Key Business Logic

```typescript
function determineBookingStatus(customer: Customer, business?: Business): BookingStatus {
  // Type 4: Business with credit and grouped invoice
  if (business?.paymentTerms && business?.groupedInvoice) {
    return "Confirmed"; // Immediate confirmation
  }
  
  // Types 1, 2, 3: All others start as Provisional
  return "Provisional";
}

function canSendEmailWithoutInvoice(customer: Customer, business?: Business): boolean {
  // Only Type 4 customers can send emails without invoice
  return business?.paymentTerms === true && business?.groupedInvoice === true;
}

function getConfirmationRequirement(customer: Customer, business?: Business): string {
  if (business?.paymentTerms && business?.groupedInvoice) {
    return "immediate"; // Type 4
  } else if (business?.paymentTerms) {
    return "invoice_creation"; // Type 3
  } else {
    return "payment_required"; // Types 1 & 2
  }
}
```

---

## Critical Validation Rules

### Email Sending Validation

```typescript
// Before sending any booking confirmation email
if (!isGroupedInvoiceCustomer && !invoiceExists) {
  throw new Error("Invoice must be created before sending confirmation emails");
}
```

### Status Transition Validation

```typescript
// Prevent invalid status transitions
function validateStatusTransition(
  currentStatus: BookingStatus, 
  newStatus: BookingStatus, 
  customer: Customer, 
  business?: Business,
  invoiceExists?: boolean,
  paymentMade?: boolean
): boolean {
  // Implementation based on customer type and requirements
}
```

---

## Testing Scenarios

### Type 1: Normal Customer
1. ✅ Accept booking → Status = "Provisional"
2. ❌ Try to send email → Should be blocked
3. ✅ Create invoice → Email sending allowed
4. ❌ Booking still "Provisional" → Until payment
5. ✅ Make payment → Status = "Confirmed"

### Type 2: Business Customer (No Credit)
1. ✅ Accept booking → Status = "Provisional"
2. ❌ Try to send email → Should be blocked
3. ✅ Create invoice → Email sending allowed
4. ❌ Booking still "Provisional" → Until payment
5. ✅ Make payment → Status = "Confirmed"

### Type 3: Business + Credit Customer
1. ✅ Accept booking → Status = "Provisional"
2. ❌ Try to send email → Should be blocked
3. ✅ Create invoice → Email sending allowed + Status = "Confirmed"

### Type 4: Business + Credit + Grouped Invoice Customer
1. ✅ Accept booking → Status = "Confirmed" (immediate)
2. ✅ Send email immediately → Should work
3. ✅ Save/modify freely → No restrictions

### Invoice Management Testing Scenarios

#### Scenario A: Unsent, Unpaid Invoice
- **Action**: Booking total changes from £100 to £150
- **Expected**: "Void & Recreate" option available
- **Result**: Original invoice voided, new £150 invoice created

#### Scenario B: Sent, Unpaid Invoice  
- **Action**: Booking total changes from £100 to £150
- **Expected**: "Create Additional Invoice" required
- **Result**: Original £100 invoice preserved, additional £50 invoice created

#### Scenario C: Unsent, Partially Paid Invoice
- **Action**: Booking total changes from £100 to £150, £30 already paid
- **Expected**: "Create Additional Invoice" required (NOT void & recreate)
- **Result**: Original £100 invoice preserved with £30 payment, additional £50 invoice created

#### Scenario D: Sent, Fully Paid Invoice
- **Action**: Booking total changes from £100 to £150, £100 already paid
- **Expected**: "Create Additional Invoice" required
- **Result**: Original £100 invoice preserved with £100 payment, additional £50 invoice created

#### Scenario E: Multiple Invoices Exist
- **Action**: Any booking total change
- **Expected**: "Create Additional Invoice" required (never void when multiple exist)
- **Result**: New additional invoice created for the difference

---

## Migration Notes

### Current vs. Required Logic

The current implementation in `src/server/booking-status.ts` partially implements this logic but may need adjustments to ensure:

1. **Type 2 customers** (Business without credit) follow the same rules as Normal customers
2. **Email restrictions** are properly enforced for Types 1, 2, and 3
3. **Type 4 customers** get immediate confirmation and unrestricted access

### Database Queries Required

```sql
-- Determine customer type
SELECT 
  c.id as customer_id,
  c.business_id,
  b.payment_terms,
  b.grouped_invoice
FROM customers c
LEFT JOIN businesses b ON c.business_id = b.id
WHERE c.id = ?
```

---

## Error Handling

### Common Error Scenarios

1. **Email without invoice** (Types 1, 2, 3)
   ```
   "Please create an invoice first before sending booking confirmation to this customer type."
   ```

2. **Missing business data**
   ```
   "Unable to determine customer business configuration"
   ```

3. **Invalid status transition**
   ```
   "Invalid booking status transition for this customer type"
   ```

---

## Security Considerations

- **Fail-safe approach**: If customer type cannot be determined, default to most restrictive rules (Type 1)
- **Audit logging**: Log all status changes with customer type and reason
- **Validation**: Always validate business configuration before applying special rules

---

*This document must be followed exactly as specified. Any deviations from this logic may result in incorrect billing, premature confirmations, or compliance issues.* 