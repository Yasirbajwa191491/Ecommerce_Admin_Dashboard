
export type CompanyInfoType = {
    logo: string
    email: string;
    salesEmail?: string;
    bookingEmail?: string;
    accountsEmail?: string;
    company_name: string
    phone: string
    vat_number: string
    registration_no: string
    address: string,
    address_line2: string,
    country: string
    city: string
    post_code: string
    deposit_required: boolean;
    deposit_type?: "percentage" | "fixed";
    deposit_percentage: number;
    deposit_fixed_amount?: number;
    // country2: string,
    // timezone: string,
    // currency: string

    website: string;

    // Bank Details
    bank_details: string;
}

export type DepositConfigType = {
    deposit_required: boolean;
    deposit_type?: "percentage" | "fixed";
    deposit_percentage: number;
    deposit_fixed_amount?: number;
}


export type FormErrors = {
    company_name?: string;
    logo?: string;
    email?: string;
    salesEmail?: string;
    phone?: string;
    vat_number?: string;
    registration_no?: string;
    address?: string;
    address_line2?: string;
    country?: string;
    city?: string;
    post_code?: string;
    deposit_required?: string;
    deposit_type?: string;
    deposit_percentage?: string;  // Changed from required to optional
    deposit_fixed_amount?: string; // Changed from required to optional

    website: string;
    bank_details?: string;

    general?: string;
};



export type OperatorSettings = {
    id?: string;
    operatorId?: string;
    userId?: string | null;
    logoUrl?: string | null;
    companyName?: string;
    email?: string | null;
    salesEmail?: string | null;
    bookingEmail?: string | null;
    accountsEmail?: string | null;
    phone?: string;
    vatNumber?: string | null;
    registrationNo?: string | null;
    address?: string | null;
    addressLine2?: string | null;
    country?: string | null;
    city?: string | null;
    postCode?: string | null;
    depositRequired?: boolean | null;
    depositType?: string | null;
    depositPercentage?: number | null;
    depositFixedAmount?: number | string | null;
    website: string | null;
    bankDetails?: string | null;
    updatedBy?: string;
};