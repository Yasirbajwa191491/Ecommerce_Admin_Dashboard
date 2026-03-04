import { useQuery } from "@tanstack/react-query";

export function useDataImportJobs(type: "customer" | "job" = "customer") {
    return useQuery({
        queryKey: ["data-import-jobs", type],
        queryFn: async () => {
            const mod = await import("~/server/data-imports");
            return mod.fetchImportJobsForClient(type);
        },
        refetchInterval: (data) => {
            // poll while any job processing
            if (!Array.isArray(data)) return 5000;
            return data.some((j) => j.status === "processing") ? 3000 : false;
        },
    });
} 