import { NextRequest, NextResponse } from 'next/server';
import { withApiWrapper } from '~/lib/utils/api-wrapper';
import { getJobById } from '~/server/jobs';
import { getOperatorSettings } from '~/server/operator_settings';
import { getCurrentOperatorIdForUser } from '~/server/services/require-user';

export const GET = withApiWrapper(async (request: NextRequest, context) => {
    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type') || 'booking';
    const id = searchParams.get('id') || '40';

    const debugInfo = {
        timestamp: new Date().toISOString(),
        environment: process.env.NODE_ENV,
        input: { type, id },
        operatorIdFromContext: context.operatorId,
        operatorIdFromFunction: null as string | null,
        jobResult: null as any,
        operatorSettings: null as any,
        errors: [] as string[]
    };

    try {
        // Test direct operator ID retrieval
        debugInfo.operatorIdFromFunction = await getCurrentOperatorIdForUser();

        if (!debugInfo.operatorIdFromFunction) {
            debugInfo.errors.push('getCurrentOperatorIdForUser returned null');
        }

        // Test job retrieval
        try {
            const jobResult = await getJobById(parseInt(id));
            debugInfo.jobResult = {
                success: jobResult?.success,
                hasData: !!jobResult?.data,
                jobId: jobResult?.data?.id,
                customerId: jobResult?.data?.customerId,
                customerName: jobResult?.data?.customer ? `${jobResult.data.customer.firstName} ${jobResult.data.customer.lastName}` : null,
                totalPrice: jobResult?.data?.totalPrice,
                journeysCount: Array.isArray(jobResult?.data?.journeys) ? jobResult.data.journeys.length : 0,
                error: jobResult?.success === false ? jobResult.error : null
            };
        } catch (error) {
            debugInfo.errors.push(`Job retrieval error: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }

        // Test operator settings retrieval
        try {
            const operatorSettings = await getOperatorSettings();
            debugInfo.operatorSettings = {
                hasSettings: !!operatorSettings,
                companyName: operatorSettings?.companyName,
                logoUrl: operatorSettings?.logoUrl
            };
        } catch (error) {
            debugInfo.errors.push(`Operator settings error: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }

    } catch (error) {
        debugInfo.errors.push(`Main execution error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }

    return NextResponse.json(debugInfo, {
        status: 200,
        headers: {
            'Content-Type': 'application/json',
        },
    });
}, { requireAuth: true, allowedMethods: ['GET'] }); 