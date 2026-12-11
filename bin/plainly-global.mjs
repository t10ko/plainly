#!/usr/bin/env node
// Installs Plainly for every project on this machine in the hosts that have no
// Claude Code plugin system: Codex (two user-level hooks) and Antigravity (one
// always-on global rule). Both point back at this checkout's rule files (the style
// and the show-me skill), so a `git pull` here updates every host and no second
// copy of the rules exists.
//
//   node bin/plainly-global.mjs install     add Plainly to every host found
//   node bin/plainly-global.mjs uninstall   remove it again
//   node bin/plainly-global.mjs status      show where it is installed
//
// Codex runs the `rules` and `reminder` commands below through its hooks.
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import { SHOW_ME_FILE, STYLE_FILE, buildReminder, readRules } from "../lib/rules.mjs";

const SCRIPT = fileURLToPath(import.meta.url);
const CODEX_HOME = process.env.CODEX_HOME || path.join(os.homedir(), ".codex");
const CODEX_HOOKS = path.join(CODEX_HOME, "hooks.json");
const ANTIGRAVITY_CONFIG = path.join(os.homedir(), ".gemini", "config");
const ANTIGRAVITY_RULE = path.join(ANTIGRAVITY_CONFIG, "rules", "plainly.md");

// Full rules once per session, then a one-line reminder each prompt, the same split
// the Oh My Pi extension uses so the rules do not pile up in history every turn.
const CODEX_ENTRIES = {
	SessionStart: { matcher: "startup|resume|clear", command: `node "${SCRIPT}" rules` },
	UserPromptSubmit: { command: `node "${SCRIPT}" reminder` },
};

const isOurs = group => group.hooks?.some(hook => hook.command?.includes(SCRIPT));

function readJson(file) {
	return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {};
}

function writeJson(file, value) {
	fs.mkdirSync(path.dirname(file), { recursive: true });
	fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
}

// Drops every Plainly hook group, keeping the user's own hooks untouched.
function withoutPlainly(config) {
	const hooks = { ...(config.hooks ?? {}) };
	for (const event of Object.keys(hooks)) {
		hooks[event] = hooks[event].filter(group => !isOurs(group));
		if (hooks[event].length === 0) delete hooks[event];
	}
	return { ...config, hooks };
}

function installCodex() {
	const config = withoutPlainly(readJson(CODEX_HOOKS));
	for (const [event, { matcher, command }] of Object.entries(CODEX_ENTRIES)) {
		const group = { ...(matcher ? { matcher } : {}), hooks: [{ type: "command", command }] };
		config.hooks[event] = [...(config.hooks[event] ?? []), group];
	}
	writeJson(CODEX_HOOKS, config);
	return `Codex: hooks added to ${CODEX_HOOKS}. Open Codex and trust them under /hooks; until then they do not run.`;
}

function uninstallCodex() {
	if (!fs.existsSync(CODEX_HOOKS)) return "Codex: nothing to remove.";
	const config = withoutPlainly(readJson(CODEX_HOOKS));
	if (Object.keys(config.hooks).length === 0) delete config.hooks;
	writeJson(CODEX_HOOKS, config);
	return `Codex: hooks removed from ${CODEX_HOOKS}.`;
}

// Antigravity inlines an `@[label](path)` import, so the rule file holds only the
// always-on trigger and pointers to the style file and the show-me skill.
function installAntigravity() {
	fs.mkdirSync(path.dirname(ANTIGRAVITY_RULE), { recursive: true });
	fs.writeFileSync(
		ANTIGRAVITY_RULE,
		`---\ntrigger: always_on\n---\n\n@[Plainly reply rules](${STYLE_FILE})\n\n@[Plainly show-me rules](${SHOW_ME_FILE})\n`,
	);
	return `Antigravity: global rule written to ${ANTIGRAVITY_RULE}.`;
}

function uninstallAntigravity() {
	if (!fs.existsSync(ANTIGRAVITY_RULE)) return "Antigravity: nothing to remove.";
	fs.rmSync(ANTIGRAVITY_RULE);
	return `Antigravity: removed ${ANTIGRAVITY_RULE}.`;
}

function status() {
	const codex = Object.values(readJson(CODEX_HOOKS).hooks ?? {}).flat().some(isOurs);
	return [
		`Codex: ${codex ? "installed" : "not installed"} (${CODEX_HOOKS})`,
		`Antigravity: ${fs.existsSync(ANTIGRAVITY_RULE) ? "installed" : "not installed"} (${ANTIGRAVITY_RULE})`,
	].join("\n");
}

// A host is set up only when its config folder already exists on this machine.
function forEachHost(codex, antigravity) {
	const lines = [];
	lines.push(fs.existsSync(CODEX_HOME) ? codex() : `Codex: skipped, ${CODEX_HOME} not found.`);
	lines.push(
		fs.existsSync(ANTIGRAVITY_CONFIG)
			? antigravity()
			: `Antigravity: skipped, ${ANTIGRAVITY_CONFIG} not found.`,
	);
	return lines.join("\n");
}

const commands = {
	install: () => forEachHost(installCodex, installAntigravity),
	uninstall: () => forEachHost(uninstallCodex, uninstallAntigravity),
	status,
	rules: () => readRules(),
	reminder: () => {
		const rules = readRules();
		return rules ? buildReminder(rules) : "";
	},
};

const command = commands[process.argv[2]];
if (!command) {
	console.error("Usage: node bin/plainly-global.mjs install | uninstall | status");
	process.exit(1);
}
const output = command();
if (output) console.log(output);
