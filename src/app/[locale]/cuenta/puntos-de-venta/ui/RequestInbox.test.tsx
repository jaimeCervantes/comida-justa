import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import es from "~/i18n/messages/es.json";
import { renderWithIntl } from "~/infra/test-utils/renderWithIntl";
import { answerSupply } from "../actions";
import RequestInbox from "./RequestInbox";

vi.mock("../actions", () => ({
  answerSupply: vi.fn(),
}));

const HAZLO_SANO = { relationshipId: "relacion-1", storeName: "Hazlo Sano" };

/** El nombre accesible del botón, con la tienda: hay uno por renglón. */
function buttonFor(key: "answerAcceptLabel" | "answerRejectLabel"): string {
  return es.supply[key].replace("{store}", HAZLO_SANO.storeName);
}

/** Lo que llegó a la acción del servidor en el primer envío. */
function sentForm(): FormData {
  return vi.mocked(answerSupply).mock.calls[0][1];
}

describe("RequestInbox", () => {
  beforeEach(() => {
    vi.mocked(answerSupply).mockReset();
  });

  it("«Aceptar» manda esa solicitud con «accepted» y dice que ya la surte", async () => {
    vi.mocked(answerSupply).mockResolvedValue({ answered: "accepted" });
    renderWithIntl(<RequestInbox requests={[HAZLO_SANO]} />);

    await userEvent
      .setup()
      .click(
        screen.getByRole("button", { name: buttonFor("answerAcceptLabel") }),
      );

    expect(await screen.findByTestId("supply-answer-sent")).toHaveTextContent(
      es.supply.answeredAccepted,
    );
    expect(sentForm().get("relationshipId")).toBe(HAZLO_SANO.relationshipId);
    expect(sentForm().get("answer")).toBe("accepted");
  });

  it("«No aceptar» manda esa solicitud con «rejected»", async () => {
    vi.mocked(answerSupply).mockResolvedValue({ answered: "rejected" });
    renderWithIntl(<RequestInbox requests={[HAZLO_SANO]} />);

    await userEvent
      .setup()
      .click(
        screen.getByRole("button", { name: buttonFor("answerRejectLabel") }),
      );

    expect(await screen.findByTestId("supply-answer-sent")).toHaveTextContent(
      es.supply.answeredRejected,
    );
    expect(sentForm().get("answer")).toBe("rejected");
  });

  it("dice por qué no se pudo cuando el servidor rechaza la respuesta", async () => {
    vi.mocked(answerSupply).mockResolvedValue({
      rejection: "already-answered",
    });
    renderWithIntl(<RequestInbox requests={[HAZLO_SANO]} />);

    await userEvent
      .setup()
      .click(
        screen.getByRole("button", { name: buttonFor("answerAcceptLabel") }),
      );

    expect(await screen.findByTestId("supply-answer-error")).toHaveTextContent(
      es.supply.answerRejectionAlreadyAnswered,
    );
    expect(screen.queryByTestId("supply-answer-sent")).not.toBeInTheDocument();
  });

  it("mientras la respuesta viaja, ningún botón responde: un segundo clic no manda otra", async () => {
    vi.mocked(answerSupply).mockReturnValue(new Promise(() => {}));
    renderWithIntl(<RequestInbox requests={[HAZLO_SANO]} />);

    await userEvent
      .setup()
      .click(
        screen.getByRole("button", { name: buttonFor("answerAcceptLabel") }),
      );

    expect(
      screen.getByRole("button", { name: buttonFor("answerAcceptLabel") }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: buttonFor("answerRejectLabel") }),
    ).toBeDisabled();
    expect(answerSupply).toHaveBeenCalledTimes(1);
  });

  it("sin solicitudes, lo dice y no ofrece botones", () => {
    renderWithIntl(<RequestInbox requests={[]} />);

    expect(screen.getByTestId("supply-requests-empty")).toHaveTextContent(
      es.supply.requestsEmpty,
    );
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
