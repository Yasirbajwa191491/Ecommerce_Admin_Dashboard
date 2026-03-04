# Invoice Payment Email Integration

## 📧 **Smart Invoice Payment Links with Payment Status Checking**

### **Available Shortcode**

- `{invoice_payment_url}` - Generates a clickable payment link **only** for invoices with outstanding payments

### **How it Works**

1. **Email Template Setup**: When sending an invoice email via `/tms/email?type=invoice&id=8`, you can use the `{invoice_payment_url}` shortcode in your email content.

2. **Smart Payment Detection**: The system automatically checks:
   - ✅ **Invoice Status**: Only shows links for "Unpaid" or "Part Paid" invoices
   - ✅ **Due Amount**: Only shows links when `dueAmount > 0`
   - ❌ **Paid Invoices**: No payment link for "Paid", "Overpaid", or "Voided" invoices

3. **Automatic Link Generation**: For qualifying invoices, the system will:
   - Hash the invoice ID using the secure `encodeId()` function
   - Generate a payment URL: `https://yourdomain.com/customer/payment/{operatorId}/{hashedInvoiceId}`
   - Convert it to a clickable link with text "Pay Invoice Online"

4. **Security**: The invoice ID is hashed, so customers can't access other invoices by changing the URL.

### **Payment Status Logic**

| Invoice Status | Due Amount | Payment Link Shown |
| -------------- | ---------- | ------------------ |
| **Unpaid**     | > £0       | ✅ **YES**         |
| **Part Paid**  | > £0       | ✅ **YES**         |
| **Paid**       | £0         | ❌ **NO**          |
| **Overpaid**   | < £0       | ❌ **NO**          |
| **Voided**     | Any        | ❌ **NO**          |

### **Example Usage**

**In your invoice email template:**

```html
<p>Dear {customer_first_name},</p>

<p>Your invoice #{job_id} is ready for payment.</p>

<p>To pay your invoice online, please click the link below:</p>
<p>{invoice_payment_url}</p>

<p>Thank you for your business!</p>
```

### **Generated Output Examples**

**For UNPAID Invoice (£150.00 due):**

```html
<p>Dear John,</p>
<p>Your invoice #INV-123 is ready for payment.</p>
<p>To pay your invoice online, please click the link below:</p>
<p>
  <a
    href="https://yourdomain.com/customer/payment/op_123/xk2d9LmW"
    target="_blank"
    rel="noopener noreferrer"
    >Pay Invoice Online</a
  >
</p>
<p>Thank you for your business!</p>
```

**For PAID Invoice (£0.00 due):**

```html
<p>Dear John,</p>
<p>Your invoice #INV-123 is ready for payment.</p>
<p>To pay your invoice online, please click the link below:</p>
<p></p>
<!-- No payment link shown -->
<p>Thank you for your business!</p>
```

### **Features**

✅ **Smart Payment Detection**: Only shows links when payment is actually needed
✅ **Multiple Status Checks**: Validates both status and due amount
✅ **Invoice Type Only**: The payment link only appears when `type=invoice`
✅ **Secure Hashing**: Invoice IDs are encoded using Hashids for security
✅ **Clickable Link**: Automatically formatted as a clickable link
✅ **External Target**: Opens in new tab for better UX
✅ **Graceful Fallback**: Returns empty string when no payment is needed

### **Integration Points**

- **Email Page**: `/src/app/tms/email/page.tsx` - Handles shortcode replacement with payment checking
- **Invoice Hook**: `/src/hooks/queries/use-invoices.ts` - Fetches invoice payment status
- **Payment Page**: `/src/app/customer/payment/[operatorId]/[invoice]/page.tsx` - Processes payments
- **ID Hashing**: `/src/lib/utils/idHasher.ts` - Secures invoice IDs

### **Available Payment Methods**

The payment page supports:

- **Stripe**: Credit/debit card payments
- **Wonderful**: Bank transfer payments (real integration)

### **Testing Different Invoice Statuses**

To test the feature with different invoice statuses:

1. **Unpaid Invoice**: Navigate to `/tms/email?type=invoice&id=8` (with unpaid invoice)
   - ✅ Payment link will appear

2. **Paid Invoice**: Navigate to `/tms/email?type=invoice&id=9` (with fully paid invoice)
   - ❌ No payment link will appear

3. **Part Paid Invoice**: Navigate to `/tms/email?type=invoice&id=10` (with partial payment)
   - ✅ Payment link will appear

The system intelligently detects the invoice payment status and only shows the payment link when it's actually needed!
