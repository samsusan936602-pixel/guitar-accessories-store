import { Suspense } from "react";
import { ProductsContent } from "./ProductsContent";
import { PageLoading } from "@/components/ui/LoadingSpinner";

export default function ProductsPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <ProductsContent />
    </Suspense>
  );
}
