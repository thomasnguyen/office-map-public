#!/usr/bin/env node
// One Fable designer call: writes a CSS-override variant of one surface. For harnesses with no Agent tool
// (factory workers, loops), and cheaper than a subagent: one call, no tools.
//   node .claude/skills/eye-candy/scripts/designer.mjs --topic <slug> --label B --angle "<one committed angle>" \
//     --surface "<what it is, where it sits, how wide>" --shot <before.png> [--shot <state2.png> …] --files <src.css>,<src.tsx>,...
// Writes .design/variants/<topic>/<label>/override.css and why.txt. Shoot it with SHOT_CSS=<that file>
// node app/e2e/local-shot.mjs …, then give the taste sheet the PNGs.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { callJson } from "./llm.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : undefined; };
const [topic, label, angle, surface, files] = ["topic", "label", "angle", "surface", "files"].map(opt);
const shots = args.flatMap((a, i) => (a === "--shot" ? [path.resolve(args[i + 1])] : [])); // repeatable: one per state
if (!topic || !label || !angle || !surface || !files) {
  console.error("need --topic --label --angle --surface --files (and usually --shot); see the header");
  process.exit(2);
}
const read = (p) => fs.readFileSync(path.isAbsolute(p) ? p : path.join(ROOT, p), "utf8");
const design = read(path.join(ROOT, "../office-map-poc/DESIGN.md")) // the prototype, beside this repo;
const eye = read(".claude/skills/eye-candy/SKILL.md");
const sources = files.split(",").map((f) => `${f}:\n${read(f)}`).join("\n\n");

const system = `You are a product designer on Office Map (a Forge app inside Jira Service Management). You design ONE variant of one surface as a CSS override file injected after the app's own CSS. Only CSS: no markup changes, no new text. Use the app's tokens (the custom properties in the sources). Stay inside DESIGN.md: calm, at home in Jira, no gradients, no thick coloured side borders, no glow, no emoji. Reply with JSON only: {"css": "<the whole override file>", "why": "<two sentences>"}.`;
const user = `Surface: ${surface}${shots.length ? `\nThe ${shots.length} attached image(s) are the current surface in its main states.` : ""}

Your committed angle (variant ${label}): ${angle}

DESIGN.md:
${design}

The taste bar (eye-candy):
${eye}

Sources:
${sources}`;

const r = await callJson("claude:claude-fable-5-2", system, user, shots);
const j = r.json ?? r;
const out = path.join(ROOT, ".design/variants", topic, label);
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, "override.css"), j.css ?? "");
fs.writeFileSync(path.join(out, "why.txt"), String(j.why ?? ""));
console.log(`${label}: ${path.join(out, "override.css")} (${(j.css ?? "").length} bytes). ${String(j.why ?? "").slice(0, 300)}`);
