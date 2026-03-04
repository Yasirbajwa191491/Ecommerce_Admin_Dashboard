import { X } from "lucide-react";

interface DateTagListProps {
    title: string;
    dates: string[];
    onDelete: (date: string) => void;
    onClearAll: () => void;
}

export function DateTagList({ title, dates, onDelete, onClearAll }: DateTagListProps) {
    return (
        <div className="mt-4">
            <div className="flex justify-between items-center">
                <span className="text-neutral-950 font-medium text-lg leading-[28px]">
                    {title}
                </span>
                <span
                    className="text-blue-500 cursor-pointer text-base font-normal"
                    onClick={onClearAll}
                >
                    Clear All
                </span>
            </div>

            <div className="flex gap-2 mt-2 flex-wrap">
                {dates.map((date) => (
                    <div
                        key={date}
                        className="flex items-center gap-2 text-neutral-900 font-medium text-[12px] leading-[16px] rounded-[8px] border border-white bg-white px-2"
                    >
                        <span>{date}</span>
                        <span className="cursor-pointer" onClick={() => onDelete(date)}>
                            <X className="w-3 h-3" />
                        </span>
                    </div>
                ))}
            </div>
        </div>
    );
}
