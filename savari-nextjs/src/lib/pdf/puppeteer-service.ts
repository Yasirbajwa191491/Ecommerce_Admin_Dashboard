import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';

export interface PuppeteerPDFOptions {
    html: string;
    filename?: string;
    format?: 'A4' | 'Letter';
    margin?: {
        top?: string;
        right?: string;
        bottom?: string;
        left?: string;
    };
}

export async function generatePDFFromHTML(options: PuppeteerPDFOptions): Promise<Buffer> {
    const {
        html,
        format = 'A4',
        margin = { top: '20mm', right: '20mm', bottom: '20mm', left: '20mm' }
    } = options;

    let browser = null;

    try {
        // Determine if we're in development or production
        const isDev = process.env.NODE_ENV === 'development';

        console.log('🔧 PDF Generation Environment:', { isDev, nodeEnv: process.env.NODE_ENV });

        if (isDev) {
            // Local development - use full puppeteer package
            const puppeteerFull = await import('puppeteer');
            browser = await puppeteerFull.default.launch({
                headless: true,
                args: ['--no-sandbox', '--disable-setuid-sandbox'],
            });
        } else {
            // Production/Vercel - optimized chromium configuration
            console.log('🔧 Launching Chromium for production...');

            // Skip font loading - it can cause timeouts and isn't essential
            // await chromium.font('https://raw.githubusercontent.com/googlefonts/noto-fonts/main/hinted/ttf/NotoSans/NotoSans-Regular.ttf');

            browser = await puppeteer.launch({
                args: [
                    ...chromium.args,
                    '--disable-gpu',
                    '--disable-dev-shm-usage',
                    '--disable-setuid-sandbox',
                    '--no-first-run',
                    '--no-sandbox',
                    '--no-zygote',
                    '--single-process', // Important for Vercel
                    '--disable-extensions',
                    '--disable-background-timer-throttling',
                    '--disable-backgrounding-occluded-windows',
                    '--disable-renderer-backgrounding'
                ],
                defaultViewport: {
                    width: 1280,
                    height: 720
                },
                executablePath: await chromium.executablePath(),
                headless: true,
            });

            console.log('🔧 Chromium launched successfully');
        }

        const page = await browser.newPage();

        // Optimize page settings for faster rendering
        await page.setDefaultNavigationTimeout(15000); // Reduced from 30s
        await page.setDefaultTimeout(15000);

        // Optimize by blocking unnecessary resources but allow logo images
        await page.setRequestInterception(true);
        page.on('request', (request) => {
            const url = request.url();
            const resourceType = request.resourceType();

            // Allow logo images from trusted domains
            if (resourceType === 'image') {
                // Allow images from uploadthing, AWS S3, or local/relative paths
                const allowedImageDomains = [
                    'utfs.io',           // UploadThing
                    's3.amazonaws.com',  // AWS S3
                    'amazonaws.com',     // AWS S3 variants
                    'cloudfront.net',    // AWS CloudFront
                    'localhost',         // Local development
                    'vercel.app'         // Vercel deployments
                ];

                const isAllowedImage = allowedImageDomains.some(domain =>
                    url.includes(domain) || url.startsWith('data:') || url.startsWith('/')
                );

                if (isAllowedImage) {
                    console.log('🖼️ Allowing logo image:', url.substring(0, 100) + '...');
                    request.continue();
                } else {
                    console.log('🚫 Blocking non-logo image:', url.substring(0, 100) + '...');
                    request.abort();
                }
            } else if (resourceType === 'stylesheet') {
                // Block CSS for faster rendering
                request.abort();
            } else {
                request.continue();
            }
        });

        console.log('🔧 Setting page content...');

        // Set content and wait for images to load
        await page.setContent(html, {
            waitUntil: ['domcontentloaded'],
            timeout: 20000 // Increased to allow time for logo images
        });

        // Give additional time for logo images to load
        console.log('🖼️ Waiting for images to load...');
        await new Promise(resolve => setTimeout(resolve, 2000)); // Wait 2 seconds for images

        console.log('🔧 Generating PDF...');

        // Generate PDF with optimized settings
        const pdfBuffer = await page.pdf({
            format,
            margin,
            printBackground: true,
            preferCSSPageSize: false,
            displayHeaderFooter: false,
            timeout: 15000 // Add timeout for PDF generation
        });

        console.log('🔧 PDF generated successfully, size:', pdfBuffer.length);

        return Buffer.from(pdfBuffer);

    } catch (error) {
        console.error('❌ PDF Generation Error:', {
            message: error instanceof Error ? error.message : 'Unknown error',
            stack: error instanceof Error ? error.stack : undefined,
            isDev: process.env.NODE_ENV === 'development'
        });
        throw new Error(`Failed to generate PDF: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
        if (browser) {
            try {
                await browser.close();
                console.log('🔧 Browser closed successfully');
            } catch (closeError) {
                console.error('❌ Error closing browser:', closeError);
            }
        }
    }
}

export async function generateQuotePDF(data: {
    job: any;
    operatorData: any;
    type: 'quote' | 'booking';
}): Promise<Buffer> {
    // Import the template function here to avoid circular dependencies
    const { generateQuoteHTML } = await import('./quote-template');

    const html = generateQuoteHTML(data);

    return generatePDFFromHTML({
        html,
        margin: {
            top: '8mm',    // Reduced from 10mm
            right: '8mm',  // Reduced from 10mm
            bottom: '8mm', // Reduced from 10mm
            left: '8mm'    // Reduced from 10mm
        }
    });
}

export async function generateInvoicePDF(data: {
    invoice: any;
    operatorData: any;
}): Promise<Buffer> {
    // Import the professional invoice template function
    const { generateInvoiceHTML } = await import('./invoice-template');

    const html = generateInvoiceHTML(data);

    return generatePDFFromHTML({
        html,
        margin: {
            top: '8mm',    // Reduced from 10mm
            right: '8mm',  // Reduced from 10mm
            bottom: '8mm', // Reduced from 10mm
            left: '8mm'    // Reduced from 10mm
        }
    });
}

import type { WorkTicketData } from './work-ticket-template';

export async function generateWorkTicketPDF(data: WorkTicketData): Promise<Buffer> {
    // Import the template function here to avoid circular dependencies
    const { generateWorkTicketHTML } = await import('./work-ticket-template');

    const html = generateWorkTicketHTML(data);

    return generatePDFFromHTML({
        html,
        margin: {
            top: '8mm',    // Reduced from 10mm
            right: '8mm',  // Reduced from 10mm
            bottom: '8mm', // Reduced from 10mm
            left: '8mm'    // Reduced from 10mm
        }
    });
} 