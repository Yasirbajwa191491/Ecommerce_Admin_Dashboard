/**
 * Currency formatting utilities for operator-specific display
 */

export interface CurrencyFormatOptions {
    currency?: string;
    locale?: string;
    minimumFractionDigits?: number;
    maximumFractionDigits?: number;
}

/**
 * Format a number as currency using operator settings
 * 
 * @param amount - The numeric amount to format
 * @param currency - Currency code (e.g., 'USD', 'GBP', 'EUR')
 * @param locale - Locale for formatting (e.g., 'en-US', 'en-GB')
 * @param options - Additional formatting options
 * @returns Formatted currency string
 */
export function formatCurrency(
  amount: number | string,
  currency: string = 'USD',
  locale: string = 'en-US',
  options: Omit<CurrencyFormatOptions, 'currency' | 'locale'> = {}
): string {
  const numericAmount = typeof amount === 'string' ? parseFloat(amount) : amount;
  
  if (isNaN(numericAmount)) {
    return '0';
  }

  // Default to USD if currency is empty or invalid
  const safeCurrency = currency && currency.trim() !== '' ? currency : 'USD';
  const safeLocale = locale && locale.trim() !== '' ? locale : 'en-US';

  try {
    return new Intl.NumberFormat(safeLocale, {
      style: 'currency',
      currency: safeCurrency,
      minimumFractionDigits: options.minimumFractionDigits ?? 2,
      maximumFractionDigits: options.maximumFractionDigits ?? 2,
      ...options
    }).format(numericAmount);
  } catch (error) {
    // Fallback formatting if currency/locale is not supported
    return `${safeCurrency} ${numericAmount.toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })}`;
  }
}

/**
 * Format a number as currency with compact notation for large amounts
 * 
 * @param amount - The numeric amount to format
 * @param currency - Currency code
 * @param locale - Locale for formatting
 * @returns Formatted currency string with compact notation (e.g., $1.2K, $1.5M)
 */
export function formatCompactCurrency(
    amount: number | string,
    currency: string = 'USD',
    locale: string = 'en-US'
): string {
    const numericAmount = typeof amount === 'string' ? parseFloat(amount) : amount;

    if (isNaN(numericAmount)) {
        return '0';
    }

    try {
        return new Intl.NumberFormat(locale, {
            style: 'currency',
            currency: currency,
            notation: 'compact',
            compactDisplay: 'short'
        }).format(numericAmount);
    } catch (error) {
        // Fallback to regular formatting
        return formatCurrency(numericAmount, currency, locale);
    }
}

/**
 * Get currency symbol from currency code
 * 
 * @param currency - Currency code (e.g., 'USD', 'GBP')
 * @param locale - Locale for symbol format
 * @returns Currency symbol (e.g., '$', '£')
 */
export function getCurrencySymbol(
    currency: string = 'USD',
    locale: string = 'en-US'
): string {
    try {
        return new Intl.NumberFormat(locale, {
            style: 'currency',
            currency: currency,
            minimumFractionDigits: 0,
            maximumFractionDigits: 0
        }).format(0).replace(/\d/g, '').trim();
    } catch (error) {
        // Fallback currency symbols
        const symbolMap: Record<string, string> = {
            'USD': '$',
            'GBP': '£',
            'EUR': '€',
            'JPY': '¥',
            'CAD': 'C$',
            'AUD': 'A$',
            'CHF': 'CHF',
            'CNY': '¥',
            'INR': '₹'
        };
        return symbolMap[currency.toUpperCase()] || currency;
    }
} 