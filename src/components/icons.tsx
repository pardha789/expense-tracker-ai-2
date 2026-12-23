import type { Category } from "@/lib/types";

const PATHS = {
  plus: "M12 5v14M5 12h14",
  edit: "M4 20h4L19 9l-4-4L4 16v4M13.5 6.5l4 4",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5",
  download: "M12 4v11M7 11l5 5 5-5M5 20h14",
  close: "M6 6l12 12M18 6L6 18",
  left: "M15 5l-7 7 7 7",
  right: "M9 5l7 7-7 7",
  check: "M5 13l4 4L19 7",
  alert: "M12 8v5M12 16.5v.01M12 3l10 18H2L12 3",
  link: "M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1",
  mail: "M3 6h18v12H3V6M3 7l9 6 9-6",
  sheet: "M5 3h14v18H5V3M5 9h14M5 15h14M12 9v12",
  box: "M4 8l8-4 8 4v8l-8 4-8-4V8M4 8l8 4 8-4M12 12v8",
  cloud: "M7 18a4 4 0 0 1-.5-8A6 6 0 0 1 18 9.5a4.3 4.3 0 0 1-.5 8.5H7",
  folder: "M3 6h6l2 2h10v11H3V6",
  clock: "M12 7v5l3 2M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18",
  logo: "M6 18v-5M12 18V6M18 18v-8",
  Food: "M7 3v18M4 3v5a3 3 0 0 0 6 0V3M17 21v-7M17 14c-4-1-3-11 0-11v11",
  Transportation: "M5 16v-5l2-5h10l2 5v5H5M5 11h14M7 16v3M17 16v3M8 13.5v.01M16 13.5v.01",
  Entertainment: "M4 6h16v4a2 2 0 0 0 0 4v4H4v-4a2 2 0 0 0 0-4V6M14 6v2M14 11v2M14 16v2",
  Shopping: "M5 8h14l1 13H4L5 8M9 11V7a3 3 0 0 1 6 0v4",
  Bills: "M6 3h12v18l-3-2-3 2-3-2-3 2V3M9 8h6M9 12h6",
  Other: "M5 12v.01M12 12v.01M19 12v.01",
} satisfies Record<Category, string> & Record<string, string>;

export function Icon({ name, size = 18 }: { name: keyof typeof PATHS; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      className="shrink-0"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
