import { eq } from 'drizzle-orm';
import { NextRequest, NextResponse } from 'next/server';
import { db } from '~/db/drizzle';
import { businesses } from '~/db/schema/business-schema';
import { journey as journeyType } from '~/db/schema/journey-type-schema';
import { luggageType } from '~/db/schema/luggage-type-schema';
import { vehicleClasses } from '~/db/schema/vehicle-classes-schema';
import { vehicleType } from '~/db/schema/vehicle-type-schema';
import { generateInvoicePDF, generateQuotePDF } from '~/lib/pdf/puppeteer-service';
import { withApiWrapper } from '~/lib/utils/api-wrapper';
import { getInvoiceById } from '~/server/invoices';
import { getJobById } from '~/server/jobs';
import { getOperatorSettings } from '~/server/operator_settings';

// Type aliases for database entities to replace 'any' types
type Movement = { id: number;[key: string]: unknown };
type Journey = { movements?: Movement[];[key: string]: unknown };

// Helper functions to fetch names by ID
async function getVehicleClassName(id: string | null): Promise<string | null> {
    if (!id) return null;
    try {
        const result = await db
            .select({ name: vehicleClasses.name })
            .from(vehicleClasses)
            .where(eq(vehicleClasses.id, id))
            .limit(1);
        return result[0]?.name || null;
    } catch {
        return null;
    }
}

async function getJourneyTypeName(id: string | null): Promise<string | null> {
    if (!id) return null;
    try {
        const result = await db
            .select({ name: journeyType.name })
            .from(journeyType)
            .where(eq(journeyType.id, id))
            .limit(1);
        return result[0]?.name || null;
    } catch {
        return null;
    }
}

async function getLuggageTypeName(id: string | null): Promise<string | null> {
    if (!id) return null;
    try {
        const result = await db
            .select({ name: luggageType.name })
            .from(luggageType)
            .where(eq(luggageType.id, id))
            .limit(1);
        return result[0]?.name || null;
    } catch {
        return null;
    }
}

async function getVehicleTypeName(id: string | null): Promise<string | null> {
    if (!id) return null;
    try {
        const result = await db
            .select({ name: vehicleType.name })
            .from(vehicleType)
            .where(eq(vehicleType.id, id))
            .limit(1);
        return result[0]?.name || null;
    } catch {
        return null;
    }
}

async function getBusinessData(businessId: string | null): Promise<any | null> {
    if (!businessId) return null;
    try {
        const result = await db
            .select({
                id: businesses.id,
                name: businesses.name,
                email: businesses.email,
                phone: businesses.phone,
                addressLine1: businesses.addressLine1,
                addressLine2: businesses.addressLine2,
                city: businesses.city,
                postcode: businesses.postcode,
                country: businesses.country,
            })
            .from(businesses)
            .where(eq(businesses.id, businessId))
            .limit(1);

        return result[0] || null;
    } catch {
        return null;
    }
}

