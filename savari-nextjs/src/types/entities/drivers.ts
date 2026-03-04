// Define the Driver interface
export interface Driver {
    id: string;
    operatorId: string;
    firstName: string;
    lastName?: string;
    phoneNumber?: string;
    email: string;
    addressLine1?: string;
    addressLine2?: string;
    city?: string;
    postcode?: string;
    country?: string;
    status: 'Active' | 'Inactive';
    /**
     * Timestamp of the driver's most recent successful login.
     * May come back from the API as either a JavaScript Date object (server rendered) or an ISO-8601 string (JSON serialised).
     */
    lastLoginAt?: Date | string;
    createdAt?: Date;
    updatedAt?: Date;
    createdBy?: string;
    updatedBy?: string;
    pin?: string;

}

// Define the form values type
export interface DriverFormValues {
    firstName: string;
    lastName?: string;
    phoneNumber?: string;
    email: string;
    addressLine1?: string;
    addressLine2?: string;
    city?: string;
    postcode?: string;
    country?: string;
    status: 'Active' | 'Inactive';
    pin?: string;
    confirmPin?: string;
}
