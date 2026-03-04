import { SettingsSidebar } from "~/components/layout/settings-sidebar"
import { SettingsProvider } from "~/lib/contexts/settings-context"

export default function SettingsLayout({ children }: {
    children: React.ReactNode
}) {
    return (
        <SettingsProvider>
            <div className="flex ">
                <SettingsSidebar />
                <div className="flex-1 p-6 ">
                    {children}
                </div>
            </div>
        </SettingsProvider>
    )
}