// Shared PDF generation logic
async function generatePDFHandler(type: string, id: string) {
    console.log('🔍 PDF Generation Debug - Input:', { type, id });

    if (!type || !id) {
        return NextResponse.json(
            { error: 'Missing required parameters: type and id' },
            { status: 400 }
        );
    }

    if (!['quote', 'booking', 'invoice', 'work-ticket'].includes(type)) {
        return NextResponse.json(
            { error: 'Invalid type. Must be quote, booking, invoice, or work-ticket' },
            { status: 400 }
        );
    }

    let pdfBuffer: Buffer;

    if (type === 'work-ticket') {
        // Handle work ticket PDF generation
        // For work tickets, the id should be in format "job-{jobId}-movement-{movementId}"
        const idParts = id.split('-');
        if (idParts.length !== 4 || idParts[0] !== 'job' || idParts[2] !== 'movement') {
            return NextResponse.json(
                { error: 'Invalid work ticket ID format. Expected: job-{jobId}-movement-{movementId}' },
                { status: 400 }
            );
        }

        const jobId = parseInt(idParts[1]);
        const movementId = parseInt(idParts[3]);

        // Validate parsed IDs
        if (isNaN(jobId) || isNaN(movementId) || jobId <= 0 || movementId <= 0) {
            return NextResponse.json(
                { error: 'Invalid job ID or movement ID. Must be positive integers.' },
                { status: 400 }
            );
        }

        // Get job data which includes all movements and journeys
        const jobResult = await getJobById(jobId);
        console.log('🔍 Job Result for Work Ticket:', {
            success: jobResult?.success,
            hasData: !!jobResult?.data,
            jobId: jobResult?.data?.id,
            customerName: jobResult?.data?.customer ? `${jobResult.data.customer.firstName} ${jobResult.data.customer.lastName}` : 'No customer',
            journeysCount: Array.isArray(jobResult?.data?.journeys) ? jobResult.data.journeys.length : 0
        });

        if (!jobResult || !jobResult.success || !jobResult.data) {
            return NextResponse.json(
                { error: 'Job not found' },
                { status: 404 }
            );
        }

        // Find the specific movement and its journey
        let movementData = null;
        let journeyData = null;

        for (const journey of jobResult.data.journeys || []) {
            const movement = journey.movements?.find((mov: Movement) => mov.id === movementId);
            if (movement) {
                movementData = movement;
                journeyData = journey;
                break;
            }
        }

        if (!movementData || !journeyData) {
            return NextResponse.json(
                { error: 'Movement not found in job' },
                { status: 404 }
            );
        }

        const operatorSettings = await getOperatorSettings();
        if (!operatorSettings) {
            return NextResponse.json(
                { error: 'Operator settings not found' },
                { status: 404 }
            );
        }

        const { generateWorkTicketPDF } = await import('~/lib/pdf/puppeteer-service');
        pdfBuffer = await generateWorkTicketPDF({
            movement: movementData,
            job: jobResult.data,
            journey: journeyData,
            operatorData: operatorSettings,
        });
    } else if (type === 'invoice') {
        // Handle invoice PDF generation
        const invoiceData = await getInvoiceById(parseInt(id));
        console.log('🔍 Invoice Result:', {
            hasData: !!invoiceData,
            invoiceId: invoiceData?.id,
            hasItems: !!invoiceData?.items?.length
        });

        if (!invoiceData || !invoiceData.id) {
            return NextResponse.json(
                { error: 'Invoice not found' },
                { status: 404 }
            );
        }

        const operatorSettings = await getOperatorSettings();
        console.log('🔍 Operator Settings Result:', {
            hasSettings: !!operatorSettings,
            companyName: operatorSettings?.companyName
        });

        if (!operatorSettings) {
            return NextResponse.json(
                { error: 'Operator settings not found' },
                { status: 404 }
            );
        }

        pdfBuffer = await generateInvoicePDF({
            invoice: invoiceData,
            operatorData: operatorSettings,
        });
    } else {
        // Handle quote/booking PDF generation
        const jobResult = await getJobById(parseInt(id));
        console.log('🔍 Job Result:', {
            success: jobResult?.success,
            hasData: !!jobResult?.data,
            jobId: jobResult?.data?.id,
            customerName: jobResult?.data?.customer ? `${jobResult.data.customer.firstName} ${jobResult.data.customer.lastName}` : 'No customer',
            journeysCount: Array.isArray(jobResult?.data?.journeys) ? jobResult.data.journeys.length : 0
        });

        if (!jobResult || !jobResult.success || !jobResult.data) {
            return NextResponse.json(
                { error: 'Job not found' },
                { status: 404 }
            );
        }

        const operatorSettings = await getOperatorSettings();
        console.log('🔍 Operator Settings Result:', {
            hasSettings: !!operatorSettings,
            companyName: operatorSettings?.companyName,
            logoUrl: operatorSettings?.logoUrl
        });

        if (!operatorSettings) {
            return NextResponse.json(
                { error: 'Operator settings not found' },
                { status: 404 }
            );
        }

        // Fetch service detail names
        const [vehicleClassName, journeyTypeName, luggageTypeName] = await Promise.all([
            getVehicleClassName(jobResult.data.vehicleClassId),
            getJourneyTypeName(jobResult.data.journeyTypeId),
            getLuggageTypeName(jobResult.data.luggageId),
        ]);

        console.log('🔍 Service Details:', {
            vehicleClassName,
            journeyTypeName,
            luggageTypeName,
            originalIds: {
                vehicleClassId: jobResult.data.vehicleClassId,
                journeyTypeId: jobResult.data.journeyTypeId,
                luggageId: jobResult.data.luggageId
            }
        });

        // Extract all vehicle type IDs from movements across all journeys
        const vehicleTypeIds = new Set<string>();
        jobResult.data.journeys?.forEach((journey: Journey) => {
            journey.movements?.forEach((movement: Movement) => {
                if (movement.vehicleTypeId) {
                    vehicleTypeIds.add(movement.vehicleTypeId);
                }
            });
        });

        // Fetch all vehicle type names
        const vehicleTypeNames = new Map<string, string>();
        if (vehicleTypeIds.size > 0) {
            await Promise.all(
                Array.from(vehicleTypeIds).map(async (id) => {
                    const name = await getVehicleTypeName(id);
                    if (name) {
                        vehicleTypeNames.set(id, name);
                    }
                })
            );
        }

        console.log('🔍 Vehicle Types:', Object.fromEntries(vehicleTypeNames));

        // Fetch business data if customer has a businessId
        const businessData = jobResult.data.customer?.businessId
            ? await getBusinessData(jobResult.data.customer.businessId)
            : null;

        console.log('🔍 Business Data:', {
            businessId: jobResult.data.customer?.businessId,
            businessName: businessData?.name || 'N/A'
        });

        // Enhance job data with service detail names, vehicle type names for movements, and business data
        const enhancedJobData = {
            ...jobResult.data,
            vehicleClassName,
            journeyTypeName,
            luggageTypeName,
            customer: {
                ...jobResult.data.customer,
                business: businessData,
                businessName: businessData?.name,
            },
            journeys: jobResult.data.journeys?.map((journey: Journey) => ({
                ...journey,
                movements: journey.movements?.map((movement: Movement) => ({
                    ...movement,
                    vehicleType: movement.vehicleTypeId
                        ? {
                            id: movement.vehicleTypeId,
                            name: vehicleTypeNames.get(movement.vehicleTypeId) || 'Standard Vehicle'
                        }
                        : { id: null, name: 'Standard Vehicle' }
                }))
            }))
        };

        console.log('🔍 Enhanced Job Data Summary:', {
            totalPrice: enhancedJobData.totalPrice,
            vehicleClassName: enhancedJobData.vehicleClassName,
            journeyTypeName: enhancedJobData.journeyTypeName,
            luggageTypeName: enhancedJobData.luggageTypeName,
            customerName: enhancedJobData.customer ? `${enhancedJobData.customer.firstName} ${enhancedJobData.customer.lastName}` : 'No customer',
            businessName: enhancedJobData.customer?.businessName || 'N/A'
        });

        pdfBuffer = await generateQuotePDF({
            job: enhancedJobData,
            operatorData: operatorSettings,
            type: type as 'quote' | 'booking',
        });
    }

    console.log('🔍 PDF Generation Complete:', {
        bufferSize: pdfBuffer.length,
        type,
        id
    });

    // Return PDF as response
    return new NextResponse(pdfBuffer, {
        status: 200,
        headers: {
            'Content-Type': 'application/pdf',
            'Content-Disposition': `inline; filename="${type}-${id}.pdf"`,
            'Cache-Control': 'public, max-age=3600', // Cache for 1 hour
        },
    });
}

