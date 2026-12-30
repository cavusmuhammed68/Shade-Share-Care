"""The same models as plain Streamlit tools. Open them at /tools."""
import numpy as np
import pandas as pd
import plotly.graph_objects as go
import pydeck as pdk
import streamlit as st

from cwr import PACE, break_even, choose, detectable, load_city, load_evidence, nearest, summarise, trial_power

SUN, NOON, ALERT, SHADE, INK, QUIET = "#FFC93C", "#E8761A", "#C8102E", "#2454C7", "#14213D", "#4A5670"
KINDS = {"Libraries and community centres": {0, 1}, "Libraries": {0}, "Places of worship": {3}, "Every mapped place": {0, 1, 2, 3}, "Chosen by FairReach": None}
AIMS = {"Reach the most people": 0.0, "Leave no ward behind": None}


@st.cache_resource
def city_data(name):
    return load_city(name)


@st.cache_data
def evidence():
    return load_evidence()


@st.cache_data
def chosen(name, count, metres, floor):
    return choose(city_data(name), count, metres, floor)


def rgb(hex_, alpha=255):
    return [int(hex_[i : i + 2], 16) for i in (1, 3, 5)] + [alpha]


def style(fig, height=360, **kw):
    fig.update_layout(height=height, margin=dict(l=10, r=10, t=30, b=10), plot_bgcolor="rgba(0,0,0,0)", paper_bgcolor="rgba(0,0,0,0)", font=dict(color=INK, size=14), legend=dict(orientation="h", y=1.12, x=0), hovermode="x unified", **kw)
    fig.update_xaxes(gridcolor="#E4E8EF", zeroline=False)
    fig.update_yaxes(gridcolor="#E4E8EF", zeroline=False)
    return fig


st.title("Cool Within Reach: tools")
st.write("The models behind the site, with tables you can download.")
reach_tab, day_tab, share_tab, trial_tab = st.tabs(["Who can get there", "A hot day", "When sharing pays", "The trial"])

with reach_tab:
    controls, view = st.columns([1, 2.4], gap="large")
    with controls:
        key = st.radio("City", ["birmingham", "newcastle"], format_func=lambda k: {"birmingham": "Birmingham", "newcastle": "Newcastle upon Tyne"}[k], horizontal=True)
        city = city_data(key)
        kind = st.selectbox("Places that are open", list(KINDS))
        minutes = st.slider("Longest walk, minutes", 5, 15, 10)
        pace = st.radio("Walking pace", list(PACE), format_func=lambda k: f"{k.capitalize()}, {PACE[k] * 0.06:.1f} km/h", horizontal=True)
        metres = PACE[pace] * minutes
        if KINDS[kind] is None:
            picks = city.raw["picks"]
            count = st.slider("How many places", 5, 200 if key == "birmingham" else 100, picks["p"])
            aim = st.radio("Aim", list(AIMS), horizontal=True)
            exact = count == picks["p"] and minutes == 10 and pace == "older person"
            floor = 0.0 if AIMS[aim] == 0.0 else picks["rho"]
            places = picks["fair" if floor else "best"] if exact else chosen(key, count, metres, floor)
            st.caption("Exact solution." if exact else "Quick search, within about two percentage points of the exact solution.")
        else:
            places = [i for i, k in enumerate(city.site_kind) if k in KINDS[kind]]
        r = summarise(city, nearest(city, places), metres)
        st.metric("People aged 65 or over within reach", f"{r['share']:.0%}")
        a, b = st.columns(2)
        a.metric("Left out of reach", f"{round((city.p65.sum() - r['people']) / 100) * 100:,}")
        b.metric("Living alone, in reach", f"{r['alone']:.0%}")
        st.write(f"**Least-served ward:** {city.wards[r['least']]}, {r['ward'][r['least']]:.0%}. **Wards below 5%:** {r['below']} of {len(city.wards)}.")
    with view:
        pts = pd.DataFrame({"lon": city.lon, "lat": city.lat, "people": city.p65.round(1), "name": np.where(r["reached"], "Within reach", "Out of reach")})
        pts = pts[pts.people > 0.3]
        ok = pts.name == "Within reach"
        opened = pd.DataFrame({"lon": city.site_lon[places], "lat": city.site_lat[places], "name": [city.site_name[i] or city.kinds[city.site_kind[i]].capitalize() for i in places]})
        dots = lambda d, colour: pdk.Layer("ScatterplotLayer", d, get_position="[lon, lat]", get_radius="18 + people * 1.5", get_fill_color=colour, radius_min_pixels=1, pickable=False)
        st.pydeck_chart(
            pdk.Deck(
                layers=[dots(pts[~ok], rgb(NOON, 150)), dots(pts[ok], rgb(SHADE, 200)), pdk.Layer("ScatterplotLayer", opened, get_position="[lon, lat]", get_radius=70, radius_min_pixels=3, radius_max_pixels=9, get_fill_color=rgb(INK), get_line_color=[255, 255, 255], line_width_min_pixels=1, stroked=True, pickable=True)],
                initial_view_state=pdk.ViewState(longitude=float(city.lon.mean()), latitude=float(city.lat.mean()), zoom=10.2 if key == "birmingham" else 10.9),
                map_style="https://tiles.openfreemap.org/styles/positron",
                tooltip={"text": "{name}"},
            ),
            height=640,
        )
        st.caption("Orange: older people out of reach. Blue: within reach. Dark: open places. Places come from OpenStreetMap and are not all cool, open or willing.")
    wards = pd.DataFrame({"Ward": city.wards, "Aged 65 or over": city.ward_total.round().astype(int), "Within reach, %": (r["ward"] * 100).round(1)}).sort_values("Within reach, %")
    with st.expander("Results by ward"):
        st.dataframe(wards, hide_index=True, width="stretch")
        st.download_button("Download as CSV", wards.to_csv(index=False).encode("utf-8-sig"), f"reach_{key}.csv", "text/csv")

