// Shared sorting types used across different entities

export type SortDirection = 'asc' | 'desc';

export interface BaseSort<T extends string> {
    key: T;
    direction: SortDirection;
} 