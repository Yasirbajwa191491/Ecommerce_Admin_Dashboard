import { cn } from "~/lib/utils";

import {
  ArrowLeftRight, ArrowRight,
  ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, CirclePlus, Eye,
  MapPin
} from "lucide-react";
import { useRouter } from "next/navigation";
import React, { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Avatar, AvatarFallback
} from "~/components/ui/avatar";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Checkbox } from "~/components/ui/checkbox";
import { DateDisplay } from "~/components/ui/date-display";
import { Label } from "~/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "~/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "~/components/ui/table";
import {
  Tooltip, TooltipContent, TooltipTrigger
} from "~/components/ui/tooltip";
import { useAllJourneys, useDrivers, useJobs, useLuggageTypes, useOperatorCurrencySign, useOperatorSettings, useOperatorTimezone, useVehicleClasses, useVehicles, useVehicleTypes } from "~/hooks";
import { useJourneyTypes } from "~/hooks/queries/use-journey-type";
import { useAcceptMovements, useDispatchMovements, useMarkAsComplete, useMarkAsIncomplete, useResetMovements } from "~/hooks/queries/use-operations";
import type { Column, Job, Movement } from "~/types/job";

import CompleteConfirmationModal from "../operations/CompleteConfirmationModal";
import ResetConfirmationModal from "../operations/ResetConfirmationModal";
import AssignEntityModal from "../operations/shared/AssignEntityModal";
import BulkAllocateModal from "../operations/shared/BulkAllocateModal";
import { SelectedMovementsBar } from "../operations/shared/SelectedMovementsBar";
import { useAssignEntity } from "../operations/shared/useAssignEntity";

type Props = {
  jobs: Job[];
  selectedMovements: number[];
  setSelectedMovements: React.Dispatch<React.SetStateAction<number[]>>;
  isInteractionDisabled?: boolean;
  columns: Column[];
  isLoading?: boolean;
  searchQuery: string;
  selectedDate: Date | undefined;
  page: number;
  setPage: (page: number) => void;
  limit: number;
  setLimit: (limit: number) => void;
  total?: number;
};

// Helper function to truncate addresses
const truncateAddress = (address: any) => {
  if (!address?.name) return '';
  const fullAddress = address.name;

  // Extract key parts for truncation
  const parts = fullAddress.split(',').map(p => p.trim());
  if (parts.length >= 3) {
    // Show first part and last part for multi-part addresses
    return `${parts[0]}...${parts[parts.length - 1]}`;
  } else if (parts.length === 2) {
    // Show both parts if only 2
    return fullAddress.length > 25 ? `${parts[0]}...${parts[1]}` : fullAddress;
  }

  // If short enough, show as is, otherwise truncate
  return fullAddress.length > 22 ? `${fullAddress.substring(0, 20)}...` : fullAddress;
};

// for download
const createCleanMovementData = (jobs: Job[], selectedMovementIds: number[]) => {
  const cleanJobs: Job[] = [];

  jobs.forEach((job) => {
    job.journeys?.forEach((journey) => {
      journey.movements?.forEach((movement) => {
        if (selectedMovementIds.includes(movement.id)) {
          cleanJobs.push({
            id: job.id,
            jobId: job.jobId,
            customer: job.customer,
            customerId: job.customerId,
            bookingStatus: job.bookingStatus,
            invoiceStatus: job.invoiceStatus,
            journeys: [
              {
                id: journey.id,
                movement: movement,
              },
            ],
          });
        }
      });
    });
  });

  return cleanJobs;
};

// address format 
const formatAddress = (address: any) => {
  if (!address) return "No address provided";

  const parts = [
    address.firstLine,
    address.secondLine,
    address.county,
    address.postCode,
    address.country
  ].filter(part => part && part.trim() !== "");

  return parts.join(", ");
};

// Format address (without dates - dates handled separately in tooltips)
const formatAddressOnly = (address: any) => {
  if (!address) return "No address provided";

  const parts = [
    address.firstLine,
    address.secondLine,
    address.county,
    address.postCode,
    address.country
  ].filter(part => part && part.trim() !== "");

  return parts.join(", ");
};

