import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { cn } from "~/lib/utils"; // Assuming you're using the shadcn/ui utils

interface Props {
    label: string;
    value: string;
    onChange: (value: string) => void;
    type?: "text" | "email" | "number" | "password" | "tel" | "url";
    placeholder: string;
    error?: string;
    className?: string;
    inputClassName?: string;
}

/**
 * A reusable form field component with label, input, and error message.
 * 
 * @example
 * <FormField
 *   label="Email"
 *   value={email}
 *   onChange={(value) => setEmail(value)}
 *   type="email"
 *   placeholder="Enter your email"
 *   error={errors.email}
 *   className="mb-4" // Applies to the wrapper div
 *   inputClassName="bg-white" // Applies specifically to the input
 * />
 */
export function FormField({
    label,
    value,
    onChange,
    type = "text",
    placeholder,
    error,
    className,
    inputClassName,
}: Props) {
    return (
        <div className={cn("space-y-2", className)}>
            <Label>{label}</Label>
            <Input
                value={value}
                onChange={(e) => onChange(e.target.value)}
                type={type}
                placeholder={placeholder}
                className={cn(
                    "bg-white",
                    inputClassName,
                    error && "border-red-500"
                )}
                min={type === "number" ? "0" : undefined}
            />
            {error && <p className="text-sm text-red-500">{error}</p>}
        </div>
    );
}