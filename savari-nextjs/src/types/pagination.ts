

export type PaginationState = {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
};




export type CustomerQueryState = {
    // Pagination properties
    page: number;
    limit: number;
    total: number;
    totalPages: number;

    // Filter properties
    status: boolean;
    search: string;

    // Sorting properties
    sortBy?: "firstName" | "lastName" | "email" | "createdAt" | "updatedAt";
    sortOrder?: "asc" | "desc";

    // Optional filter properties
    businessId?: string;
};