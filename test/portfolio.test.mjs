import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import test from "node:test";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");

test("generated page includes all evidence-backed career and PR records", async () => {
  execFileSync(process.execPath, ["scripts/build-portfolio.mjs"], { stdio: "ignore" });
  const experience = JSON.parse(await read("data/experience.json"));
  const contributions = JSON.parse(await read("data/open-source.json"));
  const html = await read("index.html");
  const generatedExperience = html.split("<!-- EXPERIENCE_HTML_START -->")[1].split("<!-- EXPERIENCE_HTML_END -->")[0];
  const generatedEngagements = html.split("<!-- ENGAGEMENT_HTML_START -->")[1].split("<!-- ENGAGEMENT_HTML_END -->")[0];
  const inventory = html.split("<!-- OSS_INVENTORY_START -->")[1].split("<!-- OSS_INVENTORY_END -->")[0];

  assert.equal(experience.internships.length, experience.internshipRelationships);
  assert.equal((generatedExperience.match(/class="tl-item"/g) || []).length, experience.internships.length);
  assert.match(generatedEngagements, /Elvara Group/);
  assert.match(generatedEngagements, /PROJECT ASSIGNMENT/);
  assert.equal((inventory.match(/<li><strong>/g) || []).length,
    contributions.mergedUpstream.length + contributions.openUpstream.length + contributions.closedUnmergedUpstream.length);
  assert.equal((html.match(/class="oss-card"/g) || []).length, contributions.mergedUpstream.filter((item) => item.featured).length);
  assert.match(html, /not clinically validated/);
  assert.doesNotMatch(html, /published research paper|catches 9\/10 at-risk cases/i);
});

test("all static local HTML and CSS references resolve", async () => {
  const html = await read("index.html");
  const css = await read("assets/css/portfolio.css");
  const js = await read("assets/js/portfolio.js");
  const references = [
    ...[...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((match) => match[1]),
    ...[...css.matchAll(/url\((['"]?)([^)'"]+)\1\)/g)].map((match) => match[2]),
    ...[...js.matchAll(/["'](assets\/[^"']+)["']/g)].map((match) => match[1]),
  ].map((value) => decodeURIComponent(value)).filter((value) => !/^(?:#|https?:|mailto:|data:|\/\/)/i.test(value));

  for (const reference of references) {
    const path = reference.split(/[?#]/, 1)[0];
    assert.ok(await readFile(new URL(`../${path}`, import.meta.url)).then(() => true, () => false), `Missing local reference: ${reference}`);
  }
});

test("resume links use one fixed public PDF and hide the mobile-only menu", async () => {
  const html = await read("index.html");
  assert.match(html, /href="assets\/Chirag-Resume\.pdf"/);
  assert.doesNotMatch(html, /chirag resume new|data-resume|sessionStorage/i);
  assert.match(html, /class="nav-toggle"[^>]*aria-expanded="false"/);
});

test("portfolio build is repeatable and keeps the generated snapshot synchronized", async () => {
  const before = await read("index.html");
  execFileSync(process.execPath, ["scripts/build-portfolio.mjs"], { stdio: "ignore" });
  const after = await read("index.html");
  assert.equal(after, before);
});

test("GitHub refresh helpers pass their offline self-check", () => {
  const result = execFileSync(process.execPath, ["scripts/update-open-source.mjs", "--self-test"], { encoding: "utf8" });
  assert.match(result, /Self-check passed/);
});
