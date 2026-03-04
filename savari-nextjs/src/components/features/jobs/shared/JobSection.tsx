import Journey from "../quotes/create/Journey";

import type { UseFormReturn } from "react-hook-form";
import { Card } from "~/components/ui/card";
import JobInfo from "../quotes/create/JobInfo";

interface JobSectionProps {
    form: UseFormReturn<any>;
    onRecalculateJobTotal?: () => void;
}

export default function JobInfoSection({ form, onRecalculateJobTotal }: JobSectionProps) {

    return (
        <div>
            <Card className="border mb-4 bg-slate-100">
                <JobInfo form={form} />
            </Card>

            <Card className="border bg-slate-50 py-0 my-6">
                <Journey form={form} onRecalculateJobTotal={onRecalculateJobTotal} />
            </Card>
        </div>
    );
}