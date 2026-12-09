import { useTranslations } from "next-intl";

export interface SuppliedStore {
  relationshipId: string;
  storeName: string;
}

/** Las tiendas a las que surte la tienda: las que aceptó. */
export default function RetailerList({
  retailers,
}: {
  retailers: readonly SuppliedStore[];
}) {
  const t = useTranslations("supply");

  if (retailers.length === 0) {
    return (
      <p data-testid="retailers-empty" className="text-text-support">
        {t("retailersEmpty")}
      </p>
    );
  }

  return (
    <ul
      aria-label={t("retailersListHeading")}
      data-testid="retailer-list"
      className="m-0 flex list-none flex-col gap-3 p-0"
    >
      {retailers.map((retailer) => (
        <li
          key={retailer.relationshipId}
          data-testid="retailer-row"
          className="rounded-control border border-separator bg-surface-elevation-2 p-3 font-semibold text-text-base"
        >
          {retailer.storeName}
        </li>
      ))}
    </ul>
  );
}
