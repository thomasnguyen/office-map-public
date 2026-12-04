// Types for requestForm.js (shared by the page and the backend).
export interface RequestTypeField {
  fieldId: string
  name?: string
  required?: boolean
  jiraSchema?: { type?: string; system?: string; custom?: string }
  validValues?: { value: string; label?: string }[]
}
/** a required field the caller doesn't fill by name: a fixed choice, or the request's room as text */
export type ExtraField = { fieldId: string; value: unknown } | { fieldId: string; where: true }
export const REQUEST_FILLED: Set<string>
export function fillField(f: RequestTypeField): ExtraField | null
export function extraFields(fields: RequestTypeField[] | undefined): ExtraField[] | null
export function extraValues(extra: ExtraField[] | undefined, where: string): Record<string, unknown>
