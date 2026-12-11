import AppSidebar from "@/app/components/layout/AppSidebar";

interface MainLayoutProps {
    children: React.ReactNode;
}

export default function MainLayout({
    children,
}: MainLayoutProps) {
    return (
        <div className="flex min-h-dvh w-full flex-1 bg-background">
            {/* Sidebar + current page */}
            <AppSidebar />

            <main className="min-w-0 flex-1 overflow-x-clip pt-16 md:pt-0">
                {children}
            </main>
        </div>
    );
}
