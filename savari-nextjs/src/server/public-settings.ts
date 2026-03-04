"use server"

import { DEFAULT_SETTINGS } from '~/lib/constants/operator-settings';
import { OperatorSettingsRepository } from '~/lib/repositories/operator-settings';

export async function getPublicOperatorSettings(operatorId: string) {
    if (!operatorId) throw new Error('Operator ID is required');

    const repository = new OperatorSettingsRepository();
    const settings = await repository.findByOperatorId(operatorId);

    return settings ?? DEFAULT_SETTINGS;
}