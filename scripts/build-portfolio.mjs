import { mkdir, readFile, writeFile } from "node:fs/promises";

const readJson = async (path) => JSON.parse(await readFile(new URL(path, import.meta.url), "utf8"));
const [experience, openSource, resumes] = await Promise.all([
  readJson("../data/experience.json"),
  readJson("../data/open-source.json"),
  readJson("../data/resumes.json"),
]);
const htmlPath = new URL("../index.html", import.meta.url);
const resumePagePath = new URL("../resume/index.html", import.meta.url);
let html = await readFile(htmlPath, "utf8");
const escape = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[char]);
const link = (url, label) => `<a href="${escape(url)}" target="_blank" rel="noopener noreferrer">${escape(label)}</a>`;

if (new Set(experience.internships.map((item) => item.id)).size !== experience.internships.length
  || experience.internships.length !== experience.internshipRelationships) {
  throw new Error("Internship relationship count does not match unique experience records.");
}
const contributionSets = [
  ["merged", openSource.mergedUpstream],
  ["open", openSource.openUpstream],
  ["closed", openSource.closedUnmergedUpstream],
];
const allPullRequests = contributionSets.flatMap(([status, records]) => records.map((record) => ({ ...record, status })));
if (allPullRequests.some((item) => !Number.isInteger(item.number) || item.number < 1
  || !/^https:\/\/github\.com\/[^/]+\/[^/]+\/pull\/\d+$/.test(item.url)
  || !/^https:\/\/github\.com\/[^/]+\/[^/]+$/.test(item.repositoryUrl)
  || !["bug-fix", "feature", "testing", "documentation", "refactoring"].includes(item.type)
  || (item.status === "merged" && !/^\d{4}-\d{2}-\d{2}$/.test(item.mergedAt || ""))
  || (item.status !== "merged" && item.mergedAt))) {
  throw new Error("Contribution snapshot contains an invalid or incorrectly classified PR record.");
}
if (new Set(allPullRequests.map((item) => item.url)).size !== allPullRequests.length) {
  throw new Error("Duplicate pull request in contribution snapshot.");
}
const defaultResumes = resumes.filter((resume) => resume.isDefault);
if (resumes.length !== 6 || defaultResumes.length !== 1
  || new Set(resumes.map((resume) => resume.id)).size !== resumes.length
  || resumes.some((resume) => !/^[a-z0-9-]+$/.test(resume.id)
    || !resume.title
    || !/^assets\/resumes\/[A-Za-z0-9_-]+\.pdf$/.test(resume.path)
    || resume.sourceFilename !== resume.path.split("/").at(-1)
    || !/^\d{4}-\d{2}-\d{2}$/.test(resume.versionDate)
    || typeof resume.isDefault !== "boolean")) {
  throw new Error("Resume inventory must have six unique, valid entries and exactly one default.");
}
for (const resume of resumes) {
  const pdf = await readFile(new URL(`../${resume.path}`, import.meta.url));
  if (!pdf.subarray(0, 5).equals(Buffer.from("%PDF-")) || !pdf.subarray(-1024).includes(Buffer.from("%%EOF"))) {
    throw new Error(`Resume PDF is missing or invalid: ${resume.path}`);
  }
}

