#!/usr/bin/env bash
# Rebuild every number, figure and website data file from open sources.
set -euo pipefail
A="$(cd "$(dirname "$0")" && pwd)"; mkdir -p "$A/work"; cd "$A/work"
python "$A/00_download.py"
python "$A/01_extract_osm.py" wm.osm.pbf oa_bham.gpkg bham
python "$A/01_extract_osm.py" tw.osm.pbf oa_ncl.gpkg ncl
python "$A/02_reach.py" bham ncl
python "$A/03_optimise.py"
python "$A/04_climate.py"
python "$A/05_thermal.py"
python "$A/05b_sharing.py"
python "$A/06_trial_power.py"
python "$A/07_context.py" wm.osm.pbf bham tw.osm.pbf ncl
python "$A/09_review_checks.py"
for f in evidence siting preliminary gantt; do python "$A/fig_$f.py"; done
python "$A/figures_html/render.py" fig_method fig1_steps fig3 fig3_method fig7 fig7_codelivery
python "$A/08_export_web.py"
python "$A/08b_routes.py"
python "$A/../build.py"
