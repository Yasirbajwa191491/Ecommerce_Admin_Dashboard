import { ClockArrowDownIcon, ClockArrowUpIcon } from "lucide-react";
import { Button } from "~/components/ui/button";

interface TimeCalculationButtonsProps {
    isCollection: boolean;
    isDestination: boolean;
    isReturnCollection: boolean;
    isReturnDestination: boolean;
    isCalculating: boolean;
    isCollectionClickable: boolean;
    isDestinationClickable: boolean;
    isReturnCollectionClickable: boolean;
    isReturnDestinationClickable: boolean;
    onCollectionClick: () => void;
    onDestinationClick: () => void;
    onReturnCollectionClick: () => void;
    onReturnDestinationClick: () => void;
}

export default function TimeCalculationButtons({
    isCollection,
    isDestination,
    isReturnCollection,
    isReturnDestination,
    isCalculating,
    isCollectionClickable,
    isDestinationClickable,
    isReturnCollectionClickable,
    isReturnDestinationClickable,
    onCollectionClick,
    onDestinationClick,
    onReturnCollectionClick,
    onReturnDestinationClick,
}: TimeCalculationButtonsProps) {
    return (
        <article>
            {(isCollection || isReturnCollection) && (
                <Button
                    variant="ghost"
                    size="lg"
                    onClick={isCollection ? onCollectionClick : onReturnCollectionClick}
                    disabled={isCalculating || (isCollection ? !isCollectionClickable : !isReturnCollectionClickable)}
                    className={`${(isCollection ? isCollectionClickable : isReturnCollectionClickable)
                        ? 'text-blue-600 hover:text-blue-700 hover:bg-blue-50'
                        : 'text-gray-400 cursor-not-allowed'}`}
                    title={isCollection ? 'Calculate times forward from collection' : 'Calculate return journey times forward'}
                >
                    <ClockArrowDownIcon className={isCalculating ? 'animate-spin' : ''} />
                </Button>
            )}
            {(isDestination || isReturnDestination) && (
                <Button
                    variant="ghost"
                    size="lg"
                    onClick={isDestination ? onDestinationClick : onReturnDestinationClick}
                    disabled={isCalculating || (isDestination ? !isDestinationClickable : !isReturnDestinationClickable)}
                    className={`${(isDestination ? isDestinationClickable : isReturnDestinationClickable)
                        ? 'text-blue-600 hover:text-blue-700 hover:bg-blue-50'
                        : 'text-gray-400 cursor-not-allowed'}`}
                    title={isDestination ? 'Calculate times backward from destination' : 'Calculate return times backward to collection'}
                >
                    <ClockArrowUpIcon className={isCalculating ? 'animate-spin' : ''} />
                </Button>
            )}
        </article>
    );
} 