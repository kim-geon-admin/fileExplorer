import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");

describe("workspace layout styles", () => {
  it("keeps overflowing files scrollable inside each workspace frame", () => {
    expect(cssRule(".frame-strip")).toMatch(/overflow-y:\s*hidden/);
    expect(cssRule(".frame-strip__slot")).toMatch(/min-height:\s*0/);
    expect(cssRule(".frame-strip__slot")).toMatch(/height:\s*calc\(/);
    expect(cssRule(".frame-strip__slot")).toContain("--frame-row-count");
    expect(cssRule(".shortcut-frame")).toMatch(/height:\s*100%/);
    expect(cssRule(".shortcut-frame__body")).toMatch(/overflow-y:\s*auto/);
  });

  it("keeps resize handles inside the workspace slot width", () => {
    expect(cssRule(".frame-strip__slot--with-resize .shortcut-frame")).toMatch(
      /width:\s*calc\(100%\s*-\s*12px\)/,
    );
    expect(cssRule(".shortcut-frame--dragging")).toMatch(/pointer-events:\s*none/);
  });

  it("keeps file rows compact inside each workspace", () => {
    expect(cssRule(".shortcut-frame__body")).toMatch(/padding:\s*7px/);
    expect(cssRule(".file-list")).toMatch(/gap:\s*3px/);
    expect(cssRule(".file-row")).toMatch(/min-height:\s*43px/);
    expect(cssRule(".file-row")).toMatch(/gap:\s*5px/);
    expect(cssRule(".file-row__icon")).toMatch(/width:\s*22px/);
    expect(cssRule(".file-row__icon")).toMatch(/height:\s*22px/);
    expect(cssRule(".file-row__icon-image")).toMatch(/width:\s*22px/);
    expect(cssRule(".file-row__main")).toMatch(/min-height:\s*41px/);
    expect(cssRule(".file-row__main")).toMatch(
      /grid-template-columns:\s*25px minmax\(0,\s*1fr\) auto/,
    );
    expect(cssRule(".file-row__main")).toMatch(/padding:\s*5px 7px/);
    expect(cssRule(".file-row__name")).toMatch(/font-size:\s*12px/);
    expect(cssRule(".file-row__path")).toMatch(/font-size:\s*10px/);
    expect(cssRule(".file-row__meta")).toMatch(/font-size:\s*10px/);
  });
});

function cssRule(selector: string) {
  const escapedSelector = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = css.match(new RegExp(`(?:^|\\n)${escapedSelector}\\s*\\{(?<body>[^}]*)\\}`));
  return match?.groups?.body ?? "";
}