with day_tab:
    f = evidence()["flat"]
    st.subheader("Homes are hottest when cool places close")
    options = {"open": "Windows open at night", "nightshut": "Windows shut at night", "shade": "Outside shade"}
    pick = st.multiselect("Flats to compare", list(options), ["open", "shade"], format_func=options.get)
    t = pd.to_datetime(f["time"])
    fig = go.Figure()
    for d in pd.unique(t.normalize()):
        if pd.Timestamp(d).dayofweek < 5:
            fig.add_vrect(x0=pd.Timestamp(d) + pd.Timedelta(hours=9), x1=pd.Timestamp(d) + pd.Timedelta(hours=17), fillcolor=SHADE, opacity=0.08, line_width=0)
    fig.add_scatter(x=t, y=f["outdoor"], name="Outdoors", line=dict(color=QUIET, width=1.5))
    for m, c in (("nightshut", ALERT), ("open", NOON), ("shade", SHADE)):
        if m in pick:
            fig.add_scatter(x=t, y=f[m]["mid"], name=options[m], line=dict(color=c, width=3))
    fig.add_hline(y=26, line_dash="dash", line_color=INK, annotation_text="26°C")
    st.plotly_chart(style(fig, 420, yaxis_title="°C, modelled"), width="stretch")
    st.caption("West-facing flat in Birmingham, 21 to 28 June 2026. Pale bands show weekday library hours. An indicative heat-balance model.")
    cols = st.columns(3)
    for c, m in zip(cols, options):
        lo, mid, hi = f["summary"][m]["hours26"]
        c.metric(options[m], f"{mid:,.0f} hours above 26°C", help=f"Summer 2026. The middle 80% of plausible flats: {lo:,.0f} to {hi:,.0f} hours.")

with share_tab:
    left, right = st.columns(2, gap="large")
    with left:
        st.subheader("Cost")
        users = st.slider("People who come regularly", 1, 40, 12)
        place = st.number_input("Cost of one shared place, £", 1_000, 200_000, 12_500, 500)
        home = st.number_input("Cost of cooling one home, £", 500, 20_000, 2_500, 100)
        prot = st.slider("Protection, compared with a cooled home, %", 10, 100, 60, 5) / 100
        need = int(np.ceil(break_even(place, home, prot) - 1e-9))
        (st.success if users >= need else st.warning)(f"A shared place pays from {need} regular users. You have {users}.")
        st.caption("£2,500 is the Climate Change Committee’s lifetime figure for one room. The place cost is our planning estimate and leaves out staff.")
    with right:
        st.subheader("Electricity for each person")
        s, fig = evidence()["sharing"], go.Figure()
        for m, c, n in (("open", NOON, "no shade"), ("shade", SHADE, "outside shade")):
            q = s[m]
            fig.add_scatter(x=q["n"][1:], y=q["lounge"]["mid"][1:], name=f"Shared, {n}", line=dict(color=c, width=3))
            fig.add_hline(y=q["flat"][1], line_dash="dash", line_color=c, annotation_text=f"own room, {n}")
        fig.add_vline(x=min(users, 30), line_color=INK, line_width=1)
        st.plotly_chart(style(fig, 380, xaxis_title="people sharing the room", yaxis_title="kWh, summer like 2026"), width="stretch")

with trial_tab:
    left, right = st.columns([1, 1.5], gap="large")
    with left:
        st.subheader("What could it detect?")
        k = st.slider("Areas in each group", 4, 20, 8)
        m = st.slider("People finishing in each area", 5, 30, 16)
        icc = st.slider("How alike neighbours are", 0.01, 0.20, 0.05, 0.01)
        d = detectable(k, m, icc)
        st.metric("Smallest difference with an 80% chance of being found", f"{d:.2f} standard deviations")
        st.write(f"{3 * k} areas, {3 * k * m} people finishing. Any shared cool place against usual support, one baseline summer and two trial summers.")
    with right:
        x = np.linspace(0, 1.2, 61)
        fig = go.Figure(go.Scatter(x=x, y=[max(0.025, trial_power(v, k, m, icc)) for v in x], line=dict(color=SHADE, width=3), name="Chance of detection"))
        fig.add_hline(y=0.8, line_dash="dash", line_color=INK, annotation_text="80%")
        fig.add_vline(x=min(d, 1.2), line_dash="dot", line_color=SHADE)
        st.plotly_chart(style(fig, 400, xaxis_title="difference, standard deviations", yaxis_tickformat=".0%"), width="stretch")
