import AppSidebar from "@/app/components/layout/AppSidebar";

interface MainLayoutProps {
  children: React.ReactNode;
}

export default function MainLayout({
  children,
}: MainLayoutProps) {
  return (
    <div className="min-h-dvh w-full bg-background">
      <AppSidebar />

      <main className="min-w-0 w-full overflow-x-clip pt-16 md:ml-57 md:w-[calc(100%-14.25rem)] md:pt-0">
        {children}
      </main>
    </div>
  );
}