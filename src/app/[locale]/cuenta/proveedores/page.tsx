import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { resolveLocale } from "~/i18n/routing";
import { readViewerId } from "~/infra/auth/readViewerId";
import { redirectToSignIn } from "~/infra/auth/redirectToSignIn";
import { createSupplyRelationshipRepository } from "~/infra/dataAccess/supply/factory";
import { Heading } from "~/presentation/design_system/typography/Heading";
import ViewSuppliersUseCase from "~/use_cases/supply/viewSuppliersUseCase";
import AccountCard from "../ui/AccountCard";
import AccountSection from "../ui/AccountSection";
import RequestSupplyForm from "./ui/RequestSupplyForm";
import SupplierList from "./ui/SupplierList";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("supply");

  return {
    title: t("suppliersHeading"),
    description: t("suppliersMetaDescription"),
    // Privada: depende de la sesión y no hay nada que indexar.
    robots: { index: false, follow: false },
  };
}

/**
 * Los proveedores de la tienda: a quién le pidió surtido y a quién le puede pedir.
 *
 * Slice 1 de `docs/features/commerce/033-2026-12-02-entregas-en-consignacion.md`. La tienda a la
 * que se le pide todavía no ve la solicitud; eso llega con su página de puntos de venta.
 */
export default async function ProveedoresPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = resolveLocale(rawLocale);
  setRequestLocale(locale);
  const t = await getTranslations("supply");

  const userId = await readViewerId();

  if (!userId) redirectToSignIn(locale, "/cuenta/proveedores");

  const view = await new ViewSuppliersUseCase(
    createSupplyRelationshipRepository(),
  ).execute(userId);

  /* Sin tienda no hay a quién surtirle: se dice, en vez de enseñar una lista que no serviría. Es la
     misma respuesta que dan el inventario y la agenda. */
  if (!view) {
    return (
      <AccountSection active="suppliers">
        <Heading level={1} className="mb-2">
          {t("suppliersHeading")}
        </Heading>
        <p data-testid="suppliers-needs-store">{t("needsStore")}</p>
      </AccountSection>
    );
  }

  return (
    <AccountSection active="suppliers">
      <div className="flex flex-col gap-6">
        <header>
          <Heading level={1} className="mb-2">
            {t("suppliersHeading")}
          </Heading>
          <p className="max-w-3xl text-text-support">{t("suppliersIntro")}</p>
        </header>

        <AccountCard title={t("requestHeading")} testId="supply-request">
          <RequestSupplyForm
            candidates={view.candidates.map(({ id, name }) => ({ id, name }))}
          />
        </AccountCard>

        <AccountCard title={t("suppliersListHeading")} testId="suppliers">
          <SupplierList suppliers={view.suppliers} />
        </AccountCard>
      </div>
    </AccountSection>
  );
}
