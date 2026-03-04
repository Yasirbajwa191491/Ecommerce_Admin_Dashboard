import { addDays, subDays } from "date-fns";
import type { Quote, QuoteStatus } from "~/lib/types/job";

const statuses: QuoteStatus[] = ["new", "open", "declined", "accepted", "expired"];
const journeyTypes = ["Residential Move", "Commercial Move", "International Shipment", "Storage"];
const cities = ["New York", "Los Angeles", "Chicago", "Houston", "Phoenix", "Philadelphia"];
const countries = ["United States", "Canada", "United Kingdom", "Australia"];

function generateRandomAddress() {
    return {
        line1: `${Math.floor(Math.random() * 9999) + 1} Main St`,
        line2: Math.random() > 0.5 ? `Apt ${Math.floor(Math.random() * 100) + 1}` : undefined,
        city: cities[Math.floor(Math.random() * cities.length)],
        postcode: `${Math.floor(Math.random() * 99999) + 10000}`,
        country: countries[Math.floor(Math.random() * countries.length)],
    };
}

function generateRandomItems() {
    const itemCount = Math.floor(Math.random() * 5) + 1;
    return Array.from({ length: itemCount }, (_, i) => ({
        description: `Item ${i + 1}`,
        quantity: Math.floor(Math.random() * 10) + 1,
        volume: Math.floor(Math.random() * 10) + 1,
        weight: Math.floor(Math.random() * 100) + 10,
        value: Math.floor(Math.random() * 1000) + 100,
    }));
}

function generateRandomServices() {
    const services = ["Packing", "Loading", "Transportation", "Unloading", "Storage"];
    return services.slice(0, Math.floor(Math.random() * services.length) + 1).map(service => ({
        name: service,
        description: `${service} service`,
        price: Math.floor(Math.random() * 500) + 50,
    }));
}

export function generateMockQuotes(count: number = 50): Quote[] {
    const quotes: Quote[] = [];
    const now = new Date();

    for (let i = 0; i < count; i++) {
        const status = statuses[Math.floor(Math.random() * statuses.length)];
        const createdAt = subDays(now, Math.floor(Math.random() * 30));
        const expiryDate = addDays(createdAt, Math.floor(Math.random() * 30) + 7);
        const collectionAddress = generateRandomAddress();
        const destinationAddress = generateRandomAddress();
        const amount = Math.floor(Math.random() * 10000) + 500;

        quotes.push({
            id: `quote-${i + 1000}`,
            quoteNumber: `QT-${1000 + i}`,
            customerId: `cust-${Math.floor(Math.random() * 100) + 1}`,
            customerName: `Customer ${i + 1}`,
            customerEmail: `customer${i + 1}@example.com`,
            customerPhone: `+1${Math.floor(Math.random() * 900000000) + 100000000}`,
            amount,
            currency: "USD",
            status,
            createdAt,
            updatedAt: Math.random() > 0.3 ? createdAt : addDays(createdAt, Math.floor(Math.random() * 7)),
            expiryDate: status === "expired" || status === "declined" ? expiryDate : undefined,
            journeyType: journeyTypes[Math.floor(Math.random() * journeyTypes.length)],
            collectionAddress,
            destinationAddress,
            collection: `${collectionAddress.line1}, ${collectionAddress.city}`,
            destination: `${destinationAddress.line1}, ${destinationAddress.city}`,
            items: generateRandomItems(),
            services: generateRandomServices(),
            notes: Math.random() > 0.7 ? `Special instructions for quote QT-${1000 + i}` : undefined,
            terms: Math.random() > 0.5 ? "Net 30 days" : "Due on receipt",
        });
    }

    return quotes;
}

// For the summary view used in your table
export function generateMockQuoteSummaries(count: number = 50): QuoteSummary[] {
    return generateMockQuotes(count).map(quote => ({
        id: quote.id,
        quoteNumber: quote.quoteNumber,
        customerName: quote.customerName,
        amount: quote.amount,
        status: quote.status,
        createdAt: quote.createdAt,
        journeyType: quote.journeyType,
        collection: quote.collection,
        destination: quote.destination,
    }));
}