// Generate bulk work tickets using the same server-side template
async function generateBulkWorkTicketPDF(movements: Array<{ jobId: number; movementId: number; workTicketId: string }>) {
    try {
        const { PDFDocument } = await import('pdf-lib');
        const combinedPdf = await PDFDocument.create();

        for (let i = 0; i < movements.length; i++) {
            const movement = movements[i];
            // Generate individual work ticket using the same logic as single work tickets
            const idParts = movement.workTicketId.split('-');
            if (idParts.length !== 4 || idParts[0] !== 'job' || idParts[2] !== 'movement') {
                throw new Error(`Invalid work ticket ID format: ${movement.workTicketId}`);
            }

            const jobId = parseInt(idParts[1]);
            const movementId = parseInt(idParts[3]);

            // Get job data
            const jobResult = await getJobById(jobId);
            if (!jobResult.success || !jobResult.data) {
                throw new Error(`Job not found: ${jobId}`);
            }

            // Find the specific movement and journey
            const movementData = jobResult.data.journeys
                .flatMap(j => j.movements)
                .find(m => m.id === movementId);

            if (!movementData) {
                throw new Error(`Movement not found: ${movementId} in job ${jobId}`);
            }

            const journeyData = jobResult.data.journeys.find(j =>
                j.movements.some(m => m.id === movementId)
            );

            if (!journeyData) {
                throw new Error(`Journey not found for movement ${movementId}`);
            }

            // Get operator settings
            const operatorSettings = await getOperatorSettings();

            // Generate PDF for this work ticket
            const { generateWorkTicketPDF } = await import('~/lib/pdf/puppeteer-service');
            const workTicketPdfBuffer = await generateWorkTicketPDF({
                movement: movementData,
                job: jobResult.data,
                journey: journeyData,
                operatorData: operatorSettings,
            });

            // Parse the generated PDF and copy its pages
            const workTicketPdf = await PDFDocument.load(workTicketPdfBuffer);
            const pages = await combinedPdf.copyPages(workTicketPdf, workTicketPdf.getPageIndices());

            // Add pages to combined PDF
            pages.forEach(page => combinedPdf.addPage(page));
        }

        // Generate the final combined PDF
        const pdfBytes = await combinedPdf.save();
        const pdfBuffer = Buffer.from(pdfBytes);

        return new NextResponse(pdfBuffer, {
            headers: {
                'Content-Type': 'application/pdf',
                'Content-Disposition': `attachment; filename="work-tickets-${movements.length}-movements.pdf"`,
                'Cache-Control': 'no-cache',
            },
        });
    } catch (error) {
        console.error('Bulk work ticket generation error:', error);
        return NextResponse.json(
            {
                error: 'Failed to generate bulk work tickets',
                details: error instanceof Error ? error.message : 'Unknown error'
            },
            { status: 500 }
        );
    }
}

