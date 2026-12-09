from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


server = ThreadingHTTPServer(("127.0.0.1", 0), QuietHandler)
Thread(target=server.serve_forever, daemon=True).start()
errors = []
base = f"http://127.0.0.1:{server.server_port}"
roles = [
    ("backend", "Chirag_Gupta_Backend_Engineer_Resume.pdf", "Backend Engineer"),
    ("python-automation", "Chirag_Gupta_Python_Automation_Engineer_Resume.pdf", "Python & Automation Engineer"),
    ("nodejs-fullstack", "Chirag_Gupta_NodeJS_FullStack_Engineer_Resume.pdf", "Node.js & Full-Stack Engineer"),
    ("platform-cloud-go", "Chirag_Gupta_Platform_Cloud_Go_Engineer_Resume.pdf", "Platform, Cloud & Go Engineer"),
    ("ai-data", "Chirag_Gupta_AI_Data_Integration_Engineer_Resume.pdf", "AI & Data Integration Engineer"),
    ("software-security", "Chirag_Gupta_Software_Security_Engineer_Resume.pdf", "Software & Security Engineer"),
]
widths = [320, 360, 375, 430, 640, 768, 810, 1024, 1440, 1920]
output = Path(r"C:\Users\Dell\AppData\Local\Temp\opencode")
axe_script = Path(r"C:\Users\Dell\AppData\Local\Temp\opencode\axe.min.js")

