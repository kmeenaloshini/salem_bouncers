
import { BookingDraftProvider } from "@/context/BookingDraftContext";
import CustomerLayout from "@/portals/customer/layouts/CustomerLayout";

export default function CustomerAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <BookingDraftProvider>
      <CustomerLayout>
        {children}
      </CustomerLayout>
    </BookingDraftProvider>
  );
}
