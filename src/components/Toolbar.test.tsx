import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Toolbar } from "./Toolbar";

describe("Toolbar", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders the tray action with an icon and keeps the click behavior", async () => {
    const onSendToTray = vi.fn();
    const user = userEvent.setup();

    render(
      <Toolbar
        status="Ready"
        canDeleteFrame={true}
        onAddFrame={vi.fn()}
        onDeleteFrame={vi.fn()}
        onSendToTray={onSendToTray}
      />,
    );

    const trayButton = screen.getByRole("button", { name: "Tray" });

    expect(trayButton.querySelector("svg[aria-hidden='true']")).toBeTruthy();

    await user.click(trayButton);

    expect(onSendToTray).toHaveBeenCalledTimes(1);
  });

  it("shows the representative app image in the toolbar", () => {
    render(
      <Toolbar
        status="Ready"
        canDeleteFrame={true}
        onAddFrame={vi.fn()}
        onDeleteFrame={vi.fn()}
        onSendToTray={vi.fn()}
      />,
    );

    const image = screen.getByRole("img", { name: "대표 이미지" });

    expect(image.getAttribute("src")).toBe("/representative-icon.png");
  });
});
