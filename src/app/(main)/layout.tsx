
import AppSidebar from "@/app/components/layout/AppSidebar";

interface MainLayoutProps {
    children: React.ReactNode;
}


export default function MainLayout({
    children,
}: MainLayoutProps) {
    return (
        <div className="min-h-screen bg-background">
            {/* Sidebar + current page */}
            <div className="flex min-h-screen">
                <AppSidebar />

                <main className="min-w-0 flex-1 pt-20 md:pt-0">
                    {children}
                </main>
            </div>
        </div>
    );
}
