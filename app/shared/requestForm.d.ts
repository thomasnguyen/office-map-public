// Types for requestForm.js (shared by the page and the backend).
export interface RequestTypeField {
  fieldId: string
  name?: string
  required?: boolean
  jiraSchema?: { type?: string; system?: string; custom?: string }
  validValues?: { value: string; label?: string }[]
}
/** a required field the caller doesn't fill by name: a fixed choice, or the request's room as text */
export type ExtraField = { fieldId: string; name?: string; value: unknown; label?: string } | { fieldId: string; name?: string; where: true }
export const REQUEST_FILLED: Set<string>
export const PLACE_NAME: RegExp
export function fillField(f: RequestTypeField, opts?: { placeOnly?: boolean }): ExtraField | null
export function extraFields(fields: RequestTypeField[] | undefined, opts?: { placeOnly?: boolean }): ExtraField[] | null
export function extraSummary(extra: ExtraField[] | undefined, where: string): string
export function extraValues(extra: ExtraField[] | undefined, where: string): Record<string, unknown>
