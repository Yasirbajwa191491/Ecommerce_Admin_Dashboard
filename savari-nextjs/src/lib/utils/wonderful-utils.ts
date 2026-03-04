// === Wonderful Payment Utilities ===

/**
 * Check if Wonderful is suitable for a given amount
 * @param amount Amount in pence
 * @returns Object with suitability status and reason if not suitable
 */
export function isWonderfulSuitableForAmount(amount: number): { suitable: boolean; reason?: string } {
    const amountInPence = amount;
    const minAmountPence = 5; // £0.05 minimum (5 pence)
    const maxAmountPence = 5000000; // £50,000 maximum (5,000,000 pence)

    if (amountInPence < minAmountPence) {
        return {
            suitable: false,
            reason: `Amount £${(amountInPence / 100).toFixed(2)} is below Wonderful's minimum of £${(minAmountPence / 100).toFixed(2)}`
        };
    }

    if (amountInPence > maxAmountPence) {
        return {
            suitable: false,
            reason: `Amount £${(amountInPence / 100).toFixed(2)} exceeds Wonderful's maximum of £${(maxAmountPence / 100).toFixed(2)}`
        };
    }

    return { suitable: true };
}

/**
 * Get Wonderful payment limits
 * @returns Object with minimum and maximum amounts in pence and GBP
 */
export function getWonderfulPaymentLimits() {
    return {
        minAmountPence: 5,
        maxAmountPence: 5000000,
        minAmountGBP: "£0.05",
        maxAmountGBP: "£50,000.00"
    };
} 