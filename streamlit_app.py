"""Cool Within Reach on Streamlit. Run: streamlit run streamlit_app.py

The address opens the site itself, full screen. The plain Streamlit tools are at /tools.
Links can open one view in one language: ?view=fair&lang=tr
"""
import json
import re
from pathlib import Path

import streamlit as st

SITE = Path(__file__).parent / "dist" / "cool-within-reach.html"
ALLOWED = {"lang": {"en", "tr", "zh", "ar", "es"}, "view": {"day", "risk", "method", "fair", "study", "china"}, "theme": {"dark", "light"}}
FULL_SCREEN = """<style>
header[data-testid="stHeader"], [data-testid="stToolbar"], [data-testid="stDecoration"], [data-testid="stStatusWidget"], [data-testid="stSidebar"], footer {display: none !important}
html, body, .stApp {background: #0B1326 !important; overflow: hidden !important}
.stMainBlockContainer, .block-container {padding: 0 !important; margin: 0 !important; max-width: none !important}
.stApp iframe {position: fixed !important; inset: 0 !important; width: 100vw !important; height: 100vh !important; height: 100dvh !important; max-width: none !important; border: 0 !important; display: block; z-index: 1000000}
</style>"""


@st.cache_data
def site_html(changed: float) -> str:
    return SITE.read_text(encoding="utf-8")


def home() -> None:
    st.html(FULL_SCREEN)
    if not SITE.exists():
        st.error("The website file is missing. Run `python build.py` once, then reload.")
        return
    # only known values are passed on, so a link can never inject anything into the page
    start = {k: v for k, ok in ALLOWED.items() if (v := st.query_params.get(k)) in ok}
    url = re.sub(r"/~/\+/?$", "/", st.context.url or "")
    tell = f"<script>window.CWR_START={json.dumps(start)};window.CWR_URL={json.dumps(url)};</script>".replace("</", "<\\/").replace("<\\/script>", "</script>")
    st.iframe(site_html(SITE.stat().st_mtime).replace("<head>", "<head>\n" + tell, 1), height=900)


st.set_page_config(page_title="Cool Within Reach", page_icon="☀️", layout="wide", initial_sidebar_state="collapsed")
st.navigation([st.Page(home, title="Cool Within Reach", default=True), st.Page("tools_page.py", title="Tools", url_path="tools")], position="hidden").run()
