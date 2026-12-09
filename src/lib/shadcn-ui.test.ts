import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { cn } from "./utils.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "../..");
const UI_DIR = path.join(REPO_ROOT, "src/components/ui");

const EXPECTED_UI_EXPORTS: Record<string, string[]> = {
  "alert-dialog.tsx": [
    "AlertDialog",
    "AlertDialogTrigger",
    "AlertDialogContent",
    "AlertDialogHeader",
    "AlertDialogFooter",
    "AlertDialogTitle",
    "AlertDialogDescription",
    "AlertDialogAction",
    "AlertDialogCancel",
  ],
  "avatar.tsx": ["Avatar", "AvatarImage", "AvatarFallback"],
  "badge.tsx": ["Badge", "badgeVariants"],
  "badge-icon.tsx": ["BadgeIcon", "CleanWordmark", "productBadgeIconName"],
  "button.tsx": ["Button", "buttonVariants"],
  "card.tsx": [
    "Card",
    "CardHeader",
    "CardFooter",
    "CardTitle",
    "CardAction",
    "CardDescription",
    "CardContent",
  ],
  "checkbox.tsx": ["Checkbox"],
  "dialog.tsx": [
    "Dialog",
    "DialogTrigger",
    "DialogContent",
    "DialogHeader",
    "DialogFooter",
    "DialogTitle",
    "DialogDescription",
    "DialogClose",
  ],
  "dropdown-menu.tsx": [
    "DropdownMenu",
    "DropdownMenuTrigger",
    "DropdownMenuContent",
    "DropdownMenuItem",
    "DropdownMenuCheckboxItem",
    "DropdownMenuRadioGroup",
    "DropdownMenuRadioItem",
    "DropdownMenuLabel",
    "DropdownMenuSeparator",
  ],
  "fintech-keypad.tsx": ["FintechAmountKeypad"],
  "input.tsx": ["Input"],
  "label.tsx": ["Label"],
  "popover.tsx": ["Popover", "PopoverTrigger", "PopoverContent"],
  "scroll-area.tsx": ["ScrollArea", "ScrollBar"],
  "select.tsx": [
    "Select",
    "SelectTrigger",
    "SelectValue",
    "SelectContent",
    "SelectItem",
  ],
  "separator.tsx": ["Separator"],
  "sheet.tsx": [
    "Sheet",
    "SheetTrigger",
    "SheetClose",
    "SheetContent",
    "SheetHeader",
    "SheetFooter",
    "SheetTitle",
    "SheetDescription",
  ],
  "skeleton.tsx": ["Skeleton"],
  "sonner.tsx": ["Toaster"],
  "switch.tsx": ["Switch"],
  "table.tsx": [
    "Table",
    "TableHeader",
    "TableBody",
    "TableFooter",
    "TableHead",
    "TableRow",
    "TableCell",
    "TableCaption",
  ],
  "tabs.tsx": ["Tabs", "TabsList", "TabsTrigger", "TabsContent"],
  "textarea.tsx": ["Textarea"],
  "tooltip.tsx": [
    "Tooltip",
    "TooltipTrigger",
    "TooltipContent",
    "TooltipProvider",
  ],
};

describe("shadcn/ui Tailwind v4 kit & Dual-Mode Fintech/Corbel token bridge", () => {
  it("cn() merges conditional classes and deduplicates Tailwind conflicts", () => {
    assert.equal(
      cn("px-2 py-1", false && "hidden", "px-4"),
      "py-1 px-4"
    );
    assert.equal(
      cn("bg-primary text-sm", undefined, null, "bg-secondary"),
      "text-sm bg-secondary"
    );
  });

  it("components.json configures Tailwind v4 with @/components/ui and @/lib/utils", () => {
    const raw = fs.readFileSync(path.join(REPO_ROOT, "components.json"), "utf8");
    const cfg = JSON.parse(raw);
    assert.equal(cfg.style, "new-york");
    assert.equal(cfg.tsx, true);
    assert.equal(cfg.tailwind.config, "");
    assert.equal(cfg.tailwind.css, "src/styles.css");
    assert.equal(cfg.aliases.ui, "@/components/ui");
    assert.equal(cfg.aliases.utils, "@/lib/utils");
  });

  it("ships all core shadcn/ui & Fintech UI components without bg-muted collision", () => {
    const indexSrc = fs.readFileSync(path.join(UI_DIR, "index.ts"), "utf8");

    for (const [file, symbols] of Object.entries(EXPECTED_UI_EXPORTS)) {
      const fullPath = path.join(UI_DIR, file);
      assert.ok(fs.existsSync(fullPath), `Missing UI primitive: ${file}`);
      const src = fs.readFileSync(fullPath, "utf8");

      for (const sym of symbols) {
        assert.match(
          src,
          new RegExp(`\\b${sym}\\b`),
          `${file} should define/export ${sym}`
        );
      }

      // Guard against `--color-muted: #98a39d` collision: surface fills use bg-secondary / bg-border
      assert.ok(
        !/\bbg-muted\b/.test(src),
        `${file} must not use bg-muted (collides with --color-muted text token)`
      );

      const stem = file.replace(/\.tsx$/, "");
      assert.ok(
        indexSrc.includes(`"./${stem}"`),
        `index.ts should re-export ./${stem}`
      );
    }
  });

  it("imports tw-animate-css and bridges Light Banking / Dark Crypto & Storefront semantic tokens", () => {
    const stylesCss = fs.readFileSync(
      path.join(REPO_ROOT, "src/styles.css"),
      "utf8"
    );
    assert.ok(stylesCss.includes('@import "tw-animate-css";'));
    assert.ok(stylesCss.includes("--color-muted: #98a39d;"));
    assert.ok(stylesCss.includes("--color-muted-foreground:"));
    assert.ok(stylesCss.includes("--jg-overlay-scrim:"));
    assert.ok(stylesCss.includes(".jg-overlay-scrim"));
    assert.ok(stylesCss.includes(".jg-align-bar"));
    assert.ok(stylesCss.includes(".jg-drawer-btn"));

    const backofficeCss = fs.readFileSync(
      path.join(REPO_ROOT, "src/styles/backoffice-fy.css"),
      "utf8"
    );
    assert.ok(backofficeCss.includes("body:has(.fy-root:not(.fy-dark))"));
    assert.ok(backofficeCss.includes("--color-popover: #ffffff;"));
    assert.ok(backofficeCss.includes("--color-popover: #161b26;"));
    assert.ok(backofficeCss.includes("--fintech-cobalt: #2a67e8;"));
    assert.ok(backofficeCss.includes("--fintech-cobalt: #2d5bff;"));
    assert.ok(backofficeCss.includes(".ft-action-circle"));
    assert.ok(backofficeCss.includes(".ft-banner-indigo"));
    assert.ok(backofficeCss.includes("--jg-overlay-scrim:"));

    const alignIconSrc = fs.readFileSync(
      path.join(UI_DIR, "align-right-icon.tsx"),
      "utf8"
    );
    assert.ok(alignIconSrc.includes("jg-align-bar"));
    assert.ok(
      !alignIconSrc.includes("<animate"),
      "AlignRightIcon must use SSR-safe CSS animation instead of SMIL <animate>"
    );

    const buttonSrc = fs.readFileSync(path.join(UI_DIR, "button.tsx"), "utf8");
    assert.ok(buttonSrc.includes("gold:"));
    assert.ok(buttonSrc.includes("soft:"));
  });
});
