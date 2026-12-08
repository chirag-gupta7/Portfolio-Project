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

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(
        headless=True,
        executable_path=r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    )
    context = browser.new_context(viewport={"width": 1440, "height": 900})
    page = context.new_page()
    page.on("pageerror", lambda error: errors.append(str(error)))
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

    for width in [320, 375, 768, 1440, 1920]:
        page.set_viewport_size({"width": width, "height": 900})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), f"resume overflow at {width}px"
        page.locator("#resumeRole").select_option("python-automation")
        assert page.locator("#resumeRole").input_value() == "python-automation"
        if width <= 700:
            assert not page.locator("#resumeFrame").is_visible()
            assert page.locator("#resumeMobilePreview").is_visible()
            assert "Chirag_Gupta_Python_Automation_Engineer_Resume.pdf" in page.locator("#resumeMobileOpen").get_attribute("href")
        else:
            assert page.locator("#resumeFrame").is_visible()

    page.set_viewport_size({"width": 1440, "height": 900})
    page.goto(f"{base}/resume/", wait_until="networkidle")
    output = Path(r"C:\Users\Dell\AppData\Local\Temp\opencode")
    page.screenshot(path=str(output / "resume-viewer-desktop.png"), full_page=True)
    page.set_viewport_size({"width": 375, "height": 812})
    page.screenshot(path=str(output / "resume-viewer-mobile.png"), full_page=True)

    page.goto(base, wait_until="networkidle")
    assert page.locator('a[href="resume/"]').count() == 3
    page.locator("#termbody input").fill("resume")
    page.locator("#termbody input").press("Enter")
    assert page.locator('#termbody a[href="resume/"]').is_visible()
    for width in [320, 375, 768, 1440, 1920]:
        page.set_viewport_size({"width": width, "height": 900})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), f"portfolio overflow at {width}px"
    assert not errors, errors
    print("PASS: six role selections, query updates, back/forward, invalid/default routes, keyboard/mobile controls, direct links and no browser errors.")
    print("PASS: no horizontal overflow at 320, 375, 768, 1440 and 1920px on both pages.")
    print("Screenshots saved to C:\\Users\\Dell\\AppData\\Local\\Temp\\opencode.")

    no_js = browser.new_context(java_script_enabled=False, viewport={"width": 375, "height": 812})
    static_page = no_js.new_page()
    static_page.goto(f"{base}/resume/?role=ai-data", wait_until="networkidle")
    assert static_page.locator("#resumeFrame").get_attribute("src").endswith(roles[0][1])
    assert static_page.locator("#resumeDownload").get_attribute("href").endswith(roles[0][1])
    assert static_page.locator(".resume-noscript").is_visible()
    no_js.close()
    browser.close()

server.shutdown()
