"use client";

import { useQuery } from "@tanstack/react-query";
import { getAllBusinesses } from "~/server/business";
import { getAllCustomers } from "~/server/customers";
import { getAllDrivers } from "~/server/drivers";
import { getClientVehiclesData } from "~/server/vehicles";

// Optimized hooks for dashboard stats - use simple getAll functions for better performance

export function useDashboardBusinesses() {
    return useQuery({
        queryKey: ["dashboard", "businesses"],
        queryFn: async () => {
            try {
                const businesses = await getAllBusinesses();
                return businesses || [];
            } catch (error) {
                throw error;
            }
        },
        staleTime: 1000 * 30, // 30 seconds
        gcTime: 1000 * 60 * 5, // 5 minutes
        retry: (failureCount, error) => {
            // Don't retry on auth/operator context errors
            if (error instanceof Error) {
                const errorMessage = error.message.toLowerCase();
                if (errorMessage.includes('unauthorized') ||
                    errorMessage.includes('operator') ||
                    errorMessage.includes('authentication')) {
                    return false;
                }
            }
            return failureCount < 2;
        },
        refetchOnWindowFocus: false,
        refetchOnMount: true,
    });
}

export function useDashboardCustomers() {
    return useQuery({
        queryKey: ["dashboard", "customers"],
        queryFn: async () => {
            try {
                const customers = await getAllCustomers();
                return customers || [];
            } catch (error) {
                throw error;
            }
        },
        staleTime: 1000 * 30, // 30 seconds
        gcTime: 1000 * 60 * 5, // 5 minutes
        retry: (failureCount, error) => {
            // Don't retry on auth/operator context errors
            if (error instanceof Error) {
                const errorMessage = error.message.toLowerCase();
                if (errorMessage.includes('unauthorized') ||
                    errorMessage.includes('operator') ||
                    errorMessage.includes('authentication')) {
                    return false;
                }
            }
            return failureCount < 2;
        },
        refetchOnWindowFocus: false,
        refetchOnMount: true,
    });
}

export function useDashboardDrivers() {
    return useQuery({
        queryKey: ["dashboard", "drivers"],
        queryFn: async () => {
            try {
                const drivers = await getAllDrivers();
                return drivers || [];
            } catch (error) {
                throw error;
            }
        },
        staleTime: 1000 * 30, // 30 seconds
        gcTime: 1000 * 60 * 5, // 5 minutes
        retry: (failureCount, error) => {
            // Don't retry on auth/operator context errors
            if (error instanceof Error) {
                const errorMessage = error.message.toLowerCase();
                if (errorMessage.includes('unauthorized') ||
                    errorMessage.includes('operator') ||
                    errorMessage.includes('authentication')) {
                    return false;
                }
            }
            return failureCount < 2;
        },
        refetchOnWindowFocus: false,
        refetchOnMount: true,
    });
}

export function useDashboardVehicles() {
    return useQuery({
        queryKey: ["dashboard", "vehicles"],
        queryFn: async () => {
            try {
                const vehicles = await getClientVehiclesData();
                return vehicles?.data || [];
            } catch (error) {
                throw error;
            }
        },
        staleTime: 1000 * 30, // 30 seconds
        gcTime: 1000 * 60 * 5, // 5 minutes
        retry: (failureCount, error) => {
            // Don't retry on auth/operator context errors
            if (error instanceof Error) {
                const errorMessage = error.message.toLowerCase();
                if (errorMessage.includes('unauthorized') ||
                    errorMessage.includes('operator') ||
                    errorMessage.includes('authentication')) {
                    return false;
                }
            }
            return failureCount < 2;
        },
        refetchOnWindowFocus: false,
        refetchOnMount: true,
    });
} 