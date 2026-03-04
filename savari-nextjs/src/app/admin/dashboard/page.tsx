import { redirect } from "next/navigation";

export default function AdminDashboard() {
    // Redirect to login for authentication - admin access handled client-side
    redirect("/login");
} 