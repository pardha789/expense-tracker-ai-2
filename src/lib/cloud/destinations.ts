export type ServiceId = "sheets" | "dropbox" | "onedrive" | "drive";
export type DestinationId = "download" | "link" | "email" | ServiceId;

/** Services the user connects before use. All of them are simulated. */
export const SERVICES: Record<ServiceId, { label: string; permission: string }> = {
  sheets: { label: "Google Sheets", permission: "Create and update spreadsheets it makes" },
  dropbox: { label: "Dropbox", permission: "Add files to its own folder" },
  onedrive: { label: "OneDrive", permission: "Add files to its own folder" },
  drive: { label: "Google Drive", permission: "Add files to its own folder" },
};
export const SERVICE_IDS = Object.keys(SERVICES) as ServiceId[];
export const isServiceId = (value: unknown): value is ServiceId =>
  SERVICE_IDS.includes(value as ServiceId);

export const DESTINATION_LABELS: Record<DestinationId, string> = {
  download: "Download",
  link: "Share link",
  email: "Email",
  sheets: SERVICES.sheets.label,
  dropbox: SERVICES.dropbox.label,
  onedrive: SERVICES.onedrive.label,
  drive: SERVICES.drive.label,
};
export const DESTINATION_IDS = Object.keys(DESTINATION_LABELS) as DestinationId[];
export const isDestinationId = (value: unknown): value is DestinationId =>
  DESTINATION_IDS.includes(value as DestinationId);

/** Downloads and links are real. Everything else is a simulation and must be labelled as one. */
export const isSimulated = (id: DestinationId) => id !== "download" && id !== "link";

/** Splits typed addresses on commas, semicolons or spaces. Null if there are none or any is invalid. */
export function parseRecipients(text: string): string[] | null {
  const list = [...new Set(text.split(/[\s,;]+/).filter(Boolean))];
  return list.length > 0 && list.every((a) => /^[^@]+@[^@.]+(\.[^@.]+)+$/.test(a)) ? list : null;
}
