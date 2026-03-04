"use server";
import { eq } from 'drizzle-orm';
import { db } from '~/db/drizzle';
import { operator } from '~/db/schema/auth-schema';
import { DEFAULT_SETTINGS } from '~/lib/constants/operator-settings';
import { OperatorSettingsRepository } from '~/lib/repositories/operator-settings';
import { settingsSchema } from '~/lib/validations/operator-settings';
import { getCurrentOperatorIdForUser, getUserSessionOrThrow } from './services/require-user';

import z from 'zod';
import { deleteLogo } from './services/file-upload';

const MAX_LOGO_SIZE = 2 * 1024 * 1024; // 2MB
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/svg+xml'];

// export async function getOperatorSettings() {
//     const operatorId = await getCurrentOperatorIdForUser();
//     if (!operatorId) throw new Error('Unauthorized: No valid operator context');

//     const repository = new OperatorSettingsRepository();
//     const settings = await repository.findByOperatorId(operatorId);

//     return settings ?? {
//         companyName: '',
//         email: null,
//         phone: '',
//         vatNumber: null,
//         registrationNo: null,
//         address: '',
//         addressLine2: null,
//         country: '',
//         city: '',
//         postCode: '',
//         depositRequired: false,
//         depositPercentage: null,
//         depositFixedAmount: null,
//         depositType: null,
//         logoUrl: null
//     };
// }


export async function getOperatorSettings() {
    const operatorId = await getCurrentOperatorIdForUser();
    if (!operatorId) throw new Error('Unauthorized: No valid operator context');

    const repository = new OperatorSettingsRepository();
    const settings = await repository.findByOperatorId(operatorId);

    // Also get timezone from main operator table
    const operatorInfo = await db
        .select({ timeZone: operator.timeZone })
        .from(operator)
        .where(eq(operator.id, operatorId))
        .limit(1);

    const result = settings ?? DEFAULT_SETTINGS;

    // Add timezone to the settings
    if (operatorInfo.length > 0) {
        result.timeZone = operatorInfo[0].timeZone;
    }

    return result;
}


export async function getPublicOperatorSettings(operatorId: string) {
    if (!operatorId) throw new Error('Operator ID is required');

    const repository = new OperatorSettingsRepository();
    const settings = await repository.findByOperatorId(operatorId);

    return settings ?? DEFAULT_SETTINGS;
}

export async function updateOperatorSettings(formData: FormData) {
    const [operatorId, user] = await Promise.all([
        getCurrentOperatorIdForUser(),
        getUserSessionOrThrow()
    ]);

    if (!operatorId) throw new Error('Unauthorized: No valid operator context');

    const repository = new OperatorSettingsRepository();
    const logoUrl: string | null = null;

    try {
        const existingSettings = await repository.findByOperatorId(operatorId);

        const rawData = {
            companyName: formData.get('companyName') as string,
            email: formData.get('email') as string | null,
            salesEmail: formData.get('salesEmail') as string | null,
            bookingEmail: formData.get('bookingEmail') as string | null,
            accountsEmail: formData.get('accountsEmail') as string | null,
            phone: formData.get('phone') as string,
            vatNumber: formData.get('vatNumber') as string | null,
            registrationNo: formData.get('registrationNo') as string | null,
            address: formData.get('address') as string,
            addressLine2: formData.get('addressLine2') as string | null,
            country: formData.get('country') as string,
            city: formData.get('city') as string,
            postCode: formData.get('postCode') as string,
            depositRequired: formData.get('depositRequired') === 'on',
            depositPercentage: formData.get('depositPercentage')
                ? Number(formData.get('depositPercentage'))
                : null,
            depositFixedAmount: formData.get('depositFixedAmount')
                ? Number(formData.get('depositFixedAmount'))
                : null,
            depositType: formData.get('depositType') as 'Fixed' | 'Percentage' | null,

            // logoUrl: existingSettings?.logoUrl ?? null
            logoUrl: formData.get('logoUrl') as string | null,

            bankDetails: formData.get('bank_details') as string | null,
        };

        // const fileEntry = formData.get('logoUrl');
        // if (fileEntry && fileEntry instanceof File && fileEntry.size > 0) {
        //     logoUrl = await uploadLogo(fileEntry);
        //     rawData.logoUrl = logoUrl;
        // }

        const validatedData = settingsSchema.parse(rawData);

        const updateData = {
            companyName: validatedData.companyName,
            email: validatedData.email,
            salesEmail: validatedData.salesEmail,
            bookingEmail: validatedData.bookingEmail,
            accountsEmail: validatedData.accountsEmail,
            phone: validatedData.phone,
            vatNumber: validatedData.vatNumber,
            registrationNo: validatedData.registrationNo,
            address: validatedData.address,
            addressLine2: validatedData.addressLine2,
            country: validatedData.country,
            city: validatedData.city,
            postCode: validatedData.postCode,
            depositRequired: validatedData.depositRequired,
            depositPercentage: validatedData.depositPercentage,
            depositFixedAmount: validatedData.depositFixedAmount,
            depositType: validatedData.depositType,
            logoUrl: validatedData.logoUrl,
            bankDetails: validatedData.bankDetails,
            updatedBy: user.id,
            updatedAt: new Date()
        };

        const result = await repository.upsert(operatorId, user.id, updateData);

        return {
            success: true,
            data: {
                ...result,
            },
            error: null
        };
    } catch (error) {
        if (logoUrl) {
            await deleteLogo(logoUrl).catch(console.error);
        }

        let errorMessage = 'Failed to save settings';

        if (error instanceof z.ZodError) {
            errorMessage = error.errors.map(e => e.message).join(', ');
        } else if (error instanceof Error) {
            errorMessage = error.message;
        }

        return {
            success: false,
            error: errorMessage,
            data: null
        };
    }
}