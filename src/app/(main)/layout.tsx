import AppHeader from "@/app/components/layout/AppHeader";
import AppSidebar from "@/app/components/layout/AppSidebar";

interface MainLayoutProps {
    children: React.ReactNode;
}

export default function MainLayout({
    children,
}: MainLayoutProps) {
    return (
        <div className="min-h-screen bg-background">
            {/* Shared header */}
            <AppHeader />

            {/* Sidebar + current page */}
            <div className="flex min-h-[calc(100vh-4rem)]">
                <AppSidebar />

                <main className="min-w-0 flex-1">
                    {children}
                </main>
            </div>
        </div>
    );
}