import type { SettingsData } from '~/lib/validations/operator-settings';

export type UpdateOperatorSettingsResult = {
    success: boolean;
    data: SettingsData | null;
    error?: string;
    validationErrors?: Record<string, string>;
}; 