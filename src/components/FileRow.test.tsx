import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FileRow } from "./FileRow";
import type { ShortcutItem } from "../domain/workspace";

describe("FileRow", () => {
  afterEach(() => {
    cleanup();
  });

  it.each([
    ["Proposal.docx", "C:\\Docs\\Proposal.docx", "/file-icons/microsoft-word-current.svg"],
    ["Budget.xlsx", "C:\\Docs\\Budget.xlsx", "/file-icons/microsoft-excel-current.svg"],
    ["Roadmap.ppt", "C:\\Slides\\Roadmap.ppt", "/file-icons/microsoft-powerpoint-current.svg"],
    ["Installer.exe", "C:\\Apps\\Installer.exe", "/file-icons/windows-executable-current.png"],
    ["Photo.jpeg", "C:\\Images\\Photo.jpeg", "/file-icons/windows-jpeg-current.png"],
    ["Snapshot.jpg", "C:\\Images\\Snapshot.jpg", "/file-icons/windows-jpg-current.png"],
    ["Screenshot.png", "C:\\Images\\Screenshot.png", "/file-icons/windows-png-current.png"],
    ["Animation.gif", "C:\\Images\\Animation.gif", "/file-icons/windows-gif-current.png"],
    ["Bitmap.bmp", "C:\\Images\\Bitmap.bmp", "/file-icons/windows-bmp-current.png"],
    ["Preview.webp", "C:\\Images\\Preview.webp", "/file-icons/windows-webp-current.png"],
    ["Manual.pdf", "C:\\Docs\\Manual.pdf", "/file-icons/windows-pdf-current.png"],
    ["Notes.txt", "C:\\Notes\\Notes.txt", "/file-icons/windows-text-current.png"],
    ["Config.json", "C:\\Code\\Config.json", "/file-icons/windows-text-current.png"],
    ["Readme.md", "C:\\Code\\Readme.md", "/file-icons/windows-text-current.png"],
    ["Program.java", "C:\\Code\\Program.java", "/file-icons/windows-text-current.png"],
    ["Layout.xml", "C:\\Code\\Layout.xml", "/file-icons/windows-text-current.png"],
    ["Query.sql", "C:\\Code\\Query.sql", "/file-icons/windows-text-current.png"],
    ["Archive.zip", "C:\\Packages\\Archive.zip", "/file-icons/windows-zip-current.png"],
  ])("uses the matching file icon image for %s", (displayName, path, expectedSrc) => {
    renderFileRow(shortcutItem(displayName, path));

    const icon = screen.getByRole("img", { name: `${displayName} icon` });

    expect(icon.getAttribute("src")).toBe(expectedSrc);
  });

  it("keeps the color marker for unmapped file extensions", () => {
    const { container } = renderFileRow(shortcutItem("Sketch.fig", "C:\\Design\\Sketch.fig"));

    expect(container.querySelector("img.file-row__icon-image")).toBeNull();
    expect(container.querySelector("span.file-row__icon")).toBeTruthy();
  });
});

function renderFileRow(item: ShortcutItem) {
  return render(
    <FileRow
      item={item}
      isSelected={false}
      canReorder={false}
      isDragging={false}
      hasDropEcho={false}
      onBeginDrag={vi.fn()}
      onSelect={vi.fn()}
      onContextMenu={vi.fn()}
      onOpen={vi.fn()}
    />,
  );
}

function shortcutItem(displayName: string, path: string): ShortcutItem {
  return {
    id: `item-${displayName}`,
    displayName,
    path,
    iconColor: "#64748b",
    lastExecutedAt: null,
    executionCount: 0,
  };
}
