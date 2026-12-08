import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { readFile, rename, writeFile } from "node:fs/promises";

const api = "https://api.github.com";
const user = "chirag-gupta7";
const dataUrl = new URL("../data/open-source.json", import.meta.url);
const token = process.argv.includes("--self-test") ? "" : process.env.GITHUB_TOKEN || process.env.GH_TOKEN || (() => {
  try { return execFileSync("gh", ["auth", "token"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim(); }
  catch { return ""; }
})();
const headers = {
  Accept: "application/vnd.github+json",
  "X-GitHub-Api-Version": "2022-11-28",
  "User-Agent": "portfolio-open-source-refresh",
  ...(token ? { Authorization: `Bearer ${token}` } : {}),
};
async function getJson(url) {
  if (new URL(url).origin !== api) throw new Error("Refusing to fetch a non-GitHub API URL.");
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error(`GitHub API ${response.status} for ${new URL(url).pathname}; snapshot left unchanged.`);
  return response.json();
}
function classify(title) {
  const text = title.toLowerCase();
  if (/test|coverage|ci\W/.test(text)) return "testing";
  if (/doc|guide|readme/.test(text)) return "documentation";
  if (/refactor/.test(text)) return "refactoring";
  if (/fix|bug/.test(text)) return "bug-fix";
  return "feature";
}
async function mapLimit(items, limit, fn) {
  const output = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const index = next++;
      output[index] = await fn(items[index]);
    }
  }));
  return output;
}

if (process.argv.includes("--self-test")) {
  assert.equal(classify("Fix a crash"), "bug-fix");
  assert.equal(classify("Add a feature"), "feature");
  assert.equal(classify("Add unit tests"), "testing");
  assert.equal(classify("Document setup"), "documentation");
  assert.deepEqual(await mapLimit([1, 2, 3], 2, async (value) => value * 2), [2, 4, 6]);
  console.log("Self-check passed.");
} else {
const old = JSON.parse(await readFile(dataUrl, "utf8"));
const first = await getJson(`${api}/search/issues?q=${encodeURIComponent(`is:pr author:${user}`)}&per_page=100&page=1`);
if (!Number.isInteger(first.total_count) || first.total_count < 1 || first.total_count > 1000) {
  throw new Error("GitHub PR search returned an empty or truncated result; the existing snapshot was preserved.");
}
const pages = [first.items];
for (let page = 2; page <= Math.ceil(first.total_count / 100); page++) {
  pages.push((await getJson(`${api}/search/issues?q=${encodeURIComponent(`is:pr author:${user}`)}&per_page=100&page=${page}`)).items);
}
const searchResults = pages.flat();
if (searchResults.length !== first.total_count) {
  throw new Error(`Incomplete PR search (${searchResults.length}/${first.total_count}); snapshot preserved.`);
}
const external = [...new Map(searchResults
  .filter((item) => item.repository_url.split("/").at(-2)?.toLowerCase() !== user)
  .map((item) => [item.html_url.toLowerCase(), item])).values()];
if (!external.length) throw new Error("No external PRs were found; the existing snapshot was preserved.");

const prior = new Map([...old.mergedUpstream, ...old.openUpstream, ...old.closedUnmergedUpstream]
  .map((item) => [item.url.toLowerCase(), item]));
const details = await mapLimit(external, 4, async (item) => {
  const url = item.pull_request?.url;
  if (!url) throw new Error(`Search result is missing PR API URL (${item.html_url}); snapshot preserved.`);
  const pr = await getJson(url);
  const match = /^https:\/\/api\.github\.com\/repos\/([^/]+\/[^/]+)$/.exec(item.repository_url);
  if (!match) throw new Error(`Search result contains an invalid repository URL (${item.html_url}); snapshot preserved.`);
  const repo = match[1];
  const previous = prior.get(pr.html_url.toLowerCase());
  const record = {
    ...(previous || {}),
    repository: repo,
    number: pr.number,
    title: pr.title,
    type: previous?.type || classify(pr.title),
    summary: previous?.summary || pr.title,
    technology: previous?.technology || [],
    url: pr.html_url,
    repositoryUrl: `https://github.com/${repo}`,
    featured: previous?.featured || false,
    ...(pr.merged_at ? { mergedAt: pr.merged_at.slice(0, 10) } : {}),
  };
  if (!pr.merged_at) delete record.mergedAt;
  return { record, merged: Boolean(pr.merged_at), open: pr.state === "open" };
});
const snapshot = {
  schemaVersion: 1,
  refreshedAt: new Date().toISOString().slice(0, 10),
  source: `GitHub PR search for is:pr author:${user}; personal repositories excluded; each external PR state checked through the PR API.`,
  mergedUpstream: details.filter((item) => item.merged).map((item) => item.record),
  openUpstream: details.filter((item) => !item.merged && item.open).map((item) => item.record),
  closedUnmergedUpstream: details.filter((item) => !item.merged && !item.open).map((item) => item.record),
};
if (!snapshot.mergedUpstream.length
  || new Set(details.map((item) => item.record.url.toLowerCase())).size !== details.length) {
  throw new Error("Refreshed PR snapshot failed integrity checks; the existing snapshot was preserved.");
}
const temporaryUrl = new URL("../data/open-source.json.tmp", import.meta.url);
await writeFile(temporaryUrl, `${JSON.stringify(snapshot, null, 2)}\n`);
await rename(temporaryUrl, dataUrl);
console.log(`Refreshed ${snapshot.mergedUpstream.length} merged, ${snapshot.openUpstream.length} open and ${snapshot.closedUnmergedUpstream.length} closed unmerged external PRs.`);
}