export default function JobMovementTable({ jobs, selectedMovements, setSelectedMovements, columns, isLoading = false, searchQuery, selectedDate, setPage, setLimit, limit, page, total, isInteractionDisabled = false }: Props) {
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [movementStatusMap, setMovementStatusMap] = useState<Record<number, string>>({});
  const [showAcceptConfirm, setShowAcceptConfirm] = useState(false);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [showCompleteConfirm, setShowCompleteConfirm] = useState(false);
  const [completableMovements, setCompletableMovements] = useState<number[]>([]);

  // Create clean selected movement data
  const selectedMovementDetails = createCleanMovementData(jobs, selectedMovements);
  const { data: operatorData, isLoading: isOperatorLoading } =
    useOperatorSettings()

  const operatorTimeZone = useOperatorTimezone();
  const currencySign = useOperatorCurrencySign();

  const { data: journeysData, isLoading: isJourneyLoading } = useAllJourneys()


  const [queryParams, setQueryParams] = useState({
    page: 1,
    limit: 100,
  });

  const { data: allJobs, isLoading: isJobsLoading } = useJobs({
    ...queryParams
  });

  const { data: vehicleClasses = [], isLoading: isLoadingVehicleClasses } =
    useVehicleClasses();
  const { data: luggageTypes = [], isLoading: isLoadingLuggageTypes } =
    useLuggageTypes();
  const { data: journeyTypes = [], isLoading: isLoadingJourneyTypes } =
    useJourneyTypes();
  const { data: vehicleTypes = [], isLoading: isLoadingVehicleTypes } =
    useVehicleTypes();

  const { data: allDriversData, isLoading: isDriverLoading } = useDrivers({
    ...queryParams
  });
  const { data: allVehicles, isLoading: isVehiclesLoading } = useVehicles({
    ...queryParams
  })

  const vehiclesData = isVehiclesLoading ? [] : allVehicles?.data || []
  const driversData = isDriverLoading ? [] : allDriversData.data || [];
  const allJobsData = isJobsLoading ? [] : allJobs?.jobs || [];

  const { getDriverData, setDriverData, getVehicleData, setVehicleData, resetAll, manuallyUnassigned } = useAssignEntity();
  const router = useRouter();

  // ✅ Updated to work with new data structure: jobs -> journeys -> movements
  const totalMovements = jobs.flatMap((j) =>
    j.journeys?.flatMap((journey) =>
      journey.movements?.map((movement) => ({ ...movement, job: j, journey })) || []
    ) || []
  );

  // Group movements by job-journey combination for rowspan calculation
  const groupedJobJourneyMovements = React.useMemo(() => {
    const groups: { [key: string]: typeof totalMovements } = {};

    totalMovements.forEach((movement) => {
      const key = `${movement.job.id}-${movement.journey?.id}`;
      if (!groups[key]) {
        groups[key] = [];
      }
      groups[key].push(movement);
    });

    return Object.entries(groups).map(([jobJourneyKey, movements]) => ({
      jobJourneyKey,
      movements
    }));
  }, [totalMovements]);

  // Status styling functions
  const getStatusClass = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'assigned':
        return 'bg-orange-100 text-orange-800 border-orange-200';
      case 'dispatched':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'unassigned':
        return 'bg-gray-100 text-gray-800 border-gray-200';
      case 'accepted':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'completed':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'rejected':
        return 'bg-red-100 text-red-800 border-red-200';
      default:
        return 'bg-gray-100 text-gray-600 border-gray-200';
    }
  };

  const getBookingStatusClass = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'confirmed':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'new':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'provisional':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'cancelled':
        return 'bg-red-100 text-red-800 border-red-200';
      default:
        return 'bg-gray-100 text-gray-600 border-gray-200';
    }
  };

  const getInvoiceStatusClass = (status: string, hasBusiness: boolean = false) => {
    switch (status?.toLowerCase()) {
      case 'paid':
      case 'fully_paid':
        return 'bg-emerald-100 text-emerald-800 border-emerald-200';
      case 'unpaid':
      case 'voided':  // Voided invoices treated as unpaid
        // Black for business customers (potential credit), red for regular customers
        return hasBusiness
          ? 'bg-gray-900 text-white border-gray-800'
          : 'bg-red-100 text-red-800 border-red-200';
      case 'part_paid':
      case 'partial':
      case 'partially_paid':
        return 'bg-orange-100 text-orange-800 border-orange-200';
      case 'pending':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'overdue':
        return 'bg-red-100 text-red-800 border-red-200';
      case 'cancelled':
        return 'bg-red-100 text-red-800 border-red-200';
      case 'refunded':
        return 'bg-purple-100 text-purple-800 border-purple-200';
      case 'credit':
        return 'bg-gray-900 text-white border-gray-800';
      default:
        // Default unpaid treatment - red for individual, black for business
        return hasBusiness
          ? 'bg-gray-900 text-white border-gray-800'
          : 'bg-red-100 text-red-800 border-red-200';
    }
  };

  const getBookingStatusLabel = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'confirmed': return 'Confirmed';
      case 'new': return 'New';
      case 'provisional': return 'Provisional';
      case 'cancelled': return 'Cancelled';
      default: return 'Unknown';
    }
  };

  const getInvoiceStatusLabel = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'paid':
      case 'fully_paid': return 'Paid';
      case 'unpaid':
      case 'voided': return 'Unpaid';  // Voided invoices show as Unpaid
      case 'part_paid':
      case 'partial':
      case 'partially_paid': return 'Part Paid';
      case 'pending': return 'Pending';
      case 'overdue': return 'Overdue';
      case 'cancelled': return 'Cancelled';
      case 'refunded': return 'Refunded';
      case 'credit': return 'Credit';
      default: return 'Unpaid';
    }
  };

  const { mutate: dispatchMovementsMutation } = useDispatchMovements();
  const { mutate: acceptMovementsMutation } = useAcceptMovements();
  const { mutate: completeMovementsMutation } = useMarkAsComplete();
  const { mutate: incompleteMovementsMutation } = useMarkAsIncomplete();
  const { mutate: resetMovements, isLoading: isResetting } = useResetMovements();

  // INFO MSG
  const getUnassignableErrorMessage = () => {
    const unassignable = selectedMovements.filter((id) => {
      const driver = getDriverData(id);
      return !driver;
    });

    if (unassignable.length === 0) return null;

    return `${unassignable.length} selected movement${unassignable.length > 1 ? "s are" : " is"} missing a driver. Please assign both before dispatching.`;
  };

  // DISPATCH LOGIC
  const dispatchMovements = () => {
    // ✅ Filter selected movements that are fully assigned (have both driver & vehicle)
    const validSelectedMovements = selectedMovements.filter((id) => {
      const driver = getDriverData(id);
      // const vehicle = getVehicleData(id);
      return driver;
    });

    if (validSelectedMovements.length === 0) {
      toast.error("No fully assigned movements to dispatch.");
      return;
    }

    // ✅ Check if any movement's job is NOT 'Confirmed'
    const invalidBookingStatuses = validSelectedMovements.filter((id) => {
      const movement = totalMovements.find((m) => m.id === id);
      return movement?.job.bookingStatus?.toLowerCase() !== "confirmed";
    });

    if (invalidBookingStatuses.length > 0) {
      toast.error("Only confirmed bookings can be dispatched.");
      return;
    }

    // ✅ Check if any selected movement is not in 'Assigned' status
    const notAssignedMovements = validSelectedMovements.filter((id) => {
      const movement = totalMovements.find((m) => m.id === id);
      return movement?.status?.toLowerCase() !== "assigned";
    });

    if (notAssignedMovements.length > 0) {
      toast.error("Only 'Assigned' movements can be dispatched.");
      return;
    }

    // ✅ All checks passed → Dispatch
    dispatchMovementsMutation(validSelectedMovements);

    const updatedStatusMap = { ...movementStatusMap };
    validSelectedMovements.forEach((id) => {
      updatedStatusMap[id] = "Dispatched";
    });
    setSelectedMovements([]);
  };
  // ACCEPT MOVEMENTS LOGIC
  const acceptMovements = () => {
    const assignedMovements = selectedMovements.filter((id) => {
      const driver = getDriverData(id);
      return !!driver;
    });

    if (assignedMovements.length === 0) {
      toast.error("Only assigned movements can be accepted.");
      return;
    }

    const alreadyAccepted = assignedMovements.filter((id) => {
      const movement = totalMovements.find((m) => m.id === id);
      return movement?.status?.toLowerCase() === "accepted";
    });

    const notAccepted = assignedMovements.filter(
      (id) => !alreadyAccepted.includes(id)
    );

    if (notAccepted.length === 0) {
      if (alreadyAccepted.length > 0 && assignedMovements.length < selectedMovements.length) {
        toast.error("Some movements are already accepted, and others are unassigned.");
      } else {
        toast.error("All selected movements are already accepted.");
      }
      return;
    }

    const invalidBooking = notAccepted.filter((id) => {
      const movement = totalMovements.find((m) => m.id === id);
      return movement?.job.bookingStatus?.toLowerCase() !== "confirmed";
    });

    if (invalidBooking.length > 0) {
      toast.error("Only movements with confirmed bookings can be accepted.");
      return;
    }

    const acceptableMovements = notAccepted.filter((id) => {
      const movement = totalMovements.find((m) => m.id === id);
      const status = movement?.status?.toLowerCase();
      return status === "assigned" || status === "dispatched";
    });

    if (acceptableMovements.length === 0) {
      toast.error("No acceptable movements found (only 'Assigned' or 'Dispatched' allowed).");
      return;
    }

    acceptMovementsMutation(acceptableMovements);

    const updatedStatusMap = { ...movementStatusMap };
    acceptableMovements.forEach((id) => {
      updatedStatusMap[id] = "Accepted";
    });

    setSelectedMovements([]);
  };
  // COMPLETE MOVEMENT LOGIC
  const completeMovements = () => {
    const validMovements = selectedMovements.filter((id) => {
      const movement = totalMovements.find((m) => m.id === id);
      return movement?.status?.toLowerCase() === "accepted";
    });

    if (validMovements.length === 0) {
      toast.error("Only movements with 'Accepted' status can be completed.");
      return;
    }

    setCompletableMovements(validMovements);
    setShowCompleteConfirm(true); // open confirmation modal
  };

  // INCOMPLETE MOCEMENT LOGIC
  const incompleteMovements = () => {
    const revertableMovements = selectedMovements.filter((id) => {
      const movement = totalMovements.find((m) => m.id === id);
      return movement?.status?.toLowerCase() === "completed";
    });

    if (revertableMovements.length === 0) {
      toast.error("Only movements with 'Completed' status can be reverted to Incomplete.");
      return;
    }

    incompleteMovementsMutation(revertableMovements);

    const updatedStatusMap = { ...movementStatusMap };
    revertableMovements.forEach((id) => {
      updatedStatusMap[id] = "Accepted"; // or previous status if you store it
    });

    setSelectedMovements([]);
  };

  const confirmCompleteMovements = () => {
    completeMovementsMutation(completableMovements);

    const updatedStatusMap = { ...movementStatusMap };
    completableMovements.forEach((id) => {
      updatedStatusMap[id] = "Completed";
    });

    setSelectedMovements([]);
    setShowCompleteConfirm(false);
  };

  // ✅ Bulk allocation state
  const [showBulkAllocateModal, setShowBulkAllocateModal] = useState(false);
  const [bulkAllocateType, setBulkAllocateType] = useState<"driver" | "vehicle">("driver");

  // ✅ Allocate function for bulk assignment
  const handleAllocate = (type: "allocate_driver" | "allocate_vehicle") => {
    if (selectedMovements.length === 0) {
      toast.error("Please select movements to allocate.");
      return;
    }

    if (type === "allocate_driver") {
      setBulkAllocateType("driver");
      setShowBulkAllocateModal(true);
    } else if (type === "allocate_vehicle") {
      setBulkAllocateType("vehicle");
      setShowBulkAllocateModal(true);
    }
  };

  const onReset = () => {
    resetMovements(selectedMovements, {
      onSuccess: (response) => {
        if (response.success) {
          setSelectedMovements([]);
          selectedMovements.forEach(movementId => {
            setDriverData(movementId, null);
            setVehicleData(movementId, null);
          });
          resetAll();
          // Close the modal
          setResetModalOpen(false);
          toast.success(`Successfully reset ${response.updated} movement(s)`);
        }
      },
      onError: (error) => {
        console.error('Reset failed:', error);
        toast.error('Failed to reset movements. Please try again.');
      }
    });
  };
  // ✅ PDF Download function - now supports both single and bulk downloads
  const handlePdfDownload = async () => {
    if (selectedMovements.length === 0) {
      toast.error("Please select at least one movement to download.");
      return;
    }

    if (selectedMovementDetails.length === 0) {
      toast.error("No movement data available for PDF generation.");
      return;
    }

    setIsGeneratingPdf(true);

    try {
      if (selectedMovements.length === 1) {
        // Single movement - use API route for better server-side generation
        toast.loading("Generating work ticket...", { id: 'single-pdf-generation' });

        const movement = selectedMovementDetails[0];
        const jobId = movement.id; // This is the job ID
        const movementId = movement.journeys[0]?.movement?.id;

        if (!jobId || !movementId) {
          throw new Error("Invalid movement data");
        }

        const workTicketId = `job-${jobId}-movement-${movementId}`;
        const response = await fetch(`/api/generate-pdf?type=work-ticket&id=${workTicketId}`);

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || 'Failed to generate PDF');
        }

        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `work-ticket-${workTicketId}.pdf`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);

        toast.dismiss('single-pdf-generation');
        toast.success('Work ticket downloaded successfully');
        setIsGeneratingPdf(false);
      } else {
        // Multiple movements - use same server-side template for all
        await handleBulkDownloadWithServerTemplate();
      }
    } catch (error) {
      toast.dismiss('single-pdf-generation');
      toast.error('Failed to download PDF. Please try again.');
      setIsGeneratingPdf(false);
    }
  };

  const handleBulkDownloadWithServerTemplate = async () => {
    let successCount = 0;
    let errorCount = 0;

    try {
      const totalMovements = selectedMovementDetails.length;

      // Validate we have movements to process
      if (totalMovements === 0) {
        toast.error('No movements selected for download');
        setIsGeneratingPdf(false);
        return;
      }

      // Show initial loading message
      toast.loading(`Generating ${totalMovements} work tickets...`, { id: 'bulk-pdf-generation' });

      // Use the existing single download API multiple times and combine with pdf-lib
      const { PDFDocument } = await import('pdf-lib');
      const combinedPdf = await PDFDocument.create();

      for (let i = 0; i < selectedMovementDetails.length; i++) {
        const movement = selectedMovementDetails[i];
        const jobId = movement.id;
        const movementId = movement.journeys[0]?.movement?.id;

        if (!jobId || !movementId) {
          errorCount++;
          continue;
        }

        try {
          // Update progress
          toast.loading(`Generating work ticket ${i + 1} of ${totalMovements}...`, { id: 'bulk-pdf-generation' });

          const workTicketId = `job-${jobId}-movement-${movementId}`;

          // Get individual PDF using existing working single download API
          const response = await fetch(`/api/generate-pdf?type=work-ticket&id=${workTicketId}`);
          if (!response.ok) {
            errorCount++;
            continue;
          }

          const pdfBytes = await response.arrayBuffer();
          const pdf = await PDFDocument.load(pdfBytes);
          const pages = await combinedPdf.copyPages(pdf, pdf.getPageIndices());
          pages.forEach(page => combinedPdf.addPage(page));
          successCount++;
        } catch (individualError) {
          // Log individual PDF generation error but continue with others
          errorCount++;
          continue;
        }
      }

      // Check if we have any successful PDFs to combine
      if (successCount === 0) {
        toast.dismiss('bulk-pdf-generation');
        toast.error('Failed to generate any work tickets. Please try again.');
        setIsGeneratingPdf(false);
        return;
      }

      // Show combining message
      toast.loading(`Combining ${successCount} work tickets...`, { id: 'bulk-pdf-generation' });

      // Download the combined PDF
      const finalPdfBytes = await combinedPdf.save();
      const blob = new Blob([finalPdfBytes], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `work-tickets-${successCount}-movements.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      // Dismiss loading and show appropriate success message
      toast.dismiss('bulk-pdf-generation');

      if (errorCount > 0) {
        toast.success(`${successCount} work tickets downloaded successfully (${errorCount} failed)`);
      } else {
        toast.success(`${successCount} work tickets downloaded successfully`);
      }

      setIsGeneratingPdf(false);
    } catch (error) {
      toast.dismiss('bulk-pdf-generation');
      toast.error('Failed to generate bulk PDF. Please try again.');
      setIsGeneratingPdf(false);
    }
  };

  const getUnassignableErrorMessageForAccept = () => {
    const unassignable = selectedMovements.filter((id) => {
      const driver = getDriverData(id);
      return !driver;
    });

    if (unassignable.length === 0) return null;

    return `${unassignable.length} selected movement${unassignable.length > 1 ? "s are" : " is"} missing a driver. Please assign both before accepting.`;
  };

  // TABLE LOGIC
  const paginatedMovements = totalMovements;
  const pageCount = Math.ceil((total ?? 0) / limit);

  const table = {
    getState: () => ({ pagination: { pageIndex: page - 1, pageSize: limit } }),
    getPageCount: () => pageCount,
    setPageIndex: (index: number) => setPage(index + 1),
    setPageSize: (size: number) => {
      setLimit(size);
      setPage(1);
    },
    getCanPreviousPage: () => page > 1,
    previousPage: () => setPage(Math.max(page - 1, 1)),
    nextPage: () => setPage(Math.min(page + 1, pageCount)),
    getCanNextPage: () => page < pageCount,
  };

  // SET INITIAL DRIVER / VEHICLE
  useEffect(() => {
    totalMovements.forEach((movement: Movement) => {
      const movementId = movement.id;

      // Set driver if not already set AND not manually unassigned
      if (
        movement.driver?.length &&
        !getDriverData(movementId) &&
        !manuallyUnassigned.drivers.has(movementId)
      ) {
        const driver = movement.driver[0]; // Assuming only one assigned driver
        const driverName = [driver.firstName, driver.lastName].filter(Boolean).join(" ");
        setDriverData(movementId, {
          driver: driver.id,
          driverName,
          notes: "",
        });
      }

      // Set vehicle if not already set AND not manually unassigned
      if (
        movement.vehicle?.length &&
        !getVehicleData(movementId) &&
        !manuallyUnassigned.vehicles.has(movementId)
      ) {
        const vehicle = movement.vehicle[0]; // Assuming only one assigned vehicle
        const vehicleName = vehicle.nickname || vehicle.registrationNumber || "";
        const vehicleClass = vehicle.className || "";
        setVehicleData(movementId, {
          vehicle: vehicle.id,
          vehicleName,
          vehicleClass
        });
      }
    });
  }, [totalMovements, manuallyUnassigned]);

  // Get selectable movements (non-dispatched)
  const selectableMovements = paginatedMovements.filter((m) => m.status?.toLowerCase() !== "dispatched");
  const selectableIds = selectableMovements.map((m) => m.id);

  // Check if all selectable movements are selected
  const allSelectableSelected = selectableIds.length > 0 && selectableIds.every(id => selectedMovements.includes(id));
  const someSelectableSelected = selectableIds.some(id => selectedMovements.includes(id));

  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);

  return (
    <div className="w-full">
      {isLoading ? (
        <div className="flex justify-center items-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      ) : (
        <>
          <div className="rounded-xl overflow-hidden border border-gray-200 shadow-sm bg-white">
            <Table className="w-full">
              <TableHeader className="bg-gradient-to-r from-gray-50 to-gray-100 border-b border-gray-200">
                <TableRow className="hover:bg-transparent">
                  {columns.map((column, index) => (
                    <TableHead
                      key={index}
                      className={cn(
                        "font-semibold text-gray-800 h-12 pr-3 text-xs uppercase tracking-wide border-r border-gray-200 last:border-r-0 bg-gradient-to-r from-gray-50 to-gray-100",
                        column.className
                      )}
                    >
                      {column.isCheckbox ? (
                        <div className="flex justify-center items-center h-full">
                          <Checkbox
                            checked={allSelectableSelected}
                            indeterminate={someSelectableSelected && !allSelectableSelected}
                            disabled={isInteractionDisabled || selectableIds.length === 0}
                            onCheckedChange={(checked) => {
                              if (checked) {
                                setSelectedMovements(selectableIds);
                              } else {
                                setSelectedMovements([]);
                              }
                            }}
                            className="ring-offset-0 h-4 w-4 mr-2"
                          />
                        </div>
                      ) : (
                        column.label
                      )}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody className="bg-white divide-y divide-gray-100">
                {totalMovements.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={columns.length}
                      className="text-center py-12 text-gray-500"
                    >
                      <div className="flex flex-col items-center gap-2">
                        <div className="text-lg">📅</div>
                        <div className="font-medium">No movements found</div>
                        <div className="text-sm">Try adjusting your filters or date selection</div>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  groupedJobJourneyMovements.map(
                    ({ jobJourneyKey, movements: currentJobJourneyMovements }, index) => {
                      return currentJobJourneyMovements.map((item, movementIndex) => {
                        const isFirstMovementInGroup = movementIndex === 0;
                        const showJobInfo = isFirstMovementInGroup;
                        const driverData = getDriverData(item.id);
                        const vehicleData = getVehicleData(item.id);

                        return (
                          <TableRow
                            key={item.id}
                            className={cn(
                              "hover:bg-gray-50 transition-all duration-200 group h-16 border-b border-gray-100",
                              item.journey?.isReturn && "bg-gradient-to-r from-orange-50 to-orange-50/50 hover:from-orange-100 hover:to-orange-50 border-l-3 border-l-orange-500 shadow-sm",
                              selectedMovements.includes(item.id) && "bg-gradient-to-r from-blue-50 to-blue-50/50 hover:from-blue-100 hover:to-blue-50 ring-1 ring-blue-200",
                              index % 2 === 0 ? "bg-white" : "bg-gray-25"
                            )}
                          >
                            {showJobInfo && (
                              <>
                                {/* Job ID */}
                                <TableCell rowSpan={currentJobJourneyMovements.length} className="px-3 py-4 border-r border-gray-100">
                                  <div className="text-center space-y-1">
                                    <div
                                      className="text-sm font-mono font-bold text-blue-600 cursor-pointer hover:text-blue-800 hover:underline transition-colors"
                                      onClick={() => {
                                        const jobId = item.job.id;
                                        const isQuote = item.job.bookingStatus?.toLowerCase() === "new";
                                        const route = isQuote
                                          ? `/tms/jobs/quotes/${jobId}`
                                          : `/tms/jobs/bookings/${jobId}`;
                                        router.push(route);
                                      }}
                                    >
                                      {item.job.jobId}
                                    </div>
                                    {item.job.customerBusiness && (
                                      <div className="text-xs font-semibold text-gray-800 truncate">
                                        {item.job.customerBusiness}
                                      </div>
                                    )}
                                    <div className="text-xs font-medium text-gray-700 truncate">
                                      {item.job.customer.split(' ')[0]}
                                    </div>
                                    {item.job.customerReference && (
                                      <div className="text-xs text-gray-400 truncate">
                                        Ref: {item.job.customerReference.slice(0, 6)}
                                      </div>
                                    )}
                                  </div>
                                </TableCell>

                                {/* Stacked Booking & Invoice Status */}
                                <TableCell rowSpan={currentJobJourneyMovements.length} className="px-3 py-4 border-r border-gray-100">
                                  <div className="flex flex-col items-center space-y-1">
                                    <Badge className={cn(
                                      "text-xs px-2 py-0.5 font-semibold shadow-sm border w-full text-center",
                                      getBookingStatusClass(item.job.bookingStatus || "")
                                    )}>
                                      {getBookingStatusLabel(item.job.bookingStatus || "")}
                                    </Badge>
                                    <Badge className={cn(
                                      "text-xs px-2 py-0.5 font-semibold shadow-sm border w-full text-center",
                                      getInvoiceStatusClass(
                                        item.job.invoiceStatus || "",
                                        // Business customers show black for unpaid (credit terms)
                                        !!item.job.customerBusiness
                                      )
                                    )}>
                                      {getInvoiceStatusLabel(item.job.invoiceStatus || "")}
                                    </Badge>
                                  </div>
                                </TableCell>
                              </>
                            )}

                            {/* Checkbox */}
                            <TableCell className="!pr-2 py-4 border-r border-gray-100">
                              <div className="flex justify-center items-center h-full min-h-[2rem]">
                                <Checkbox
                                  checked={selectedMovements.includes(item.id)}
                                  disabled={item.job.bookingStatus?.toLowerCase() === 'new' || item.job.bookingStatus?.toLowerCase() === 'cancelled'}
                                  onCheckedChange={() =>
                                    setSelectedMovements((prev) =>
                                      prev.includes(item.id)
                                        ? prev.filter((id) => id !== item.id)
                                        : [...prev, item.id]
                                    )
                                  }
                                  className="ring-offset-0 h-4 w-4"
                                />
                              </div>
                            </TableCell>

                            {/* Time */}
                            <TableCell className="px-3 py-4 border-r border-gray-100">
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <div className="text-center space-y-1 cursor-pointer hover:bg-gray-50 rounded-md p-1 transition-colors">
                                    <div className="text-sm font-bold text-gray-900">
                                      <DateDisplay
                                        date={item.journey?.pickup?.arrivalDate || item.dateTime}
                                        operatorTimeZone={operatorTimeZone}
                                        format="HH:mm"
                                      />
                                    </div>
                                    <div className="text-xs font-medium text-gray-500">
                                      <DateDisplay
                                        date={item.journey?.pickup?.arrivalDate || item.dateTime}
                                        operatorTimeZone={operatorTimeZone}
                                        format="MMM dd"
                                      />
                                    </div>
                                  </div>
                                </TooltipTrigger>
                                <TooltipContent side="top" className="bg-gray-900 text-white border-gray-700">
                                  <div className="text-sm font-medium">
                                    📅 Primary Movement Time
                                    <div className="text-xs text-gray-300 mt-1">
                                      <DateDisplay
                                        date={item.journey?.pickup?.arrivalDate || item.dateTime}
                                        operatorTimeZone={operatorTimeZone}
                                        format="cccc, MMM dd, yyyy 'at' HH:mm"
                                      />
                                    </div>
                                  </div>
                                </TooltipContent>
                              </Tooltip>
                            </TableCell>

                            {/* Route - Pickup → Destination */}
                            <TableCell className="px-3 py-4 border-r border-gray-100">
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <div className="flex items-center gap-2 cursor-pointer hover:bg-gray-50 rounded-md p-1 transition-colors">
                                    <div className="flex-1 min-w-0">
                                      <div className="text-sm font-semibold text-gray-900 truncate">
                                        {truncateAddress(item.journey?.pickup)}
                                      </div>
                                      <div className="text-xs text-green-600 font-medium">Collection</div>
                                    </div>
                                    <div className="flex items-center gap-1 text-gray-400 text-sm shrink-0 px-1">
                                      <ArrowRight className="h-4 w-4" />
                                      {((item.journey?.viaPickups && item.journey.viaPickups.length > 0) ||
                                        (item.journey?.viaDropOffs && item.journey.viaDropOffs.length > 0)) && (
                                          <MapPin className="h-3 w-3 text-orange-500" />
                                        )}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                      <div className="text-sm font-semibold text-gray-900 truncate">
                                        {truncateAddress(item.journey?.destination)}
                                      </div>
                                      <div className="text-xs text-blue-600 font-medium">Destination</div>
                                    </div>
                                  </div>
                                </TooltipTrigger>
                                <TooltipContent side="top" className="max-w-sm bg-white border border-gray-200 shadow-lg">
                                  <div className="text-sm space-y-3 p-2">
                                    <div className="font-semibold text-gray-900 border-b border-gray-200 pb-2">Journey Timeline</div>

                                    {/* Vehicle Requirements */}
                                    <div className="space-y-1">
                                      <div className="font-medium text-purple-600">🚗 Vehicle Requirements</div>
                                      <div className="text-xs text-gray-700 ml-4 space-y-2">
                                        {/* Debug logging */}


                                        {/* Vehicle Class */}
                                        {item.journey?.vehicleClass?.name ? (
                                          <div className="flex items-center gap-2">
                                            <span className="bg-purple-100 text-purple-800 px-3 py-1 rounded-md text-sm font-semibold">
                                              {item.journey.vehicleClass.name}
                                            </span>
                                            <span className="text-xs text-gray-500">({item.pass} passengers)</span>
                                          </div>
                                        ) : (
                                          <div className="flex items-center gap-2">
                                            <span className="text-gray-600">Passengers: <span className="font-semibold">{item.pass}</span></span>
                                            <span className="bg-gray-100 text-gray-600 px-2 py-0.5 rounded text-xs">
                                              No class specified
                                            </span>
                                          </div>
                                        )}

                                        {/* Luggage Information */}
                                        {item.journey?.luggageTypes && item.journey.luggageTypes.length > 0 && (
                                          <div className="flex items-start gap-2">
                                            <span className="text-gray-600 text-xs">Luggage:</span>
                                            <div className="flex flex-wrap gap-1">
                                              {item.journey.luggageTypes.map((luggage: any, idx: number) => (
                                                <span key={idx} className="bg-blue-50 text-blue-700 px-2 py-0.5 rounded text-xs">
                                                  {luggage.name || luggage}
                                                </span>
                                              ))}
                                            </div>
                                          </div>
                                        )}

                                        {/* Notes */}
                                        {item.journey?.notes && (
                                          <div className="flex items-start gap-2">
                                            <span className="text-gray-600 text-xs">Notes:</span>
                                            <span className="text-xs text-gray-700 italic bg-gray-50 px-2 py-1 rounded">
                                              {item.journey.notes}
                                            </span>
                                          </div>
                                        )}
                                      </div>
                                    </div>

                                    {/* Collection Address */}
                                    {item.journey?.pickup && (
                                      <div className="space-y-1">
                                        <div className="font-medium text-green-600">📍 Collection</div>
                                        <div className="text-xs text-gray-700 ml-4">
                                          <div>{formatAddressOnly(item.journey.pickup)}</div>
                                          {item.journey.pickup.arrivalDate && (
                                            <div className="text-blue-600 mt-1">
                                              Arrival: <DateDisplay
                                                date={item.journey.pickup.arrivalDate}
                                                operatorTimeZone={operatorTimeZone}
                                                format="MMM dd, HH:mm"
                                              />
                                            </div>
                                          )}
                                          {item.journey.pickup.departureDate && (
                                            <div className="text-orange-600 mt-1">
                                              Departure: <DateDisplay
                                                date={item.journey.pickup.departureDate}
                                                operatorTimeZone={operatorTimeZone}
                                                format="MMM dd, HH:mm"
                                              />
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    )}

                                    {/* Via Stops */}
                                    {item.journey?.viaPickups?.map((viaPickup, index) => (
                                      <div key={`via-pickup-${index}`} className="space-y-1">
                                        <div className="font-medium text-orange-600">🚏 Via Collection {index + 1}</div>
                                        <div className="text-xs text-gray-700 ml-4">
                                          <div>{formatAddress(viaPickup)}</div>
                                          {viaPickup.arrivalDate && (
                                            <div className="text-blue-600 mt-1">
                                              Arrival: <DateDisplay
                                                date={viaPickup.arrivalDate}
                                                operatorTimeZone={operatorTimeZone}
                                                format="MMM dd, HH:mm"
                                              />
                                            </div>
                                          )}
                                          {viaPickup.departureDate && (
                                            <div className="text-orange-600 mt-1">
                                              Departure: <DateDisplay
                                                date={viaPickup.departureDate}
                                                operatorTimeZone={operatorTimeZone}
                                                format="MMM dd, HH:mm"
                                              />
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    ))}

                                    {/* Stops */}
                                    {item.journey?.viaDropOffs?.map((viaDropOff, index) => (
                                      <div key={`via-dropoff-${index}`} className="space-y-1">
                                        <div className="font-medium text-red-600">🚏 Stop {index + 1}</div>
                                        <div className="text-xs text-gray-700 ml-4">
                                          <div>{formatAddress(viaDropOff)}</div>
                                          {viaDropOff.arrivalDate && (
                                            <div className="text-blue-600 mt-1">
                                              Arrival: <DateDisplay
                                                date={viaDropOff.arrivalDate}
                                                operatorTimeZone={operatorTimeZone}
                                                format="MMM dd, HH:mm"
                                              />
                                            </div>
                                          )}
                                          {viaDropOff.departureDate && (
                                            <div className="text-orange-600 mt-1">
                                              Departure: <DateDisplay
                                                date={viaDropOff.departureDate}
                                                operatorTimeZone={operatorTimeZone}
                                                format="MMM dd, HH:mm"
                                              />
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    ))}

                                    {/* Destination Address */}
                                    {item.journey?.destination && (
                                      <div className="space-y-1">
                                        <div className="font-medium text-blue-600">🎯 Destination</div>
                                        <div className="text-xs text-gray-700 ml-4">
                                          <div>{formatAddress(item.journey.destination)}</div>
                                          {item.journey.destination.arrivalDate && (
                                            <div className="text-blue-600 mt-1">
                                              Arrival: <DateDisplay
                                                date={item.journey.destination.arrivalDate}
                                                operatorTimeZone={operatorTimeZone}
                                                format="MMM dd, HH:mm"
                                              />
                                            </div>
                                          )}
                                          {item.journey.destination.departureDate && (
                                            <div className="text-orange-600 mt-1">
                                              Departure: <DateDisplay
                                                date={item.journey.destination.departureDate}
                                                operatorTimeZone={operatorTimeZone}
                                                format="MMM dd, HH:mm"
                                              />
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                </TooltipContent>
                              </Tooltip>
                            </TableCell>

                            {/* Journey Type */}
                            <TableCell className="px-3 py-4 border-r border-gray-100">
                              <div className="flex justify-center">
                                {item.journey?.isReturn ? (
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <div className="cursor-pointer p-1 rounded-full hover:bg-red-50 transition-colors">
                                        <ArrowLeftRight className="h-5 w-5 text-red-600 hover:text-red-700" />
                                      </div>
                                    </TooltipTrigger>
                                    <TooltipContent side="top" className="bg-red-600 text-white border-red-400">
                                      <div className="text-sm font-medium">
                                        🔄 RETURN DEPARTURE
                                        <p className="text-xs mt-1">
                                          {item.journey?.returnPickup?.departureDate ? (
                                            <DateDisplay
                                              date={item.journey.returnPickup.departureDate}
                                              operatorTimeZone={operatorTimeZone}
                                              format="MMM dd, yyyy HH:mm"
                                            />
                                          ) : (
                                            "Return time not set"
                                          )}
                                        </p>
                                      </div>
                                    </TooltipContent>
                                  </Tooltip>
                                ) : (
                                  <div className="p-1">
                                    <ArrowRight className="h-5 w-5 text-gray-400" />
                                  </div>
                                )}
                              </div>
                            </TableCell>

                            {/* Passengers */}
                            <TableCell className="px-3 py-4 border-r border-gray-100 text-center">
                              <div className="text-sm font-bold text-gray-900 bg-gray-100 rounded-full h-8 w-8 flex items-center justify-center mx-auto">
                                {item.pass}
                              </div>
                            </TableCell>

                            {/* Driver */}
                            <TableCell className="px-3 py-4 border-r border-gray-100">
                              <div className="flex items-center justify-center">
                                {driverData ? (
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <div>
                                        <AssignEntityModal
                                          type="driver"
                                          data={{
                                            ...driverData,
                                            notes: item.driver[0]?.notes || ""
                                          }}
                                          movementId={item.id}
                                          onSave={(val) => setDriverData(item.id, val)}
                                          // ✅ Disable when movement status is "confirmed" (or any other condition)
                                          disabled={
                                            item.status?.toLowerCase() === 'confirmed' ||
                                            item.job.bookingStatus?.toLowerCase() === 'new' ||
                                            item.job.bookingStatus?.toLowerCase() === 'cancelled' ||
                                            item.status?.toLowerCase() === 'completed'
                                          }
                                          trigger={
                                            <Avatar className={cn(
                                              "h-8 w-8 transition-all shadow-sm",
                                              // ✅ Add visual indication when disabled
                                              item.status?.toLowerCase() === 'confirmed'
                                                ? "cursor-not-allowed opacity-50"
                                                : "cursor-pointer hover:ring-2 hover:ring-blue-200"
                                            )}>
                                              <AvatarFallback className={cn(
                                                "text-sm font-bold",
                                                item.status === "Accepted"
                                                  ? "bg-green-100 text-green-700"
                                                  : item.status === "Assigned"
                                                    ? "bg-orange-100 text-orange-700"
                                                    : "bg-red-100 text-red-700"
                                              )}>
                                                {(driverData.driverName || "")
                                                  .split(" ")
                                                  .map((s: string) => s[0])
                                                  .join("")
                                                  .toUpperCase()
                                                  .slice(0, 1)}
                                              </AvatarFallback>
                                            </Avatar>
                                          }
                                        />
                                      </div>
                                    </TooltipTrigger>
                                    <TooltipContent side="top" className="bg-gray-900 text-white border-gray-700">
                                      <div className="text-sm font-medium">
                                        {driverData.driverName}
                                        <div className="text-xs text-gray-300 mt-1">
                                          Status: {item.status}
                                        </div>
                                        {item.driver[0]?.notes && (
                                          <div className="text-xs text-gray-300 mt-1 max-w-48 break-words whitespace-normal">
                                            <span className="font-medium">Notes:</span> {item.driver[0].notes}
                                          </div>
                                        )}
                                      </div>
                                    </TooltipContent>
                                  </Tooltip>
                                ) : (
                                  <AssignEntityModal
                                    type="driver"
                                    data={driverData}
                                    // ✅ Disable when movement status is "confirmed" (or any other condition)
                                    disabled={
                                      item.status?.toLowerCase() === 'confirmed' ||
                                      item.job.bookingStatus?.toLowerCase() === 'new' ||
                                      item.job.bookingStatus?.toLowerCase() === 'cancelled' ||
                                      item.status?.toLowerCase() === 'completed'
                                    }
                                    movementId={item.id}
                                    onSave={(val) => setDriverData(item.id, val)}
                                    trigger={
                                      <div className={cn(
                                        "h-8 w-8 rounded-full border-2 border-dashed flex items-center justify-center transition-all",
                                        // ✅ Add visual indication when disabled
                                        item.status?.toLowerCase() === 'confirmed'
                                          ? "border-gray-200 cursor-not-allowed opacity-50"
                                          : "border-gray-300 hover:border-blue-400 hover:bg-blue-50 cursor-pointer"
                                      )}>
                                        <CirclePlus className={cn(
                                          "h-4 w-4",
                                          item.status?.toLowerCase() === 'confirmed'
                                            ? "text-gray-300"
                                            : "text-gray-400 hover:text-blue-500"
                                        )} />
                                      </div>
                                    }
                                  />
                                )}
                              </div>
                            </TableCell>

                            {/* Vehicle */}
                            <TableCell className="px-3 py-4 border-r border-gray-100">
                              <div className="flex items-center justify-center">
                                {vehicleData ? (
                                  <AssignEntityModal
                                    type="vehicle"
                                    data={vehicleData}
                                    movementId={item.id}
                                    onSave={(val) => setVehicleData(item.id, val)}
                                    // ✅ Disable when movement status is "confirmed" (or any other condition)
                                    disabled={
                                      item.status?.toLowerCase() === 'confirmed' ||
                                      item.job.bookingStatus?.toLowerCase() === 'new' ||
                                      item.job.bookingStatus?.toLowerCase() === 'cancelled' ||
                                      item.status?.toLowerCase() === 'completed'
                                    }
                                    trigger={
                                      <div className={cn(
                                        "text-center transition-colors",
                                        // ✅ Add visual indication when disabled
                                        item.status?.toLowerCase() === 'confirmed'
                                          ? "cursor-not-allowed opacity-50"
                                          : "cursor-pointer hover:bg-gray-50 rounded-md p-1"
                                      )}>
                                        <div className="text-xs font-semibold text-gray-900 truncate max-w-[60px]">
                                          {vehicleData.vehicleName || vehicleData.registrationNumber}
                                        </div>
                                        {vehicleData.className && (
                                          <div className={cn(
                                            "text-xs font-medium truncate px-1 rounded",
                                            vehicleData.className === item.journey?.vehicleClass?.name
                                              ? 'text-green-700 bg-green-50'
                                              : 'text-blue-600 bg-blue-50'
                                          )}>
                                            {vehicleData.className}
                                            {vehicleData.className === item.journey?.vehicleClass?.name && ' ✓'}
                                          </div>
                                        )}
                                      </div>
                                    }
                                  />
                                ) : (
                                  <AssignEntityModal
                                    type="vehicle"
                                    data={vehicleData}
                                    // ✅ Disable when movement status is "confirmed" (or any other condition)
                                    disabled={
                                      item.status?.toLowerCase() === 'confirmed' ||
                                      item.job.bookingStatus?.toLowerCase() === 'new' ||
                                      item.job.bookingStatus?.toLowerCase() === 'cancelled' ||
                                      item.status?.toLowerCase() === 'completed'
                                    }
                                    movementId={item.id}
                                    onSave={(val) => setVehicleData(item.id, val)}
                                    trigger={
                                      <div className="text-center transition-colors">
                                        <div className={cn(
                                          "h-8 w-8 rounded-full border-2 border-dashed flex items-center justify-center mx-auto",
                                          // ✅ Add visual indication when disabled
                                          item.status?.toLowerCase() === 'confirmed'
                                            ? "border-gray-200 cursor-not-allowed opacity-50"
                                            : "border-gray-300 hover:border-blue-400 cursor-pointer"
                                        )}>
                                          <CirclePlus className={cn(
                                            "h-4 w-4",
                                            item.status?.toLowerCase() === 'confirmed'
                                              ? "text-gray-300"
                                              : "text-gray-400 hover:text-blue-500"
                                          )} />
                                        </div>
                                        {item.journey?.vehicleClass?.name && (
                                          <div className="text-xs text-purple-600 font-medium mt-1 bg-purple-50 px-1 rounded">
                                            {item.journey.vehicleClass.name}
                                          </div>
                                        )}
                                      </div>
                                    }
                                  />
                                )}
                              </div>
                            </TableCell>

                            {/* Movement Status */}
                            <TableCell className="px-3 py-4 border-r border-gray-100">
                              <div className="flex justify-center">
                                <Badge className={cn(
                                  "text-xs px-2 py-1 font-semibold shadow-sm border",
                                  getStatusClass(item.status)
                                )}>
                                  {item.status}
                                </Badge>
                              </div>
                            </TableCell>

                            {/* Action */}
                            <TableCell className="px-3 py-4">
                              <div className="flex justify-center">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-8 w-8 p-0 hover:bg-blue-50 rounded-full"
                                  onClick={() => {
                                    const route = item.job.bookingStatus?.toLowerCase() === "new"
                                      ? `/tms/jobs/quotes/${item.job.id}`
                                      : `/tms/jobs/bookings/${item.job.id}`;
                                    window.open(route, '_blank');
                                  }}
                                >
                                  <Eye className="h-4 w-4 text-gray-400 hover:text-blue-500" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      });
                    }
                  )
                )}
              </TableBody>
            </Table>
          </div>

          {/* Modern Pagination */}
          <div className="flex items-center justify-between px-6 py-4 bg-gradient-to-r from-gray-50 to-gray-100 border-t border-gray-200">
            <div className="flex items-center gap-4">
              <div className="text-sm text-gray-700">
                <span className="font-medium">{((page - 1) * limit) + 1}</span>
                {" - "}
                <span className="font-medium">{Math.min(page * limit, total || 0)}</span>
                {" of "}
                <span className="font-medium">{total || 0}</span>
                {" Jobs"}
              </div>

              <div className="flex items-center gap-2">
                <Label htmlFor="pageSize" className="text-sm text-gray-600">Show:</Label>
                <Select
                  value={limit.toString()}
                  onValueChange={(value) => {
                    setLimit(parseInt(value));
                    setPage(1);
                  }}
                >
                  <SelectTrigger id="pageSize" className="w-20 h-8">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="10">10</SelectItem>
                    <SelectItem value="25">25</SelectItem>
                    <SelectItem value="50">50</SelectItem>
                    <SelectItem value="100">100</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(1)}
                disabled={page <= 1}
                className="h-8 px-2"
              >
                <ChevronsLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(page - 1)}
                disabled={page <= 1}
                className="h-8 px-2"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>

              <div className="flex items-center gap-1 mx-2">
                <span className="text-sm text-gray-600">Page</span>
                <span className="text-sm font-medium">{page}</span>
                <span className="text-sm text-gray-600">of</span>
                <span className="text-sm font-medium">{Math.ceil((total || 0) / limit)}</span>
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(page + 1)}
                disabled={page >= Math.ceil((total || 0) / limit)}
                className="h-8 px-2"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(Math.ceil((total || 0) / limit))}
                disabled={page >= Math.ceil((total || 0) / limit)}
                className="h-8 px-2"
              >
                <ChevronsRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </>
      )}
      {/* CONFIRMATION MODALS */}
      <ResetConfirmationModal
        open={showResetConfirm}
        onOpenChange={setShowResetConfirm}
        onConfirm={() => {
          setSelectedMovements([]);
          resetAll();
          setShowResetConfirm(false);
          toast("All selected movements, drivers, and vehicles have been cleared.",);
        }}
      />
      <CompleteConfirmationModal
        open={showCompleteConfirm}
        onOpenChange={setShowCompleteConfirm}
        onConfirm={confirmCompleteMovements}
      />
      {/* BAR */}
      <SelectedMovementsBar
        selectedCount={selectedMovements.length}
        selectedMovements={selectedMovementDetails}
        onAccept={acceptMovements}
        onDispatch={dispatchMovements}
        onReset={onReset}
        onAllocate={handleAllocate}
        onComplete={completeMovements}
        onIncomplete={incompleteMovements}
        onDownloadPdf={handlePdfDownload}
        errorMessage={getUnassignableErrorMessage()}
        loading={dispatchMovementsMutation.isPending || acceptMovementsMutation.isPending}
        isGeneratingPdf={isGeneratingPdf}
      />

      {/* Bulk Allocation Modal */}
      <BulkAllocateModal
        open={showBulkAllocateModal}
        onOpenChange={setShowBulkAllocateModal}
        type={bulkAllocateType}
        selectedMovements={selectedMovements}
        onSuccess={() => {
          // Refresh data after successful bulk assignment
          // window.location.reload(); // Simple refresh - could be optimized
          setSelectedMovements([]);
        }}
      />


    </div>
  );
}