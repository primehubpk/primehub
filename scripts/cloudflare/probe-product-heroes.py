from playwright.sync_api import sync_playwright
import json, os

base = "http://127.0.0.1:3011"
products = [
    ("glass", "tw8LqxHkrqxfZUldHHtQ"),
    ("kids-metal", "avxPhvhmgJ9BxOXQsYwF"),
    ("metal", "glXie0rmjiLZOxYWEuTF"),
    ("kids-shoes", "P3xKMYJ8IXLycKqhp0yu"),
    ("watches", "zqxat91rozqV0bq1PG88"),
]
out = os.path.join(os.getcwd(), ".next", "category-image-audit")
os.makedirs(out, exist_ok=True)

with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome", headless=True, args=["--disable-extensions"])
    page = browser.new_page(viewport={"width": 393, "height": 852}, is_mobile=True, has_touch=True)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)[:500]))
    for label, product_id in products:
        response = page.goto(f"{base}/product/{product_id}", wait_until="domcontentloaded", timeout=60000)
        page.wait_for_timeout(3000)
        summary = page.evaluate("""() => ({
          title: document.title,
          heading: document.querySelector('h1')?.textContent?.trim() || '',
          text: document.body.innerText.slice(0, 300),
          images: [...document.images].map(i => ({alt:i.alt, loaded:i.complete && i.naturalWidth>0, width:i.naturalWidth, fit:getComputedStyle(i).objectFit})).slice(0,12),
          allImages: document.images.length,
          enlargeButtons: document.querySelectorAll('button[aria-label*="Enlarge"]').length,
          heroImages: document.querySelectorAll('button[aria-label^="Enlarge "] :is(img:not([data-source-probe]),svg[data-photo-source])').length
        })""")
        summary.update({"label": label, "id": product_id, "status": response.status if response else None, "url": page.url})
        print("PRODUCT_PROBE " + json.dumps(summary, ensure_ascii=True), flush=True)
        page.screenshot(path=os.path.join(out, "probe-" + label + ".png"))
    print("PAGE_ERRORS " + json.dumps(errors), flush=True)
    browser.close()
