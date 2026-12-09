import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import es from "~/i18n/messages/es.json";
import { renderWithIntl } from "~/infra/test-utils/renderWithIntl";
import RetailerList from "./RetailerList";

describe("RetailerList", () => {
  it("enseña cada tienda que surte", () => {
    renderWithIntl(
      <RetailerList
        retailers={[{ relationshipId: "relacion-1", storeName: "Hazlo Sano" }]}
      />,
    );

    expect(
      screen.getByRole("list", { name: es.supply.retailersListHeading }),
    ).toHaveTextContent("Hazlo Sano");
  });

  it("sin tiendas, dice que todavía no surte a ninguna", () => {
    renderWithIntl(<RetailerList retailers={[]} />);

    expect(screen.getByTestId("retailers-empty")).toHaveTextContent(
      es.supply.retailersEmpty,
    );
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });
});
