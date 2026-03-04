import type { Customer } from "~/lib/types/customer";
import type { QuoteSummary } from "~/lib/types/job";
import type { Business } from "~/types/business";
import type { CompanyInfoType } from "~/types/forms/business-profile";

export const COMPANY_PROFILE_DATA: CompanyInfoType = {
    logo: "",
    email: "",
    salesEmail: "",
    bookingEmail: "",
    accountsEmail: "",
    company_name: "",
    phone: "",
    vat_number: "",
    registration_no: "",
    address: "",
    address_line2: "",
    country: "",
    city: "",
    post_code: "",
    deposit_required: false,
    deposit_type: "percentage",
    deposit_percentage: 0,
    deposit_fixed_amount: 0,
    // country2: "",
    // timezone: "",
    // currency: ""
    bank_details: ''

}

export const COUNTRIES = [
    { code: "US", name: "United States" },
    { code: "GB", name: "United Kingdom" },
    { code: "CA", name: "Canada" },
    { code: "AU", name: "Australia" },
    { code: "DE", name: "Germany" },
    { code: "FR", name: "France" },
    { code: "JP", name: "Japan" },
]

export const TIMEZONES = [
    { value: "UTC", label: "UTC" },
    { value: "EST", label: "Eastern Standard Time (EST)" },
    { value: "PST", label: "Pacific Standard Time (PST)" },
    { value: "GMT", label: "Greenwich Mean Time (GMT)" },
    { value: "CET", label: "Central European Time (CET)" },
]

export const CURRENCIES = [
    { code: "USD", name: "US Dollar" },
    { code: "EUR", name: "Euro" },
    { code: "GBP", name: "British Pound" },
    { code: "JPY", name: "Japanese Yen" },
    { code: "AUD", name: "Australian Dollar" },
]


export const generateBusinessSkeletonData = (): Business[] => {
    return Array(10).fill({}).map(() => ({
        id: Math.random().toString(),
        operatorId: '',
        name: '',
        phone: '',
        email: '',
        addressLine1: '',
        addressLine2: null,
        city: null,
        postcode: null,
        country: '',
        paymentTerms: false,
        status: true,
        quotes: 0,
        invoices: 0,
        bookings: 0,
        customers: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
        createdBy: '',
        updatedBy: ''
    } as Business));
};



export const generateCustomerSkeletonData = (): Customer[] => {
    return Array(10).fill({}).map(() => ({
        id: Math.random().toString(),
        firstName: '',
        lastName: '',
        phone: '',
        email: '',
        quotes: 0,
        invoices: 0,
        bookings: 0,
        businessId: '',
        status: true,
        addressLine1: '',
        addressLine2: '',
        city: '',
        postcode: '',
        country: ''
    } as Customer));
};


export function generateQuoteSkeletonData(count = 10): QuoteSummary[] {
    return Array.from({ length: count }, (_, i) => ({
        id: `skeleton-${i}`,
        quoteNumber: `SK-${1000 + i}`,
        customerName: "Loading...",
        amount: 0,
        status: "new",
        createdAt: new Date().toISOString(),
        journeyType: "Loading...",
        collection: "Loading...",
        destination: "Loading...",
    }));
}


export const generateInvoiceSkeletonData = () => {
    return Array(10).fill({
        invoiceNumber: null,
        createdAt: null,
        dueDate: null,
        customer: null,
        purchaseOrderNumber: null,
        paidAmount: null,
        dueAmount: null,
        status: null,
    });
};




export const currencySymbols: Record<string, string> = {
    'GBP': '£',
    'EUR': '€',
    'USD': '$',
    'AED': 'د.إ',
    'AUD': 'A$',
    'CAD': 'C$',
    'CHF': 'CHF',
    'CNY': '¥',
    'JPY': '¥',
    'SGD': 'S$',
    'gbp': '£',
    'eur': '€',
    'usd': '$',
    'aed': 'د.إ',
    'aud': 'A$',
    'cad': 'C$',
    'chf': 'CHF',
    'cny': '¥',
    'jpy': '¥',
    'sgd': 'S$'
};

