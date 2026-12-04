// The one reader of the style file for every host that is not Claude Code (Oh My Pi,
// Codex, Antigravity), so they all parse the rules the same way.
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

export const STYLE_FILE = path.join(
	path.dirname(fileURLToPath(import.meta.url)),
	"..",
	"output-styles",
	"plainly.md",
);

// The rule body without its YAML frontmatter, which is Claude Code style metadata.
// Empty when the file cannot be read, so a host can stay inactive instead of failing.
export function readRules() {
	try {
		return fs
			.readFileSync(STYLE_FILE, "utf8")
			.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, "")
			.trim();
	} catch {
		return "";
	}
}

// One line naming the rules by their bold lead-ins, pointing back at the full text
// already in context. Derived from the style file so it never drifts from it.
export function buildReminder(rules) {
	const title = rules.match(/^#\s+(.+)$/m)?.[1].replace(/\s*\([^)]*\)\s*$/, "") ?? "Plainly";
	const names = [...rules.matchAll(/^- \*\*(.+?)\*\*/gm)].map(match => match[1]);
	const list = names.length > 0 ? `: ${names.join(", ")}` : "";
	return `Plainly reply style is active. Follow every rule under "${title}" given earlier in this conversation${list}.`;
}
