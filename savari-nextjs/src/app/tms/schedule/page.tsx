"use client";

import { useState } from "react";
import { Button } from "~/components/ui/button";
import { DateRangePicker } from "~/components/ui/date-range-picker";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Switch } from "~/components/ui/switch";
import { cn } from "~/lib/utils";
import { DateTagList } from "./DateTagList";

const dayList = [
    { label: 'M', id: 'Monday' },
    { label: 'T', id: 'Tuesday' },
    { label: 'W', id: 'Wednesday' },
    { label: 'T', id: 'Thursday' },
    { label: 'F', id: 'Friday' },
    { label: 'S', id: 'Saturday' },
    { label: 'S', id: 'Sunday' },
];

function SchedulePage() {
    const [switchChecked, setSwitchChecked] = useState(true);
    const [value, setValue] = useState("");
    const [scheduleDate, setScheduleDate] = useState<{ from: Date; to?: Date } | null>(null);
    const [holidayDates, setHolidayDates] = useState<{ from: Date; to?: Date } | null>(null);
    const [selectedDays, setSelectedDays] = useState<string[]>([]);
    const [daysOff, setDaysOff] = useState<string[]>(["Jul 19", "Jul 22"]);
    const [holidays, setHolidays] = useState<string[]>(["Jul 25 - Jul 26", "Jul 25 - Jul 28"]);
    const error = "";

    const onChange = (value: string) => {
        setValue(value);
    };

    const toggleDay = (id: string) => {
        setSelectedDays((prev) =>
            prev.includes(id) ? prev.filter((day) => day !== id) : [...prev, id]
        );
    };

    const handleSaveHoliday = () => {
        console.log("Holiday saved:")
    };

    return (
        <>
            <div className="p-2 mb-10">
                <div className="flex justify-end">
                    <div className="flex items-center space-x-2">
                        <Label htmlFor="status-switch" className={switchChecked ? "" : "text-neutral-400"}> Active</Label>
                        <Switch id="status-switch" className="cursor-pointer" defaultChecked checked={switchChecked} onCheckedChange={setSwitchChecked} />
                        <Label htmlFor="status-switch" className={switchChecked ? "text-neutral-400" : ""}>Archive </Label>
                    </div>
                </div>
            </div>

            <div className="p-4 rounded-[16px] border border-gray-300 bg-slate-50">
                <div className="p-4 rounded-[16px] border border-gray-300 bg-slate-100">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <h1 className="text-neutral-950 font-medium text-lg leading-[28px]">
                                Create Schedule
                            </h1>
                            <div className=" flex flex-col gap-2 pt-4">
                                <Label>Schedule Name</Label>
                                <Input
                                    value={value}
                                    onChange={(e) => onChange(e.target.value)}
                                    type="text"
                                    placeholder="Enter schedule name"
                                    className={cn("bg-white", error && "border-red-500")}
                                />
                                {error && <p className="text-sm text-red-500">{error}</p>}
                            </div>
                        </div>

                        <div>
                            <h1 className="text-neutral-950 font-medium text-lg leading-[28px]">
                                Schedule is Active Through
                            </h1>
                            <div className="space-y-2 pt-4">
                                <DateRangePicker
                                    value={scheduleDate}
                                    onChange={setScheduleDate}
                                    operatorTimeZone="Asia/Karachi"
                                    label="Schedule Date"
                                />
                                {error && <p className="text-sm text-red-500">{error}</p>}
                            </div>
                        </div>

                        <div>
                            <h1 className="text-neutral-950 font-medium text-lg leading-[28px]">
                                Select Days Off Every
                            </h1>
                            <div className="space-y-2 pt-4">
                                <div className="flex gap-4 flex-wrap">
                                    {dayList.map(({ label, id }, index) => (
                                        <Label key={index} className="flex items-center">
                                            <Button
                                                type="button"
                                                onClick={() => toggleDay(id)}
                                                className={cn(
                                                    "bg-transparent border-none text-neutral-900 cursor-pointer shadow-none hover:bg-white",
                                                    selectedDays.includes(id) && "bg-white font-semibold"
                                                )}
                                            >
                                                {label}
                                            </Button>
                                        </Label>
                                    ))}

                                </div>
                            </div>
                        </div>

                        <div>
                            <h1 className="text-neutral-950 font-medium text-lg leading-[28px]">
                                Select Holidays
                            </h1>
                            <div className="space-y-2 pt-4">
                                <DateRangePicker
                                    value={holidayDates}
                                    onChange={setHolidayDates}
                                    operatorTimeZone="Asia/Karachi"
                                />
                                {error && <p className="text-sm text-red-500">{error}</p>}
                                <Button className="mt-2 w-full cursor-pointer" onClick={handleSaveHoliday}>Save Holiday</Button>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="mt-4 p-4 rounded-[16px] border border-gray-300 bg-slate-100">
                    <DateTagList
                        title="Days Off"
                        dates={daysOff}
                        onDelete={(date) => setDaysOff((prev) => prev.filter((d) => d !== date))}
                        onClearAll={() => setDaysOff([])}
                    />

                    <div className="mt-4">
                        <DateTagList
                            title="Holidays"
                            dates={holidays}
                            onDelete={(date) => setHolidays((prev) => prev.filter((d) => d !== date))}
                            onClearAll={() => setHolidays([])}
                        />
                    </div>
                </div>
            </div>
        </>
    );
}

export default SchedulePage;


