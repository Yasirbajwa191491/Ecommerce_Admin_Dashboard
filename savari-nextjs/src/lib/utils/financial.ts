/**
 * Financial utility functions for precise decimal arithmetic
 * 
 * These functions work with cents (smallest currency unit) to avoid
 * floating-point precision issues common in financial calculations.
 */

/**
 * Convert a decimal amount to cents (multiply by 100 and round)
 */
export function toCents(amount: number): number {
    return Math.round(amount * 100);
}

/**
 * Convert cents back to decimal amount (divide by 100)
 */
export function fromCents(cents: number): number {
    return cents / 100;
}

/**
 * Add two decimal amounts with precision
 */
export function addMoney(a: number, b: number): number {
    return fromCents(toCents(a) + toCents(b));
}

/**
 * Subtract two decimal amounts with precision
 */
export function subtractMoney(a: number, b: number): number {
    return fromCents(toCents(a) - toCents(b));
}

/**
 * Multiply a decimal amount by a number with precision
 */
export function multiplyMoney(amount: number, multiplier: number): number {
    return fromCents(Math.round(toCents(amount) * multiplier));
}

/**
 * Calculate percentage of an amount with precision
 */
export function calculatePercentage(amount: number, percentage: number): number {
    return fromCents(Math.round(toCents(amount) * percentage / 100));
}

/**
 * Calculate VAT amount from base amount and VAT percentage
 */
export function calculateVAT(baseAmount: number, vatPercentage: number): number {
    return calculatePercentage(baseAmount, vatPercentage);
}

/**
 * Calculate total amount including VAT
 */
export function calculateTotalWithVAT(baseAmount: number, vatPercentage: number): number {
    const vatAmount = calculateVAT(baseAmount, vatPercentage);
    return addMoney(baseAmount, vatAmount);
}

/**
 * Format money amount to fixed decimal places (default 2)
 */
export function formatMoney(amount: number, decimalPlaces: number = 2): string {
    return amount.toFixed(decimalPlaces);
}

/**
 * Calculate invoice item totals with precision
 */
export function calculateInvoiceItemTotals(unitCost: number, quantity: number, vatPercentage: number) {
    const baseAmount = multiplyMoney(unitCost, quantity);
    const taxAmount = calculateVAT(baseAmount, vatPercentage);
    const totalAmount = addMoney(baseAmount, taxAmount);

    return {
        baseAmount,
        taxAmount,
        totalAmount,
    };
}

/**
 * Sum an array of monetary amounts with precision
 */
export function sumMoney(amounts: number[]): number {
    return fromCents(amounts.reduce((sum, amount) => sum + toCents(amount), 0));
}

