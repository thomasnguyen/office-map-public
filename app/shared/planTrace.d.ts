// Types for planTrace.js (the floor plan reader, brief 20).
import type { FloorId, Opening, Room } from './plan'

export const TRACE_MODEL: string
export const MAX_IMAGE_CHARS: number
export const TRACE_PROMPT: string

export interface TraceRead {
  isPlan: boolean
  why: string
  rooms: { name: string; kind: string; box: [number, number, number, number] }[]
  front: { room: string; side: 'n' | 's' | 'e' | 'w' | null } | null
  doors: [string, string][]
}
export interface Reply {
  status: number
  text: string
  error?: string
}
export interface Adapter {
  complete(a: { messages: unknown[]; guided: boolean; name: string }): Promise<Reply>
}
export type TraceImageResult = { ok: true; read: TraceRead; tries: number } | { ok: false; status: 'unavailable' | 'unreadable' | 'failed'; message: string; detail: string; tries: number }

export function readReply(reply: string): { ok: true; read: TraceRead } | { ok: false; why: string }
export function traceImage(adapter: Adapter, image: { dataUrl: string; name?: string }): Promise<TraceImageResult>
export function mockAdapter(replies: Record<string, string | Reply | (string | Reply)[]>, fallback?: string | Reply): Adapter & { calls: { guided: boolean; name: string; turns: number }[] }
export function traceRooms(
  read: TraceRead,
  opts: { floor: FloorId; planW: number; planD?: number | null; width: number; height: number; taken?: string[] },
): { planW: number; planD: number; rooms: Room[]; openings: Opening[]; image: { x: number; z: number; w: number; d: number }; dropped: string[] }
export function kindFor(name: string, said: string, areaM2: number): Room['kind']
