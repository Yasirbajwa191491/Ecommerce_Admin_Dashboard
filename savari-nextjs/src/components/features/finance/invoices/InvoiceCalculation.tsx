import { useOperatorTimezone } from "~/hooks/queries/use-auth";
import { useOperatorSettings } from "~/hooks/queries/use-operator-settings";
import { toOperatorDisplay } from "~/lib/utils/dateTimeTZ";
import { addMoney, calculateVAT, multiplyMoney, sumMoney } from "~/lib/utils/financial";
import type { InvoiceCardData, InvoiceTableItem, InvoiceTotal, InvoiceTotalType } from "~/types/entities/invoices";

export type Payment = {
  date: Date;
  amount: number;
  modeOfPayment: string;
  paymentType: string;
  paymentDate?: string;
  notes?: string;
  status?: string;
};

/**
 * Custom hook for invoice calculation logic
 * @returns A function to calculate invoice totals
 */
export function InvoiceCalculation() {
  const { data: operatorSettings } = useOperatorSettings();
  const operatorTimeZone = useOperatorTimezone();

  /**
   * Calculate invoice totals based on items, payments and form data
   */
  const calculateTotals = (
    items: InvoiceTableItem[],
    payments: Payment[] = [],
    formData: Partial<InvoiceCardData>,
    backendDueAmount?: number,
    backendTotalAmount?: number, // Add parameter for total amount
    refunds: any[] = [] // Add refunds parameter
  ): InvoiceTotal[] => {
    // Calculate subtotal (sum of price * qty for all items)

    const subTotal = items.reduce((sum, item) => sum + multiplyMoney(item.price, item.qty), 0);

    // Group items by VAT percentage and calculate subtotals for each group
    const vatGroups: Record<number, { subtotal: number, vatAmount: number }> = {};

    items.forEach(item => {
      const itemSubtotal = multiplyMoney(item.price, item.qty);
      const vatPercent = item.vatPercent;

      if (!vatGroups[vatPercent]) {
        vatGroups[vatPercent] = { subtotal: 0, vatAmount: 0 };
      }

      vatGroups[vatPercent].subtotal = addMoney(vatGroups[vatPercent].subtotal, itemSubtotal);
      // Use proper VAT calculation instead of direct floating point arithmetic
      vatGroups[vatPercent].vatAmount = addMoney(vatGroups[vatPercent].vatAmount, calculateVAT(itemSubtotal, vatPercent));
    });

    // Calculate total amount (subtotal + all VAT amounts)
    const totalVatAmount = sumMoney(Object.values(vatGroups).map(group => group.vatAmount));
    const calculatedTotalAmount = addMoney(subTotal, totalVatAmount);

    // Use backend totalAmount if provided, otherwise use calculated amount
    const totalAmount = backendTotalAmount !== undefined
      ? backendTotalAmount / 100  // Convert from pence to pounds
      : calculatedTotalAmount;

    // Filter payments to only include successful payments (not refunds)
    const succeededPayments = payments.filter(payment =>
      payment.status === "succeeded" || payment.status === undefined
    );

    // Filter refunds from payments table (status = "refund")
    const paymentRefunds = payments.filter(payment => payment.status === "refund");

    // Calculate total paid amount from succeeded payments only
    // Payment amounts are now in display currency (already converted from cents)
    const totalPaid = sumMoney(succeededPayments.map(payment => payment.amount));

    // Calculate total refunded amount from both payment table refunds and separate refunds array
    // Refund amounts are now in display currency (already converted from cents)
    const totalRefunded = sumMoney([
      ...paymentRefunds.map(refund => refund.amount),
      ...refunds.map(refund => refund.amount)
    ]);

    // Calculate amount due (payments reduce it, refunds increase it)
    const calculatedAmountDue = totalAmount - totalPaid + totalRefunded;

    // Use backend dueAmount if provided, otherwise use calculated amount
    const amountDue = backendDueAmount !== undefined
      ? backendDueAmount / 100  // Convert from pence to pounds
      : calculatedAmountDue;

    const totals: InvoiceTotal[] = [
      { label: "Sub Total", amount: subTotal, type: "normal" as InvoiceTotalType },
    ];

    // Add VAT breakdown lines
    Object.entries(vatGroups).forEach(([vatPercent, { vatAmount }]) => {
      if (parseFloat(vatPercent) > 0 && vatAmount > 0) {
        totals.push({
          label: `VAT (${vatPercent}%)`,
          amount: vatAmount,
          type: "vat" as InvoiceTotalType
        });
      }
    });

    // Add total
    totals.push({ label: "Total", amount: totalAmount, type: "total" as InvoiceTotalType });

    // Handle deposit based on operator settings
    let depositAmount = 0;
    if (operatorSettings?.depositPercentage) {
      depositAmount = multiplyMoney(totalAmount, Number(operatorSettings.depositPercentage) / 100);
    } else if (operatorSettings?.depositFixedAmount) {
      depositAmount = parseFloat(operatorSettings.depositFixedAmount);
    }

    // Calculate balance due (using same conversion as above for consistency)
    const totalPaidForBalance = totalPaid;
    let remainingDepositAmount = 0;

    // STEP 1: Add Deposit Required (if applicable) - RIGHT after Total
    if (formData.depositRequired && depositAmount > 0) {
      totals.push({
        label: "Deposit Required",
        amount: depositAmount,
        type: "normal" as InvoiceTotalType
      });
    }

    // STEP 2: Add ALL payment lines - AFTER deposit required
    succeededPayments.forEach((payment, index) => {
      totals.push({
        label: `Less: ${payment.modeOfPayment} Payment`,
        amount: payment.amount, // Convert from pence to pounds
        type: "payment" as InvoiceTotalType,
        notes: payment.notes,
        modeOfPayment: payment.modeOfPayment,
        paymentDate: toOperatorDisplay(payment.date, operatorTimeZone, "EEEE, dd MMMM yyyy")
      });
    });

    // STEP 2.5: Add ALL refund lines - AFTER payments
    refunds.forEach((refund, index) => {
      totals.push({
        label: `Add: ${refund.modeOfPayment} Refund`,
        amount: refund.amount, // Convert from pence to pounds
        type: "refund" as InvoiceTotalType,
        notes: refund.notes,
        reason: refund.reason,
        modeOfPayment: refund.modeOfPayment,
        paymentDate: toOperatorDisplay(refund.date, operatorTimeZone, "EEEE, dd MMMM yyyy")
      });
    });

    // STEP 3: Add Deposit Due (if applicable) - AFTER all payments
    if (formData.depositRequired && depositAmount > 0) {
      remainingDepositAmount = depositAmount - totalPaidForBalance;
      if (remainingDepositAmount > 0) {
        totals.push({
          label: "Deposit Due",
          amount: remainingDepositAmount,
          type: "deposit-due" as InvoiceTotalType
        });
      }
    }

    // STEP 4: Add Outstanding Amount or Overpaid Amount - FINAL line
    if (amountDue > 0) {
      totals.push({
        label: "Outstanding Amount",
        amount: amountDue,
        type: "outstanding" as InvoiceTotalType
      });
    } else if (amountDue < 0) {
      totals.push({
        label: "Overpaid Amount",
        amount: Math.abs(amountDue), // Show as positive amount
        type: "overpaid" as InvoiceTotalType
      });
    }

    return totals;
  };

  return { calculateTotals };
}