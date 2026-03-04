import FinishIcon from "~/components/Icons/FinishIcon";
import StartIcon from "~/components/Icons/StartIcon";
import StopIcon from "~/components/Icons/StopIcon";
import { Table, TableBody, TableHead, TableHeader, TableRow } from "~/components/ui/table";
import "./JourneyDetailsTable.css";
import JourneyDetailsTableRow from "./JourneyDetailsTableRow";

export default function JourneyDetailsTable({
    form,
    path,
    collection,
    stops,
    destination,
    isReturn = false,
    returnCollection,
    returnStops,
    returnDestination,
}: {
    form: any;
    path: string;
    collection: any;
    stops: any[];
    destination: any;
    isReturn?: boolean;
    returnCollection?: any;
    returnStops?: any[];
    returnDestination?: any;
}) {
    // For the main journey (when return is false or first table when return is true)
    const mainRows = [
        {
            key: `collection-${collection?.id || 'collection'}`,
            label: collection?.feedName || 'Collection',
            icon: <StartIcon />,
            data: collection,
            rowPath: 'collection'
        },
        ...stops.map((stop, i) => ({
            key: `stop-${stop?.id || `fallback-stop-${i}`}`, // Use unique ID as key, fallback to index for old data
            label: stop?.feedName || 'Stop',
            icon: <StopIcon />,
            data: stop,
            stopIndex: i,
            rowPath: `stops.${i}`
        })),
        {
            key: `destination-${destination?.id || 'destination'}`,
            label: destination?.feedName || 'Destination',
            icon: <FinishIcon />,
            data: destination,
            rowPath: 'destination'
        },
    ];

    // For the return journey (second table when return is true)
    const returnRows = isReturn && returnCollection && returnDestination
        ? [
            {
                key: `return-collection-${returnCollection?.id || 'return-collection'}`,
                label: returnCollection?.feedName || 'Return Collection',
                icon: <StartIcon />,
                data: returnCollection,
                rowPath: 'returnCollection'
            },
            ...(returnStops || []).map((stop, i) => ({
                key: `return-stop-${stop?.id || `fallback-return-stop-${i}`}`, // Use unique ID as key
                label: stop?.feedName || 'Return Stop',
                icon: <StopIcon />,
                data: stop,
                stopIndex: i,
                rowPath: `returnStops.${i}`
            })),
            {
                key: `return-destination-${returnDestination?.id || 'return-destination'}`,
                label: returnDestination?.feedName || 'Return Destination',
                icon: <FinishIcon />,
                data: returnDestination,
                rowPath: 'returnDestination'
            },
        ]
        : [];

    const rows = isReturn ? returnRows : mainRows;

    return (
        <section id="table-container" className="rounded-lg overflow-visible  border border-gray-200">
            <Table className="w-full">
                <TableHeader>
                    <TableRow className="bg-slate-100 hover:bg-gray-50">
                        <TableHead className="border-r border-gray-200 text-gray-600 w-14 font-semibold"></TableHead>
                        <TableHead className="border-r border-gray-200 text-gray-600 w-20 font-semibold">Position</TableHead>
                        <TableHead className="border-r border-gray-200 text-gray-600 font-semibold">Address</TableHead>
                        <TableHead className="border-r border-gray-200 text-gray-600 w-60 font-semibold">Date/Time</TableHead>
                        <TableHead className="border-r border-gray-200 text-gray-600 w-20 text-center font-semibold">Passengers</TableHead>
                        <TableHead className="text-gray-600 w-14 font-semibold">Actions</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody className="bg-white">
                    {rows.map((row, index) => (
                        <JourneyDetailsTableRow
                            key={row.key}
                            form={form}
                            path={`${path}.${row.rowPath}`}
                            row={row}
                        />
                    ))}
                </TableBody>
            </Table>
        </section>
    );
}
