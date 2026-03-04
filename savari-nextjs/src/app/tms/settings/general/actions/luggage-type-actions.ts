"use server";

import {
    createLuggageType,
    deleteLuggageType,
    getAllLuggageTypes,
    reorderLuggageTypes,
    updateLuggageType,
} from "~/server/luggage-type";
import { getCurrentOperatorIdForUser } from "~/server/services/require-user";

export async function fetchLuggageTypes() {
    const operatorId = await getCurrentOperatorIdForUser();
    return getAllLuggageTypes(operatorId ?? "");
}

export async function addLuggageType(name: string, description?: string) {
    const operatorId = await getCurrentOperatorIdForUser();
    return createLuggageType({
        operatorId: operatorId ?? "",
        name,
        description,
    });
}

export async function editLuggageType(
    id: string,
    updates: {
        name?: string;
        description?: string;
        position?: number;
        updatedAt?: string;
    }
) {
    const operatorId = await getCurrentOperatorIdForUser();
    return updateLuggageType(id, operatorId ?? "", updates);
}

export async function removeLuggageType(id: string) {
    const operatorId = await getCurrentOperatorIdForUser();
    return deleteLuggageType(id, operatorId ?? "");
}

export async function reorderLuggageTypeAction(orderedIds: string[]) {
    const operatorId = await getCurrentOperatorIdForUser();
    return reorderLuggageTypes(operatorId ?? "", orderedIds);
}
