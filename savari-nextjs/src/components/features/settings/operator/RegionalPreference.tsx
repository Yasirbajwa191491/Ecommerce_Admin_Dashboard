import { Label } from "~/components/ui/label";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "~/components/ui/select";
import { COUNTRIES, CURRENCIES, TIMEZONES } from "~/constants/Data";

interface Props {
    country: string;
    timezone: string;
    currency: string;
    errors: {
        country2?: string;
        timezone?: string;
        currency?: string;
    };
    onChange: (field: 'country2' | 'timezone' | 'currency', value: string) => void;
}

export function RegionalPreference({
    country,
    timezone,
    currency,
    errors,
    onChange,
}: Props) {
    return (
        <article>
            <p className="text-secondary-foreground text-base font-medium">
                Regional Preference
            </p>
            <div className="mt-6 grid gap-6 sm:grid-cols-3">
                <div className="space-y-2">
                    <Label>Country</Label>
                    <Select
                        value={country}
                        onValueChange={(value) => onChange("country2", value)}
                    >
                        <SelectTrigger className={`w-full ${errors.country2 ? "border-red-500" : ""}`}>
                            <SelectValue placeholder="Select country" />
                        </SelectTrigger>
                        <SelectContent>
                            {COUNTRIES.map((country) => (
                                <SelectItem key={country.code} value={country.code}>
                                    {country.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    {errors.country2 && (
                        <p className="text-sm text-red-500">{errors.country2}</p>
                    )}
                </div>
                <div className="space-y-2">
                    <Label>Timezone</Label>
                    <Select
                        value={timezone}
                        onValueChange={(value) => onChange("timezone", value)}
                    >
                        <SelectTrigger className={`w-full ${errors.timezone ? "border-red-500" : ""}`}>
                            <SelectValue placeholder="Select timezone" />
                        </SelectTrigger>
                        <SelectContent>
                            {TIMEZONES.map((tz) => (
                                <SelectItem key={tz.value} value={tz.value}>
                                    {tz.label}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    {errors.timezone && (
                        <p className="text-sm text-red-500">{errors.timezone}</p>
                    )}
                </div>
                <div className="space-y-2">
                    <Label>Currency</Label>
                    <Select
                        value={currency}
                        onValueChange={(value) => onChange("currency", value)}
                    >
                        <SelectTrigger className={`w-full ${errors.currency ? "border-red-500" : ""}`}>
                            <SelectValue placeholder="Select currency" />
                        </SelectTrigger>
                        <SelectContent>
                            {CURRENCIES.map((currency) => (
                                <SelectItem key={currency.code} value={currency.code}>
                                    {currency.code} - {currency.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    {errors.currency && (
                        <p className="text-sm text-red-500">{errors.currency}</p>
                    )}
                </div>
            </div>
        </article>
    );
}