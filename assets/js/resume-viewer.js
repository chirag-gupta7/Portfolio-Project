const resumes = JSON.parse(document.getElementById("resumeInventory").textContent);
const byId = new Map(resumes.map((resume) => [resume.id, resume]));
const defaultResume = resumes.find((resume) => resume.isDefault);
const roleSelect = document.getElementById("resumeRole");
const title = document.getElementById("resumeTitle");
const frame = document.getElementById("resumeFrame");
const download = document.getElementById("resumeDownload");
const open = document.getElementById("resumeOpen");
const mobileOpen = document.getElementById("resumeMobileOpen");
const mobileDownload = document.getElementById("resumeMobileDownload");

function renderResume(resume) {
  const pdf = new URL(`../${resume.path}`, window.location.href).href;
  roleSelect.value = resume.id;
  title.textContent = `${resume.title} Resume`;
  document.title = `${resume.title} Resume — Chirag Gupta`;
  frame.title = `Preview: ${resume.title} resume`;
  if (frame.src !== pdf) {
    try {
      frame.contentWindow.location.replace(pdf);
    } catch {
      frame.src = pdf;
    }
  }
  frame.dataset.src = pdf;
  download.href = pdf;
  open.href = pdf;
  mobileOpen.href = pdf;
  mobileDownload.href = pdf;
}

function renderLocation() {
  const params = new URLSearchParams(window.location.search);
  const requestedRole = params.get("role");
  const resume = byId.get(requestedRole) || defaultResume;
  if (requestedRole && !byId.has(requestedRole)) {
    params.set("role", defaultResume.id);
    history.replaceState(null, "", `${window.location.pathname}?${params}${window.location.hash}`);
  }
  renderResume(resume);
}

roleSelect.addEventListener("change", () => {
  const resume = byId.get(roleSelect.value) || defaultResume;
  const url = new URL(window.location.href);
  url.searchParams.set("role", resume.id);
  history.pushState(null, "", url);
  renderResume(resume);
});

window.addEventListener("popstate", renderLocation);
renderLocation();
