import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import es from "~/i18n/messages/es.json";
import { renderWithIntl } from "~/infra/test-utils/renderWithIntl";
import AccountError from "./error";

describe("AccountError", () => {
  it("dice que falló algo ajeno a quien la usa y deja reintentar", async () => {
    const reset = vi.fn();
    vi.spyOn(console, "error").mockImplementation(() => undefined);

    renderWithIntl(
      <AccountError error={new Error("la base no contesta")} reset={reset} />,
    );

    expect(
      screen.getByRole("heading", { name: es.account.errorHeading }),
    ).toBeInTheDocument();
    expect(screen.getByText(es.account.errorBody)).toBeInTheDocument();

    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: es.account.errorRetry }));

    expect(reset).toHaveBeenCalledTimes(1);
  });
});
