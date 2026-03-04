import { toast } from "sonner";

type ToastType = "success" | "error" | "info" | "warning";

interface UseToastOptions {
    duration?: number;
    position?: "top-left" | "top-right" | "bottom-left" | "bottom-right" | "top-center" | "bottom-center";
    description?: string;
}

export function useToast() {
    const showToast = (
        message: string,
        type: ToastType = "info",
        options?: UseToastOptions
    ) => {
        const { duration = 3000, position = "bottom-right", description } = options || {};

        switch (type) {
            case "success":
                toast.success(message, { duration, position, description });
                break;
            case "error":
                toast.error(message, { duration, position, description });
                break;
            case "warning":
                toast.warning(message, { duration, position, description });
                break;
            case "info":
            default:
                toast.info(message, { duration, position, description });
                break;
        }
    };

    return {
        success: (message: string, options?: UseToastOptions) =>
            showToast(message, "success", options),
        error: (message: string, options?: UseToastOptions) =>
            showToast(message, "error", options),
        warning: (message: string, options?: UseToastOptions) =>
            showToast(message, "warning", options),
        info: (message: string, options?: UseToastOptions) =>
            showToast(message, "info", options),
        showToast,
    };
} 