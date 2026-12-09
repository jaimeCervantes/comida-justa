import { useTranslations } from "next-intl";
import type { SupplierEntry } from "~/domain/supply/ports";
import type { SupplyRelationshipStatus } from "~/domain/supply/vocabulary";
import {
  Badge,
  type BadgeTone,
} from "~/presentation/design_system/badges/Badge";
import { STATUS_MESSAGE_KEY } from "./supplyMessageKeys";

/** «Te surte» es lo que se busca; lo demás espera o ya pasó. */
const STATUS_TONE: Record<SupplyRelationshipStatus, BadgeTone> = {
  pending: "accent",
  accepted: "brand",
  rejected: "neutral",
};

/** Las tiendas a las que se les pidió surtido, cada una con el estado de su relación. */
export default function SupplierList({
  suppliers,
}: {
  suppliers: readonly SupplierEntry[];
}) {
  const t = useTranslations("supply");

  if (suppliers.length === 0) {
    return (
      <p data-testid="suppliers-empty" className="text-text-support">
        {t("suppliersEmpty")}
      </p>
    );
  }

  return (
    <ul
      aria-label={t("suppliersListHeading")}
      data-testid="supplier-list"
      className="m-0 flex list-none flex-col gap-3 p-0"
    >
      {suppliers.map((entry) => (
        <li
          key={entry.relationshipId}
          data-testid="supplier-row"
          className="flex flex-wrap items-center justify-between gap-3 rounded-control border border-separator bg-surface-elevation-2 p-3"
        >
          <span className="font-semibold text-text-base">
            {entry.supplier.name}
          </span>
          <Badge tone={STATUS_TONE[entry.status]} data-testid="supplier-status">
            {t(STATUS_MESSAGE_KEY[entry.status])}
          </Badge>
        </li>
      ))}
    </ul>
  );
}
