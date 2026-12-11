import { AppProvider } from "@/stores/AppContext";
import { LenisProvider } from "@/components/shared/LenisProvider";
import { StoreMotion } from "@/components/shared/StoreMotion";
export default function StoreLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AppProvider>
      <StoreMotion><LenisProvider>{children}</LenisProvider></StoreMotion>
    </AppProvider>
  );
}