export const POST = withApiWrapper(async (request: NextRequest, context) => {
    try {
        const body = await request.json();
        const { type, id, movements } = body;

        if (type === 'work-ticket-bulk' && movements) {
            // Handle bulk work ticket generation
            return await generateBulkWorkTicketPDF(movements);
        } else {
            // Handle single PDF generation
            return await generatePDFHandler(type, id);
        }
    } catch (error) {
        console.error('PDF generation error:', error);
        return NextResponse.json(
            {
                error: 'Failed to generate PDF. Please try again or contact support if the problem persists.',
                // Only include error details in development
                ...(process.env.NODE_ENV === 'development' && {
                    details: error instanceof Error ? error.message : 'Unknown error'
                })
            },
            { status: 500 }
        );
    }
}, { requireAuth: true, allowedMethods: ['POST'] });

export const GET = withApiWrapper(async (request: NextRequest, context) => {
    try {
        const { searchParams } = new URL(request.url);
        const type = searchParams.get('type');
        const id = searchParams.get('id');
        return await generatePDFHandler(type || '', id || '');
    } catch (error) {
        console.error('PDF generation error:', error);
        return NextResponse.json(
            {
                error: 'Failed to generate PDF. Please try again or contact support if the problem persists.',
                // Only include error details in development
                ...(process.env.NODE_ENV === 'development' && {
                    details: error instanceof Error ? error.message : 'Unknown error'
                })
            },
            { status: 500 }
        );
    }
}, { requireAuth: true, allowedMethods: ['GET'] }); 