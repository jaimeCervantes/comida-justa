import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import es from "~/i18n/messages/es.json";
import { renderWithIntl } from "~/infra/test-utils/renderWithIntl";
import { requestSupply } from "../actions";
import RequestSupplyForm from "./RequestSupplyForm";

vi.mock("../actions", () => ({
  requestSupply: vi.fn(),
}));

const KAFIM = { id: "kafim", name: "KAFIM" };

/** Elige KAFIM y pide surtido, como lo haría la dueña. */
async function askKafimForSupply(): Promise<void> {
  const user = userEvent.setup();

  await user.selectOptions(
    screen.getByRole("combobox", { name: es.supply.requestStoreLabel }),
    KAFIM.name,
  );
  await user.click(
    screen.getByRole("button", { name: es.supply.requestSubmit }),
  );
}

describe("RequestSupplyForm", () => {
  beforeEach(() => {
    vi.mocked(requestSupply).mockReset();
  });

  it("dice por qué no se pudo cuando el servidor rechaza la solicitud", async () => {
    vi.mocked(requestSupply).mockResolvedValue({
      rejection: "store-not-found",
    });
    renderWithIntl(<RequestSupplyForm candidates={[KAFIM]} />);

    await askKafimForSupply();

    expect(await screen.findByTestId("supply-request-error")).toHaveTextContent(
      es.supply.rejectionStoreNotFound,
    );
    expect(screen.queryByTestId("supply-request-sent")).not.toBeInTheDocument();
  });

  it("confirma que la pidió cuando el servidor la acepta", async () => {
    vi.mocked(requestSupply).mockResolvedValue({ sent: true });
    renderWithIntl(<RequestSupplyForm candidates={[KAFIM]} />);

    await askKafimForSupply();

    expect(await screen.findByTestId("supply-request-sent")).toHaveTextContent(
      es.supply.requestSent,
    );
    expect(
      screen.queryByTestId("supply-request-error"),
    ).not.toBeInTheDocument();
  });

  it("sin tiendas a las que pedir, lo dice en vez de enseñar una lista vacía", () => {
    renderWithIntl(<RequestSupplyForm candidates={[]} />);

    expect(screen.getByTestId("supply-no-candidates")).toHaveTextContent(
      es.supply.requestNoCandidates,
    );
    expect(
      screen.queryByRole("button", { name: es.supply.requestSubmit }),
    ).not.toBeInTheDocument();
  });
});
