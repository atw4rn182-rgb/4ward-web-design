import { PageHeader } from "@/components/admin/PageHeader";
import { PromoCard } from "./promo-card";

export const metadata = {
  title: "Promotions | 4Ward Admin",
  robots: { index: false, follow: false },
};

export default function PromotionsPage() {
  return (
    <div>
      <PageHeader title="Promotions" description="Unlisted offers. These controls stay inside the signed-in admin dashboard." />
      <PromoCard />
    </div>
  );
}
