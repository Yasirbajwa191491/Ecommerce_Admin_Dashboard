import { redirect } from "next/navigation";

export default function SettingsRedirect() {
    redirect("/tms/settings/general");
}
