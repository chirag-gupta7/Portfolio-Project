import { readFile, writeFile } from "node:fs/promises";

const readJson = async (path) => JSON.parse(await readFile(new URL(path, import.meta.url), "utf8"));
const [experience, openSource] = await Promise.all([
  readJson("../data/experience.json"),
  readJson("../data/open-source.json"),
]);
const htmlPath = new URL("../index.html", import.meta.url);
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
const featuredHtml = openSource.mergedUpstream.filter((item) => item.featured).map((item) => `
<article class="oss-card" data-oss-type="${escape(item.type)}">
  <p class="oss-type">${escape(item.type.replace("-", " "))} · ${escape(item.technology.join(" / "))}</p>
  <h3>${escape(item.repository)} · #${item.number}</h3>
  <p>${escape(item.summary)}</p>
  <p class="oss-pr-title">${escape(item.title)}</p>
  ${link(item.url, "Pull Request ↗")} · ${link(item.repositoryUrl, "Repository")}
</article>`).join("\n");
const inventoryHtml = (label, records, status) => `<h3>${escape(label)}</h3><ul>${records.map((item) => `
<li><strong>${escape(item.repository)} #${item.number}</strong> — ${escape(status)} · ${escape(item.type)} — ${escape(item.title)}${item.mergedAt ? ` · merged ${escape(item.mergedAt)}` : ""}
<br>${escape(item.summary || "")}<br>${link(item.url, "Pull Request")} · ${link(item.repositoryUrl, "Repository")}</li>`).join("")}
</ul>`;
const completeInventory = [
  inventoryHtml("Merged upstream contributions", openSource.mergedUpstream, "merged"),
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
html = html.replace(/<b id="internshipMetric">[^<]*<\/b>/, `<b id="internshipMetric">${experience.internshipRelationships}</b>`);
html = html.replace(/<b id="openSourceMetric">[^<]*<\/b>/, `<b id="openSourceMetric">${openSource.mergedUpstream.length}</b>`);
await writeFile(htmlPath, html);
console.log(`Built static portfolio: ${experience.internshipRelationships} internships, ${openSource.mergedUpstream.length} merged upstream PRs.`);
