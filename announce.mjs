// Feedkeeping Release Announcer. Runs on the Node that GitHub runners ship with; no dependencies.
import { readFileSync, appendFileSync } from "node:fs";

const env = (k, d = "") => (process.env[k] ?? "").trim() || d;
const yes = (k) => ["true", "1", "yes"].includes(env(k).toLowerCase());
const output = (k, v) => process.env.GITHUB_OUTPUT && appendFileSync(process.env.GITHUB_OUTPUT, `${k}=${v}\n`);
const fail = (msg) => { console.log(`::error::${msg}`); process.exit(1); };

const event = process.env.GITHUB_EVENT_PATH ? JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, "utf8")) : {};
const release = event.release;
if (!release) fail("No release in this event. Trigger the workflow with `on: release: types: [published]`.");

if (release.prerelease && yes("FK_SKIP_PRERELEASES")) {
  console.log(`Skipping pre-release ${release.tag_name}.`);
  output("status", "skipped");
  process.exit(0);
}

// Release notes as plain text: no Markdown headings, emphasis, links or images; trimmed to a tweet-friendly length.
const notes = (release.body ?? "")
  .replace(/<!--[\s\S]*?-->/g, "")
  .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
  .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
  .replace(/^#{1,6}\s*/gm, "")
  .replace(/^\s*[-*+]\s+/gm, "• ")
  .replace(/[*_`]/g, "")
  // GitHub handles aren't the same people on X or Threads: don't turn them into mentions there.
  .replace(/(^|[\s(])@([\w-]+)/g, "$1$2")
  .replace(/[ \t]+$/gm, "")
  .replace(/\n{3,}/g, "\n\n")
  .trim();
const short = notes.length > 400 ? `${notes.slice(0, 399).replace(/\s+\S*$/, "")}…` : notes;

const vars = {
  repo: event.repository?.name ?? process.env.GITHUB_REPOSITORY?.split("/")[1] ?? "",
  name: release.name || release.tag_name,
  tag: release.tag_name,
  url: release.html_url,
  notes: short,
};
const fill = (t) => t.replace(/\\n/g, "\n").replace(/\{(repo|name|tag|url|notes)\}/g, (_, k) => vars[k]).trim();
const caption = fill(env("FK_MESSAGE", "{repo} {tag} is out: {name}\\n\\n{url}"));
// Placeholders also work in every text value of `options` (e.g. a shorter caption for X).
const fillAll = (v) => typeof v === "string" ? fill(v) : Array.isArray(v) ? v.map(fillAll)
  : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fillAll(x)])) : v;

const platforms = env("FK_PLATFORMS").split(",").map((s) => s.trim()).filter(Boolean);
if (!platforms.length) fail("Set `platforms`, e.g. linkedin,x,threads.");

const body = { caption, platforms, profile: env("FK_PROFILE", "default") };
if (env("FK_OPTIONS")) {
  try { body.options = fillAll(JSON.parse(env("FK_OPTIONS"))); } catch { fail("`options` must be JSON."); }
}
if (yes("FK_REQUIRE_APPROVAL")) body.require_approval = true;

if (yes("FK_DRY_RUN")) {
  console.log(`Dry run. Would post to ${platforms.join(", ")}:\n\n${caption}`);
  output("status", "dry_run");
  process.exit(0);
}
if (!env("FK_KEY")) fail("Set `api-key` (store your Feedkeeping key as a secret).");

const res = await fetch(`${env("FK_API_URL", "https://feedkeeping.com/api")}/v1/posts`, {
  method: "POST",
  headers: { Authorization: `Bearer ${env("FK_KEY")}`, "Content-Type": "application/json" },
  body: JSON.stringify(body),
});
const post = await res.json().catch(() => ({}));
if (!res.ok) fail(`Feedkeeping answered ${res.status} ${post.error?.code ?? ""}: ${post.error?.message ?? res.statusText}`);

if (post.approval_id) {
  console.log(`Waiting for approval in your Feedkeeping dashboard (${post.approval_id}).`);
  output("status", post.status);
  process.exit(0);
}

console.log(`Post ${post.id}: ${post.status}`);
const summary = [`### Release announced: ${post.status}`, "", "| Network | Result |", "|---|---|"];
for (const [network, r] of Object.entries(post.results ?? {})) {
  console.log(`  ${network.padEnd(10)} ${r.ok ? "✓" : "✗"} ${r.url ?? r.error ?? r.status}`);
  summary.push(`| ${network} | ${r.ok ? (r.url ? `[${r.status}](${r.url})` : r.status) : `✗ ${r.error ?? r.status}`} |`);
}
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary.join("\n") + "\n");
output("post-id", post.id);
output("status", post.status);
if (post.status === "failed") fail("Every network failed; see the results above.");
