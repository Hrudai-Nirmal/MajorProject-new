"""Exercise the research workflow against a running Next server in headless Chrome.

Usage: uv run --with playwright python frontend/tests/research-browser.py http://localhost:3000
"""
import json
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

base = sys.argv[1].rstrip("/")
metrics_path = Path(__file__).resolve().parents[1] / "research-data" / "metrics.json"
benchmark_metrics = json.loads(metrics_path.read_text(encoding="utf-8"))
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(channel="chrome")
    page = browser.new_page(viewport={"width": 1280, "height": 860})
    page.goto(base)
    page.get_by_label("Research question").fill("margin pressure")
    page.get_by_label("Company", exact=True).select_option("INFY")
    page.get_by_role("button", name="Search", exact=True).click()
    page.get_by_text("Matching passages", exact=True).wait_for()
    assert all("INFY" in label for label in page.locator(".meta").all_text_contents())
    page.get_by_role("button", name="+ Save passage").first.click()
    page.get_by_role("link", name="Open passage ↗").first.click()
    page.locator(":target").wait_for()
    page.goto(base + "/brief")
    page.get_by_label("Your note").fill("Check the source.")
    page.reload()
    assert page.get_by_label("Your note").input_value() == "Check the source."
    page.emulate_media(media="print")
    assert page.locator(".brief-sheet").is_visible()
    page.emulate_media(media="screen")
    for route in ["pair", "history"]:
        page.goto(base + "/research/" + route)
        page.get_by_role("button", name="Compare").click()
        page.locator(".pair").wait_for()
        assert page.locator(".pair .answer").count() == 2
    page.goto(base + "/benchmark")
    sentiment_chart = page.get_by_role("figure", name="Sentiment F1 by market")
    assert sentiment_chart.get_by_role("listitem").count() == 4
    macro_f1_plot = sentiment_chart.get_by_role("listitem").first.locator("div[aria-hidden='true']")
    relative_width = macro_f1_plot.locator(":scope > div").first.evaluate(
        "bar => bar.getBoundingClientRect().width / bar.parentElement.getBoundingClientRect().width"
    )
    assert abs(relative_width - benchmark_metrics["US"]["macro_f1"]) < 0.001
    gap_chart = page.get_by_role("figure", name="Uncertainty in the market gap")
    assert gap_chart.get_by_role("listitem").count() == 2
    assert gap_chart.get_by_text("Both ranges cross zero.", exact=False).is_visible()
    page.get_by_role("link", name="Inspect disagreements").first.click()
    page.locator(".verdict").first.wait_for()
    page.goto(base + "/research/coverage")
    assert page.locator("tbody tr").count() > 0
    page.set_viewport_size({"width": 390, "height": 844})
    page.goto(base)
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.goto(base + "/benchmark")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert gap_chart.bounding_box()["y"] > sentiment_chart.bounding_box()["y"]
    page.goto(base + "/chat")
    page.route("**/api/chat/", lambda route: route.abort())
    page.get_by_placeholder("e.g. What risks did Apple management mention?").fill("Margin pressure")
    page.get_by_role("button", name="Ask", exact=True).click()
    page.get_by_text("Live generation is unavailable", exact=False).wait_for()
    page.get_by_role("button", name="+ Save passage").first.wait_for()
    browser.close()
    print("Passed research browser journeys")