with sync_playwright() as playwright:
    for name in ["chromium", "firefox", "webkit"]:
        browser_type = getattr(playwright, name)
        try:
            browser = browser_type.launch(
                headless=True,
                **({"executable_path": r"C:\Program Files\Google\Chrome\Application\chrome.exe"} if name == "chromium" else {}),
            )
        except Exception as error:
            print(f"UNAVAILABLE {name}: {error}")
            continue

        page_errors = []
        context = browser.new_context(viewport={"width": 1440, "height": 900})
        page = context.new_page()
        page.on("pageerror", lambda error: page_errors.append(str(error)))
        page.on("console", lambda message: page_errors.append(message.text) if message.type == "error" else None)
        page.on("response", lambda response: page_errors.append(f"{response.status} {response.url}") if response.status >= 400 else None)
        response = page.goto(f"{base}/resume/", wait_until="networkidle")
        assert response.status == 200
        assert page.title() == "Backend Engineer Resume — Chirag Gupta"
        assert page.locator("#resumeRole").input_value() == "backend"
        assert page.locator("#resumeFrame").get_attribute("src").endswith(roles[0][1])
        for role, filename, title in roles[1:]:
            page.locator("#resumeRole").select_option(role)
            assert page.url.endswith(f"?role={role}")
            assert page.locator("#resumeRole").input_value() == role
            assert filename in page.locator("#resumeFrame").get_attribute("data-src")
            assert filename in page.locator("#resumeDownload").get_attribute("href")
            assert filename in page.locator("#resumeOpen").get_attribute("href")
            assert page.title() == f"{title} Resume — Chirag Gupta"
        page.evaluate("history.back()")
        page.wait_for_function("location.search === '?role=ai-data'")
        assert page.locator("#resumeRole").input_value() == "ai-data"
        page.evaluate("history.back()")
        page.wait_for_function("location.search === '?role=platform-cloud-go'")
        assert page.locator("#resumeRole").input_value() == "platform-cloud-go"
        page.evaluate("history.forward()")
        page.wait_for_function("location.search === '?role=ai-data'")
        assert page.locator("#resumeRole").input_value() == "ai-data"

        page.goto(f"{base}/resume/?role=software-security", wait_until="networkidle")
        assert page.locator("#resumeRole").input_value() == "software-security"
        page.goto(f"{base}/resume/?role=not-a-role", wait_until="networkidle")
        assert page.locator("#resumeRole").input_value() == "backend"
        assert page.url.endswith("?role=backend")
        page.goto(f"{base}/resume/", wait_until="networkidle")
        assert page.locator("#resumeRole").input_value() == "backend"
        page.locator("#resumeRole").focus()
        page.locator("#resumeRole").press("End")
        page.locator("#resumeRole").press("Enter")
        assert page.locator("#resumeRole").input_value() == "software-security"
        page.locator("#resumeRole").focus()
        page.locator("#resumeRole").press("Home")
        page.locator("#resumeRole").press("Enter")
        assert page.locator("#resumeRole").input_value() == "backend"

        for width in widths:
            page.set_viewport_size({"width": width, "height": 900})
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), f"{name} resume overflow at {width}px"
            page.locator("#resumeRole").select_option("python-automation")
            assert page.locator("#resumeRole").input_value() == "python-automation"
            if width <= 700:
                assert not page.locator("#resumeFrame").is_visible()
                assert page.locator("#resumeMobilePreview").is_visible()
                assert roles[1][1] in page.locator("#resumeMobileOpen").get_attribute("href")
            else:
                assert page.locator("#resumeFrame").is_visible()

        page.goto(f"{base}/resume/", wait_until="networkidle")
        if name == "chromium":
            page.screenshot(path=str(output / "resume-viewer-desktop.png"), full_page=True)
            page.set_viewport_size({"width": 375, "height": 812})
            page.screenshot(path=str(output / "resume-viewer-mobile.png"), full_page=True)

        page.goto(base, wait_until="networkidle")
        assert page.locator('a[href="resume/"]').count() == 3
        assert page.locator(".card[data-id]").count() == 13
        assert page.locator("#chips [data-f='all']").inner_text() == "ALL · 12 PROJECTS"
        assert page.locator("#ossList .oss-row").count() == 17
        assert page.locator("#ossList .oss-row:visible").count() == 6
        page.locator('[data-oss-page="next"]').click()
        assert page.locator("#ossList .oss-row:visible").count() == 6
        page.locator("#ossSearch").fill("#289")
        assert page.locator("#ossList .oss-row:visible").count() == 1
        assert page.locator("#ossResults").inner_text() == "Showing 1–1 of 1 merged contributions"
        page.locator("#ossSearch").fill("no matching contribution")
        assert page.locator("#ossEmpty").is_visible()
        page.locator("#ossSearch").fill("")
        page.locator("#ossSort").select_option("repository")
        assert page.locator("#ossList .oss-row:visible").count() == 6
        assert page.locator("#ossList .oss-row:visible h3").first.inner_text().startswith("ANCORATE/")
        page.locator("#ossReset").click()
        assert page.locator("#ossSort").input_value() == "newest"
        assert page.locator("#ossResults").inner_text() == "Showing 1–6 of 17 merged contributions"
        assert page.locator("#ossList .oss-row:visible .oss-row-date").first.inner_text() == "2026-11-24"
        page.locator('#ossFilters [data-oss-type="testing"]').click()
        assert page.locator("#ossList .oss-row:visible").count() > 0
        page.locator('#ossFilters [data-oss-type="all"]').click()
        page.locator("#chips [data-f='backend']").click()
        assert page.locator(".card[data-cat]:not(.hidden)").count() > 0
        page.locator("#chips [data-f='all']").click()

        page.set_viewport_size({"width": 375, "height": 812})
        page.locator(".nav-toggle").click()
        assert page.locator("nav").get_attribute("aria-expanded") is None
        assert page.locator("nav").evaluate("el => el.classList.contains('menu-open')")
        page.locator(".nav-more summary").click()
        assert page.locator('nav a.l[href="#contact"]').is_visible()
        assert page.locator("nav a.l").evaluate_all("els => els.map(el => el.hash)") == [
            "#top", "#work", "#about", "#exp", "#opensource", "#research", "#skills", "#certs", "#education", "#contact"
        ]
        page.locator('nav a.l[href="#work"]').click()
        assert page.locator("nav").evaluate("el => !el.classList.contains('menu-open')")
        assert page.locator(".nav-toggle").get_attribute("aria-expanded") == "false"
        page.wait_for_function("Math.abs(document.querySelector('#work').getBoundingClientRect().top - 84) < 20", timeout=3000)

        page.set_viewport_size({"width": 1440, "height": 900})
        page.locator(".nav-more summary").click()
        assert page.locator('#moreLinks a[href="#contact"]').is_visible()
        page.keyboard.press("Escape")
        assert not page.locator(".nav-more").evaluate("el => el.open")
        page.locator("#opensource").scroll_into_view_if_needed()
        nav_heights = page.evaluate("""() => [
          document.querySelector('nav a[href="#top"]').getBoundingClientRect().height,
          document.querySelector('nav a[href="#opensource"]').getBoundingClientRect().height
        ]""")
        assert nav_heights[1] <= nav_heights[0] + 1, f"active Open Source nav wrapped: {nav_heights}"
        project_trigger = page.locator(".card[data-id] .project-detail").first
        project_trigger.click()
        assert page.locator("#projDialog").evaluate("el => el.open")
        page.keyboard.press("Escape")
        assert not page.locator("#projDialog").evaluate("el => el.open")
        assert project_trigger.evaluate("(el) => el === document.activeElement")

        credential_trigger = page.locator("#credentialGrid .credential").first
        credential_trigger.click()
        assert page.locator("#credentialDialog").evaluate("el => el.open")
        page.keyboard.press("Escape")
        assert not page.locator("#credentialDialog").evaluate("el => el.open")
        assert credential_trigger.evaluate("(el) => el === document.activeElement")
        page.locator("#credentialSearch").fill("Google")
        assert page.locator("#credentialCount").inner_text().startswith("Showing")
        page.locator("#credentialSearch").fill("")
        page.locator("#credentialGrid").hover()
        scroll_before = page.evaluate("scrollY")
        page.mouse.wheel(0, 220)
        page.wait_for_timeout(100)
        assert page.evaluate("scrollY") > scroll_before

        page.locator(".term summary").click()
        terminal = page.locator("#termbody input")
        terminal.fill("experience")
        terminal.press("Enter")
        assert "5 internship relationships" in page.locator("#termbody").inner_text()
        terminal = page.locator("#termbody input")
        terminal.fill("opensource")
        terminal.press("Enter")
        assert "17 merged upstream pull requests across 15 repositories" in page.locator("#termbody").inner_text()
        terminal = page.locator("#termbody input")
        terminal.fill("<img src=x onerror=alert(1)>")
        terminal.press("Enter")
        assert page.locator("#termbody img").count() == 0
        terminal = page.locator("#termbody input")
        terminal.fill("clear")
        terminal.press("Enter")
        page.emulate_media(reduced_motion="reduce")
        assert page.locator(".orb").first.evaluate("el => parseFloat(getComputedStyle(el).animationDuration) <= 0.001")

        for width in widths:
            page.set_viewport_size({"width": width, "height": 900})
            page.goto(base, wait_until="networkidle")
            page.wait_for_timeout(250)
            overflow = page.evaluate("""() => {
              const rules = [...document.styleSheets].find(s => s.href?.includes('portfolio.css')).cssRules;
              const h1 = document.querySelector('h1');
              return {url: location.href, inner: innerWidth, media: matchMedia('(max-width: 380px)').matches, mediaRules: [...rules].filter(r => r.cssText.includes('380px')).map(r => ({text:r.cssText, matches:r.media?.matches, type:r.constructor.name})), h1Rules: [...rules].map(r => r.cssText).filter(t => t.includes('h1')), parent: h1.parentElement.className, scroll: document.documentElement.scrollWidth, h1: getComputedStyle(h1).fontSize, h1Text: h1.textContent, h1Style: h1.getAttribute('style'),
              offenders: [...document.querySelectorAll('body *')].filter(el => {
                const rect = el.getBoundingClientRect();
                return rect.right > innerWidth + 1 || rect.left < -1;
              }).slice(0, 8).map(el => ({tag: el.tagName, cls: el.className?.toString(), left: el.getBoundingClientRect().left, right: el.getBoundingClientRect().right}))};
            }""")
            assert overflow["scroll"] <= width, f"{name} portfolio overflow at {width}px: {overflow}"

        for zoom, width in [(200, 640), (400, 320)]:
            page.set_viewport_size({"width": width, "height": 900})
            page.goto(base, wait_until="networkidle")
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), f"{name} {zoom}% zoom-equivalent overflow"
            page.locator(".nav-toggle").click()
            page.locator(".nav-more summary").click()
            assert page.locator('nav a.l[href="#contact"]').is_visible(), f"{name} Contact unavailable at {zoom}% zoom-equivalent"

        if name == "chromium":
            page.set_viewport_size({"width": 1440, "height": 900})
            page.goto(base, wait_until="networkidle")
            page.screenshot(path=str(output / "portfolio-desktop.png"), full_page=True)
            page.set_viewport_size({"width": 375, "height": 812})
            page.screenshot(path=str(output / "portfolio-mobile.png"), full_page=True)

            for url in [base, f"{base}/resume/"]:
                page.goto(url, wait_until="networkidle")
                page.add_script_tag(path=str(axe_script))
                violations = page.evaluate("""async () => {
                  const result = await axe.run(document, {runOnly: {type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']}});
                  return result.violations.map(({id, impact, description, nodes}) => ({id, impact, description, count: nodes.length, examples: nodes.slice(0, 9).map(node => ({target: node.target, summary: node.failureSummary, contrast: node.any?.map(check => check.data)}))}));
                }""")
                assert not violations, f"AXE {url}: {violations}"

        no_js = browser.new_context(java_script_enabled=False, viewport={"width": 375, "height": 812})
        static_page = no_js.new_page()
        static_page.goto(f"{base}/resume/?role=ai-data", wait_until="networkidle")
        assert static_page.locator("#resumeFrame").get_attribute("src").endswith(roles[0][1])
        assert static_page.locator("#resumeDownload").get_attribute("href").endswith(roles[0][1])
        assert static_page.locator(".resume-noscript").is_visible()
        static_page.goto(base, wait_until="networkidle")
        assert static_page.get_by_role("heading", name="SHIPPED, NOT TUTORIALS.").is_visible()
        assert static_page.locator("#timeline .tl-item").count() == 5
        assert static_page.locator("#ossList .oss-row:visible").count() == 17
        assert static_page.locator('a[href="resume/"]').count() == 3
        no_js.close()
        assert not page_errors, f"{name} browser errors: {page_errors}"
        print(f"PASS {name}: viewer, history, all roles, project filters/dialog, credential dialog, mobile nav, terminal safety, reduced motion and {len(widths)} widths.")
        browser.close()

    print("Screenshots saved to C:\\Users\\Dell\\AppData\\Local\\Temp\\opencode.")

server.shutdown()
