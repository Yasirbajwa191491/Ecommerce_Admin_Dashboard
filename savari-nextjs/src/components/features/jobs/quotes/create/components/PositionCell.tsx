interface PositionCellProps {
    label: string;
    isCollection: boolean;
    isDestination: boolean;
    isReturnCollection: boolean;
    isReturnDestination: boolean;
}

export default function PositionCell({ label, isCollection, isDestination, isReturnCollection, isReturnDestination }: PositionCellProps) {
    return (
        <div className="font-medium p-1 px-2 flex flex-col h-full justify-around text-xs">
            <p className="text-xs font-normal text-gray-600">
                {label} <span className="text-sm text-gray-400 ml-1">Arr.</span>
            </p>
            <hr />
            <p className="text-xs font-normal text-gray-600">
                {label} <span className="text-sm text-gray-400 ml-1">Dep.</span>
            </p>
        </div>
    );
} 