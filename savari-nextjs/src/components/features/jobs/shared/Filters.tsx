"use client";

import { startOfDay } from "date-fns";
import { debounce } from "lodash";
import { SearchIcon } from "lucide-react";
import { useCallback, useEffect, useMemo } from "react";
import { Button } from "~/components/ui/button";
import { DateTimePicker } from "~/components/ui/date-time-picker";
import { Input } from "~/components/ui/input";
import { useOperatorTimezone } from "~/hooks";

interface QuoteFiltersProps {
    searchTerm: string;
    onSearchChange: (term: string) => void;
    jobDate?: number;
    onJobDateChange: (date: Date | null) => void;
    placeholder?: string;
}

export function QuoteFilters({
    searchTerm,
    onSearchChange,
    jobDate,
    onJobDateChange,
    placeholder
}: QuoteFiltersProps) {





    const timeZone = useOperatorTimezone()

    const debouncedSearch = useCallback(
        debounce((term: string) => {
            onSearchChange(term);
        }, 300),
        [onSearchChange]
    );

    useEffect(() => {
        return () => {
            debouncedSearch.cancel();
        };
    }, [debouncedSearch]);

    // const isTodaySelected = jobDate === startOfDay(new Date()).getTime();



    const isTodaySelected = useMemo(() => {
        if (!jobDate) return false;
        const selectedDate = startOfDay(new Date(jobDate));
        const today = startOfDay(new Date());
        return selectedDate.getTime() === today.getTime();
    }, [jobDate]);


    const handleTodayClick = useCallback(() => {
        // If already today, clear the date
        if (isTodaySelected) {
            onJobDateChange(null);
        }
        // Otherwise set to today
        else {
            const today = startOfDay(new Date());
            onJobDateChange(today);
        }
    }, [isTodaySelected, onJobDateChange]);

    return (
        <div className="flex w-full justify-between items-center">
            <div className="relative">
                <SearchIcon className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                    placeholder={placeholder}
                    className="pl-10 w-[500px]"
                    defaultValue={searchTerm}
                    onChange={(e) => {
                        const value = e.target.value;
                        if (value) {
                            onJobDateChange(null);
                        }
                        debouncedSearch(value);
                    }}
                />
            </div>
            <div className="flex items-center justify-between">
                <div className="flex items-center space-x-4">
                    <div className="flex items-center space-x-2">
                        <Button
                            variant={isTodaySelected ? "destructive" : "outline"}
                            size="sm"
                            className="cupo"
                            onClick={handleTodayClick}
                        >
                            Today
                        </Button>

                        <DateTimePicker
                            value={jobDate ? new Date(jobDate) : null}
                            onChange={onJobDateChange}
                            operatorTimeZone={timeZone}
                            mode="date"
                        />
                    </div>
                </div>
            </div>
        </div>
    );
}