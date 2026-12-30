# Cool Within Reach

In a heatwave, who can reach a cool place?

This repository holds a website, a Streamlit app and the analysis behind both. It explains a research proposal, in preparation and not yet funded, to protect older people in heatwaves by sharing cool places fairly in UK and Chinese cities. The method is called Shade, Share, Care. Its siting model is called FairReach.

![The live atlas: older residents of Birmingham walking to libraries on a hot day](docs/preview.png)

## The atlas

One screen, six views. Each has a map or a scene, a panel with the numbers, and a timeline that plays or can be dragged.

| View | Address | What it shows |
|---|---|---|
| Live day | `#day` | One hot day in Birmingham, with real walking routes |
| The problem | `#risk` | Heat deaths by neighbourhood, and every summer since 1991 |
| The method | `#method` | Shade, share, care on one block |
| Where to open | `#fair` | FairReach opens places one by one. Select a place to open or close it |
| The study | `#study` | 24 neighbourhoods, 480 people, 36 months |
| UK and China | `#china` | What crosses between the countries and what stays |

Below the atlas is the proposal in full. Add `?theme=light` for the light theme.

## What is here

| Path | What it does |
|---|---|
| `index.html` | The website, in English, Turkish, Chinese, Arabic and Spanish |
| `assets/i18n/` | All the text, one file for each language |
| `assets/js/`, `assets/css/` | The code and the styles you edit |
| `assets/site.js`, `assets/web/` | Built by `build.py` from the files above. Do not edit these |
| `assets/basic.js`, `assets/basic/` | The simple version for very old browsers |
| `streamlit_app.py` | The Streamlit app. Its address opens the site itself, full screen |
| `tools_page.py`, `cwr/` | The same models as plain Streamlit tools, at `/tools`, and the Python code behind them |
| `dist/cool-within-reach.html` | The whole website in one file. The Streamlit app embeds it |
| `analysis/` | Scripts that rebuild every number, map and route from open data |
| `tests/` | Checks that the code still gives the numbers we quote |

## Run it on your computer

The website: double-click `index.html`. It needs nothing else.

The Streamlit app:

```bash
pip install -r requirements.txt
streamlit run streamlit_app.py
```

The checks:

```bash
pip install pytest
python -m pytest
```

## After you change something

```bash
python build.py
```

It refreshes the website and the single-file version that Streamlit shows. The built files are part of the repository, so GitHub Pages needs no extra step.

## Put it online

**GitHub Pages.** Push the repository, then open Settings, Pages. Choose "Deploy from a branch", branch `main`, folder `/ (root)`. GitHub Pages works on private repositories only with a paid plan.

It gives the most direct link: no app to wake up and nothing around the page.

**Streamlit Community Cloud.** Create a new app, pick the repository and set the main file to `streamlit_app.py`. The address opens the site full screen. The plain tools are at `/tools`. An app that nobody visits for a while goes to sleep, and the next visitor has to wake it.

**Links to one view.** On Streamlit, add `?view=fair&lang=tr` to the address. On GitHub Pages, add `?lang=tr#fair`. The Share button makes the right one for you.

## Browsers

| Browser | What it shows |
|---|---|
| Chrome, Edge, Opera, Firefox, Safari | Everything. Versions from 2023 or later are safest |
| Any of these without graphics acceleration | Everything, with plain OpenStreetMap images as the street map |
| Internet Explorer and other very old browsers | A simple version with the full text in five languages, pictures, and advice to open a current browser |
| JavaScript switched off | The full text in English |

Internet Explorer cannot run live maps or the animations. Microsoft retired it in 2022. Add `?basic=1` to the address to see the simple version in any browser.

The text and our own map appear first. The live street map takes over when it is ready, so no outside server can hold up the page. Fonts come from this repository, not from Google, because Google is blocked in China.

## Languages

The page opens in the visitor's own language when it is one of the five, and in English otherwise. Add `?lang=tr`, `zh`, `ar`, `es` or `en` to the address to link to one language.

To change any text, edit the same key in all five files in `assets/i18n/`. Keep words in curly brackets, such as `{share}`, as they are: the page fills them in. The translations need a read by a native speaker before you publish.

## What is live

- The street map comes from [OpenFreeMap](https://openfreemap.org/). Browsers without graphics acceleration get images from [OpenStreetMap](https://www.openstreetmap.org/) instead, but only when the page is on a web server. If neither loads, the page keeps its own map.
- Current temperatures come from [Open-Meteo](https://open-meteo.com/), which is free for non-commercial use. If it cannot load, those values stay hidden.

None of these needs a key.

## Change the look

Colours and type are in the first two blocks of `assets/css/style.css`, for the dark and light themes.

## Rebuild the analysis

```bash
pip install -r analysis/requirements.txt
playwright install chromium
bash analysis/run_all.sh
```

It downloads about 150 MB into `analysis/work/`, which git ignores.

## What the numbers can and cannot say

- Places come from OpenStreetMap. Some are missing, and those on the map are not all cool, open or willing.
- Reach uses street distances at 3.28 km/h (older person) and 4.8 km/h (planner), and leaves out hills, crossings and heat.
- The opening map assumes that every library and centre is open from 9:00 to 17:00. Many open for less.
- The website picks places one at a time. The proposal uses an exact solver. They differ by up to two percentage points.
- The flat and the shared room are indicative models of plausible buildings, not measurements.
- The cost of a shared place is a planning estimate and leaves out staff.
- The live day shows who could be inside a library or community centre, not a count of visitors.
- The method and study views are illustrations. The study view shows how the study would run, not results.
- The world view draws land only. It shows no borders.

Data sources and their terms are in [DATA_LICENCES.md](DATA_LICENCES.md). No licence has been chosen for the code yet; add one before you invite others to reuse it.
