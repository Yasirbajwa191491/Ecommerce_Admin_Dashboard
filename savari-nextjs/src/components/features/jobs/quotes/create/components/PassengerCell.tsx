import { Plus, UsersIcon } from "lucide-react";
import { Button } from "~/components/ui/button";

interface PassengerCellProps {
    currentPassengers: number | null;
    onAddPassengers: () => void;
}

export default function PassengerCell({ currentPassengers, onAddPassengers }: PassengerCellProps) {
    return (
        <div className="flex justify-center items-center gap-2">
            {currentPassengers !== undefined && currentPassengers !== null && (
                <span className="font-medium text-gray-700 flex items-center gap-1">
                    <UsersIcon className="w-4 h-4" />
                    {currentPassengers}
                </span>
            )}
            <Button
                variant="ghost"
                className="cursor-pointer"
                size="icon"
                onClick={onAddPassengers}
            >
                <Plus />
            </Button>
        </div>
    );
} 