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
    contributions.openUpstream.length + contributions.closedUnmergedUpstream.length);
  assert.doesNotMatch(inventory, /Merged upstream contributions/);
  assert.equal((html.match(/class="oss-row"/g) || []).length, contributions.mergedUpstream.length);
  assert.equal((html.match(/class="oss-row-details"/g) || []).length, contributions.mergedUpstream.length);
  for (const type of ["bug-fix", "feature", "testing", "documentation", "refactoring"]) {
    assert.equal((html.match(new RegExp(`class="oss-row" data-oss-type="${type}"`, "g")) || []).length,
      contributions.mergedUpstream.filter((item) => item.type === type).length);
  }
  assert.match(html, /id="ossSearch"/);
  assert.match(html, /id="ossPagination"/);
  assert.match(html, /id="ossSort"/);
  assert.match(html, /id="ossReset"/);
  assert.match(html, /View contribution history on GitHub/);
  assert.match(html, /id="ossCounts"/);
  assert.match(html, /id="ossList"/);
  assert.doesNotMatch(html, /id="ossFeatured"/);
  assert.match(html, new RegExp(`verified against GitHub pull-request records as of ${contributions.refreshedAt}`));
  assert.match(html, /not clinically validated/);
  assert.doesNotMatch(html, /published research paper|catches 9\/10 at-risk cases/i);
});

test("all static local HTML and CSS references resolve", async () => {
  const html = await read("index.html");
  const css = await read("assets/css/portfolio.css");
  const js = await read("assets/js/portfolio.js");
  const viewer = await read("resume/index.html");
  const resumeJs = await read("assets/js/resume-viewer.js");
  const references = [
    ...[...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((match) => match[1]),
    ...[...viewer.matchAll(/(?:src|href)="([^"]+)"/g)].map((match) => match[1]),
    ...[...css.matchAll(/url\((['"]?)([^)'"]+)\1\)/g)].map((match) => match[2]),
    ...[...js.matchAll(/["'](assets\/[^"']+)["']/g)].map((match) => match[1]),
    ...[...resumeJs.matchAll(/["'`]((?:\.\.\/)?assets\/[^"'`]+)["'`]/g)].map((match) => match[1]),
  ].map((value) => decodeURIComponent(value)).filter((value) => !/^(?:#|https?:|mailto:|data:|\/\/)/i.test(value));

  for (const reference of references) {
    const local = reference.split(/[?#]/, 1)[0];
    const path = local === "/resume/" || local === "resume/" ? "resume/index.html" : local.startsWith("../") ? local.slice(3) || "index.html" : local.replace(/^\/+/, "");
    assert.ok(await readFile(new URL(`../${path}`, import.meta.url)).then(() => true, () => false), `Missing local reference: ${reference}`);
  }
});

test("portfolio Resume links open the generated viewer and hide the mobile-only menu", async () => {
  const html = await read("index.html");
  assert.equal((html.match(/href="resume\/"/g) || []).length, 3);
  assert.match(await read("assets/js/portfolio.js"), /name==='resume'\)\{[^}]*link\.href='resume\/'/);
  assert.doesNotMatch(html, /Chirag-Resume\.pdf|chirag resume new|data-resume|sessionStorage/i);
  assert.match(html, /class="nav-toggle"[^>]*aria-expanded="false"/);
  assert.match(html, /<details class="nav-more">/);
  assert.match(html, /<details class="term">/);
  assert.doesNotMatch(await read("assets/js/portfolio.js"), /wheel over the strip|addEventListener\('wheel'/);
});

test("external fonts do not block first paint and the hero image is prioritized", async () => {
  const html = await read("index.html");
  const viewer = await read("resume/index.html");
  assert.match(html, /rel="preload" as="style" href="https:\/\/fonts\.googleapis\.com\/[^"]+" onload="this\.onload=null;this\.rel='stylesheet'"/);
  assert.match(html, /<noscript><link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com/);
  assert.match(viewer, /rel="preload" as="style" href="https:\/\/fonts\.googleapis\.com\/[^"]+" onload="this\.onload=null;this\.rel='stylesheet'"/);
  assert.match(viewer, /<noscript><link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com/);
  assert.match(html, /rel="preload" as="image" href="assets\/images\/hero\/chirag-headshot\.webp" fetchpriority="high"/);
});

test("resume inventory contains six valid PDFs and one backend default", async () => {
  execFileSync(process.execPath, ["scripts/build-portfolio.mjs"], { stdio: "ignore" });
  const inventory = JSON.parse(await read("data/resumes.json"));
  assert.equal(inventory.length, 6);
  assert.equal(inventory.filter((resume) => resume.isDefault).length, 1);
  assert.equal(inventory.find((resume) => resume.isDefault).id, "backend");
  assert.deepEqual(inventory.map((resume) => resume.id), [
    "backend", "python-automation", "nodejs-fullstack",
    "platform-cloud-go", "ai-data", "software-security",
  ]);
  for (const resume of inventory) {
    assert.match(resume.versionDate, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(resume.linkCount > 0);
    assert.match(resume.path, /^assets\/resumes\/[A-Za-z0-9_-]+\.pdf$/);
    const pdf = await readFile(new URL(`../${resume.path}`, import.meta.url));
    assert.ok(pdf.subarray(0, 5).equals(Buffer.from("%PDF-")), `${resume.id} is not a PDF`);
    assert.ok(pdf.subarray(-1024).includes(Buffer.from("%%EOF")), `${resume.id} is incomplete`);
  }
});

test("public resume PDFs have no phone text and retain their URI hyperlinks", () => {
  const result = execFileSync("python", ["scripts/import-resumes.py", "--verify-public"], { encoding: "utf8" });
  assert.equal((result.match(/working link annotations, no phone text/g) || []).length, 6);
});

test("generated resume viewer has a default direct preview and role links", async () => {
  execFileSync(process.execPath, ["scripts/build-portfolio.mjs"], { stdio: "ignore" });
  const viewer = await read("resume/index.html");
  assert.match(viewer, /Professional Resumes/);
  assert.match(viewer, /<iframe[^>]+assets\/resumes\/Chirag_Gupta_Backend_Engineer_Resume\.pdf/);
  assert.match(viewer, /href="\.\.\/assets\/resumes\/Chirag_Gupta_Backend_Engineer_Resume\.pdf"[^>]+download/);
  for (const role of ["backend", "python-automation", "nodejs-fullstack", "platform-cloud-go", "ai-data", "software-security"]) {
    assert.match(viewer, new RegExp(`value="${role}"`));
  }
  const script = await read("assets/js/resume-viewer.js");
  assert.match(script, /searchParams\.set\("role", resume\.id\)/);
  assert.match(script, /history\.pushState/);
  assert.match(script, /addEventListener\("popstate"/);
  assert.match(script, /byId\.get\(requestedRole\) \|\| defaultResume/);
});

test("portfolio build is repeatable and keeps the generated snapshot synchronized", async () => {
  const before = await read("index.html");
  const resumeBefore = await read("resume/index.html");
  execFileSync(process.execPath, ["scripts/build-portfolio.mjs"], { stdio: "ignore" });
  const after = await read("index.html");
  const resumeAfter = await read("resume/index.html");
  assert.equal(after, before);
  assert.equal(resumeAfter, resumeBefore);
});

test("GitHub refresh helpers pass their offline self-check", () => {
  const result = execFileSync(process.execPath, ["scripts/update-open-source.mjs", "--self-test"], { encoding: "utf8" });
  assert.match(result, /Self-check passed/);
});
