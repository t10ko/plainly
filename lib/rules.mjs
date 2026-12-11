// The one reader of the rule files for every host that is not Claude Code (Oh My Pi,
// Codex, Antigravity), so they all parse the rules the same way.
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

export const STYLE_FILE = path.join(ROOT, "output-styles", "plainly.md");

// The show-me skill is also part of every reply's rules, so it is read here too
// instead of being copied into the style file.
export const SHOW_ME_FILE = path.join(ROOT, "skills", "show-me", "SKILL.md");

// A rule file's body without its YAML frontmatter, which is Claude Code metadata.
function readBody(file) {
	try {
		return fs
			.readFileSync(file, "utf8")
			.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, "")
			.trim();
	} catch {
		return "";
	}
}

// The style rules followed by the show-me rules. Empty when the style file cannot be
// read, so a host can stay inactive instead of failing.
export function readRules() {
	const style = readBody(STYLE_FILE);
	if (!style) return "";
	return `${style}\n\n${readBody(SHOW_ME_FILE)}`.trim();
}

// One line naming the rules by their bold lead-ins, pointing back at the full text
// already in context. Derived from the rule files so it never drifts from them.
export function buildReminder(rules) {
	const titles = [...rules.matchAll(/^#\s+(.+)$/gm)].map(
		match => `"${match[1].replace(/\s*\([^)]*\)\s*$/, "")}"`,
	);
	const sections = titles.length > 0 ? titles.join(" and ") : '"Plainly"';
	const names = [...rules.matchAll(/^- \*\*(.+?)\*\*/gm)].map(match => match[1]);
	const list = names.length > 0 ? `: ${names.join(", ")}` : "";
	return `Plainly reply style is active. Follow every rule under ${sections} given earlier in this conversation${list}.`;
}
