"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { getAllCountries, getTimezone, type Country, type Timezone } from "countries-and-timezones";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { allowedCountryCodes, staticCurrencyMap } from "~/constants/geo";

const formSchema = z.object({
    name: z.string().min(2, 'Name is required'),
    slug: z.string().min(2, 'Slug is required'),
    domain: z.string().optional(),
    logo: z.string().optional(),
    createdAt: z.date().optional(),
    time: z.string().min(1, 'Time is required'),
    timeZone: z.string().min(1, 'Time zone is required'),
    countryCode: z.string().min(1, 'Country is required'),
    currency: z.string().min(1, 'Currency is required'),
});

export type OperatorFormValues = z.infer<typeof formSchema>;

export function useOperatorForm() {
    const [popoverOpen, setPopoverOpen] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [pending, setPending] = useState(false);
    const [slugCheck, setSlugCheck] = useState<{ loading: boolean; taken: boolean | null }>({ loading: false, taken: null });
    const form = useForm<OperatorFormValues>({
        resolver: zodResolver(formSchema),
        defaultValues: {
            name: "",
            slug: "",
            domain: "",
            logo: "",
            createdAt: undefined,
            time: "00:00",
            timeZone: "Europe/London",
            countryCode: "",
            currency: "",
        },
    });
    const countries: Country[] = useMemo(() => Object.values(getAllCountries?.() ?? {}), []);
    const selectedCountry: Country | undefined = countries.find(c => c.id === form.watch("countryCode"));
    const timezones: Timezone[] = useMemo(() => selectedCountry ? (selectedCountry.timezones.map(tz => getTimezone?.(tz)).filter(Boolean)) : [], [selectedCountry]);
    const currencies = useMemo(() => {
        const id = selectedCountry?.id;
        if (id && Object.prototype.hasOwnProperty.call(staticCurrencyMap, id)) {
            return staticCurrencyMap[id as keyof typeof staticCurrencyMap];
        }
        return [];
    }, [selectedCountry]);
    const filteredCountries = countries.filter((country) => allowedCountryCodes.includes(country.id));
    return {
        form,
        popoverOpen,
        setPopoverOpen,
        error,
        setError,
        pending,
        setPending,
        slugCheck,
        setSlugCheck,
        countries,
        selectedCountry,
        timezones,
        currencies,
        filteredCountries,
    };
} 