const experienceHtml = experience.internships.map((item) => `
<article class="tl-item">
  <div class="when">${escape(item.dates)} · ${escape(item.status)} · ${escape(item.arrangement)}</div>
  <h3>${escape(item.role)} <span>@ ${escape(item.organization)}</span></h3>
  <p class="what">${escape(item.summary)}</p>
  <ul>${item.achievements.map((achievement) => `<li>${escape(achievement)}</li>`).join("")}</ul>
  <p class="experience-stack">${item.technologies.map((technology) => `<span>${escape(technology)}</span>`).join("")}</p>
</article>`).join("\n");
const engagementsHtml = experience.additionalEngagements.map((item) => `
<article class="tl-item">
  <div class="when">${escape(item.dates)} · PROJECT ASSIGNMENT</div>
  <h3>${escape(item.role)} <span>@ ${escape(item.organization)}</span></h3>
  <p class="what">${escape(item.summary)}</p>
  <ul>${item.achievements.map((achievement) => `<li>${escape(achievement)}</li>`).join("")}</ul>
  <p class="experience-stack">${item.technologies.map((technology) => `<span>${escape(technology)}</span>`).join("")}</p>
</article>`).join("\n");
const featuredHtml = openSource.mergedUpstream.map((item) => `
<article class="oss-row" data-oss-type="${escape(item.type)}" data-merged-at="${escape(item.mergedAt)}" data-search="${escape([item.repository, `#${item.number}`, item.title, item.summary, item.type, ...item.technology].join(" ").toLowerCase())}">
  <span class="oss-row-type">${escape(item.type.replace("-", " "))}</span>
  <div class="oss-row-main"><h3>${link(item.url, `${escape(item.repository)} · #${item.number}`)}</h3><p>${escape(item.title)}</p><details class="oss-row-details"><summary>Contribution details</summary><p>${escape(item.summary)}</p><p>Technologies: ${escape(item.technology.join(" · "))}</p></details></div>
  <span class="oss-row-date">${escape(item.mergedAt)}</span>
  ${link(item.repositoryUrl, "Repository ↗")}
</article>`).join("\n");
const inventoryHtml = (label, records, status) => `<h3>${escape(label)}</h3><ul>${records.map((item) => `
<li><strong>${escape(item.repository)} #${item.number}</strong> — ${escape(status)} · ${escape(item.type)} — ${escape(item.title)}${item.mergedAt ? ` · merged ${escape(item.mergedAt)}` : ""}
<br>${escape(item.summary || "")}<br>${link(item.url, "Pull Request")} · ${link(item.repositoryUrl, "Repository")}</li>`).join("")}
</ul>`;
const completeInventory = [
  inventoryHtml("Open upstream pull requests", openSource.openUpstream, "open"),
  inventoryHtml("Closed without merge", openSource.closedUnmergedUpstream, "closed, not merged"),
].join("\n");
const replaceRegion = (source, start, end, content) => {
  const pattern = new RegExp(`(${start})[\\s\\S]*?(${end})`);
  if (!pattern.test(source)) throw new Error(`Missing generated HTML markers: ${start}/${end}`);
  return source.replace(pattern, `$1\n${content}\n$2`);
};

html = replaceRegion(html, "<!-- EXPERIENCE_HTML_START -->", "<!-- EXPERIENCE_HTML_END -->", experienceHtml);
html = replaceRegion(html, "<!-- ENGAGEMENT_HTML_START -->", "<!-- ENGAGEMENT_HTML_END -->", engagementsHtml);
html = replaceRegion(html, "<!-- OSS_FEATURED_START -->", "<!-- OSS_FEATURED_END -->", featuredHtml);
html = replaceRegion(html, "<!-- OSS_INVENTORY_START -->", "<!-- OSS_INVENTORY_END -->", completeInventory);
html = html.replace(/<strong id="mergedCount">[^<]*<\/strong>/, `<strong id="mergedCount">${openSource.mergedUpstream.length} merged external contributions</strong>`);
html = html.replace(/<div[^>]*id="ossCounts"[^>]*>[\s\S]*?<\/div>/, `<div class="oss-counts" id="ossCounts" aria-label="Contribution counts"><span>${openSource.mergedUpstream.length} merged</span><span>${openSource.openUpstream.length} open</span><span>${openSource.closedUnmergedUpstream.length} closed unmerged</span><span>${new Set(openSource.mergedUpstream.map((item) => item.repository)).size} repositories</span></div>`);
html = html.replace(/(<button class="filter-btn active" type="button" data-oss-type="all"[^>]*>)[^<]*(<\/button>)/, `$1All · ${openSource.mergedUpstream.length}$2`);
for (const type of ["bug-fix", "feature", "testing", "documentation", "refactoring"]) {
  const button = new RegExp(`(<button class="filter-btn" type="button" data-oss-type="${type}"[^>]*>)[^<]*(</button>)`);
  const count = openSource.mergedUpstream.filter((item) => item.type === type).length;
  const label = { "bug-fix": "Bug fixes", feature: "Features", testing: "Testing", documentation: "Documentation", refactoring: "Refactoring" }[type];
  html = html.replace(button, `$1${label} · ${count}$2`);
}
html = html.replace(/verified against GitHub pull-request records as of [^.<]+/, `verified against GitHub pull-request records as of ${escape(openSource.refreshedAt)}`);
html = html.replace(/<b id="internshipMetric">[^<]*<\/b>/, `<b id="internshipMetric">${experience.internshipRelationships}</b>`);
html = html.replace(/<b id="openSourceMetric">[^<]*<\/b>/, `<b id="openSourceMetric">${openSource.mergedUpstream.length}</b>`);
html = html.replace(/id="termbody"[^>]*/, `id="termbody" data-internships="${experience.internshipRelationships}" data-merged="${openSource.mergedUpstream.length}" data-repositories="${new Set(openSource.mergedUpstream.map((item) => item.repository)).size}" data-organizations="${escape(experience.internships.map((item) => item.organization).join(", "))}"`);
await writeFile(htmlPath, html);
const defaultResume = defaultResumes[0];
const resumeOptions = resumes.map((resume) => `<option value="${escape(resume.id)}"${resume.isDefault ? " selected" : ""}>${escape(resume.title)}</option>`).join("\n");
const resumeJson = JSON.stringify(resumes).replace(/</g, "\\u003c");
const resumeHtml = `<!DOCTYPE html>
<html lang="en" class="dark">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#07070B">
<meta name="description" content="Choose and view a role-specific resume for Chirag Gupta.">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%2307070B'/%3E%3Ctext x='32' y='42' font-family='monospace' font-size='26' font-weight='bold' text-anchor='middle' fill='%23C8FF2E'%3ECG%3C/text%3E%3C/svg%3E">
<title>${escape(defaultResume.title)} Resume — Chirag Gupta</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="preload" as="style" href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;700&family=Archivo:wght@700;800;900&display=swap" onload="this.onload=null;this.rel='stylesheet'">
<noscript><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;700&family=Archivo:wght@700;800;900&display=swap"></noscript>
<link rel="stylesheet" href="../assets/css/portfolio.css">
</head>
<body>
<a class="skip-link" href="#resume-main">Skip to resume</a>
<div class="orb a" aria-hidden="true"></div><div class="orb b" aria-hidden="true"></div>
<nav class="resume-site-nav" aria-label="Resume viewer">
  <a class="logo" href="../#top" aria-label="Chirag Gupta portfolio home">CG<b>://</b></a>
  <a class="resume-nav" href="../#top">← Back to Portfolio</a>
</nav>
<main class="resume-page" id="resume-main">
  <header class="resume-heading">
    <div class="eyebrow">CAREER DOCUMENTS //</div>
    <h1>Professional Resumes</h1>
    <p id="resumeTitle" class="resume-selected-title">${escape(defaultResume.title)} Resume</p>
    <div class="resume-controls">
      <label for="resumeRole">Select a role</label>
      <select id="resumeRole" aria-describedby="resumeRecommendation">
        ${resumeOptions}
      </select>
      <span id="resumeRecommendation" class="resume-recommended">Backend Engineer · Recommended default</span>
    </div>
    <div class="resume-actions">
      <a class="btn p" id="resumeDownload" href="../${escape(defaultResume.path)}" download>Download PDF</a>
      <a class="btn g" id="resumeOpen" href="../${escape(defaultResume.path)}" target="_blank" rel="noopener noreferrer">Open PDF in New Tab</a>
    </div>
  </header>
  <section class="resume-preview" aria-label="Selected resume preview">
    <div class="resume-mobile-preview" id="resumeMobilePreview">
      <p>For a readable mobile view, open the selected PDF in your browser.</p>
      <a id="resumeMobileOpen" href="../${escape(defaultResume.path)}" target="_blank" rel="noopener noreferrer">Open selected PDF ↗</a>
      <a id="resumeMobileDownload" href="../${escape(defaultResume.path)}" download>Download selected PDF ↓</a>
    </div>
    <iframe id="resumeFrame" title="Preview: ${escape(defaultResume.title)} resume" src="../${escape(defaultResume.path)}">
      <p>Your browser cannot display embedded PDFs. <a href="../${escape(defaultResume.path)}" target="_blank" rel="noopener noreferrer">Open the PDF</a> or <a href="../${escape(defaultResume.path)}" download>download it</a>.</p>
    </iframe>
  </section>
  <noscript><p class="resume-noscript">JavaScript is disabled; the Backend Engineer resume is shown. <a href="../${escape(defaultResume.path)}" target="_blank" rel="noopener noreferrer">Open PDF</a> · <a href="../${escape(defaultResume.path)}" download>Download PDF</a>.</p></noscript>
</main>
<script type="application/json" id="resumeInventory">${resumeJson}</script>
<script src="../assets/js/resume-viewer.js" defer></script>
</body>
</html>
`;
await mkdir(new URL("../resume/", import.meta.url), { recursive: true });
await writeFile(resumePagePath, resumeHtml);
console.log(`Built static portfolio: ${experience.internshipRelationships} internships, ${openSource.mergedUpstream.length} merged upstream PRs.`);
