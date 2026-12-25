# CashFlow ATM Monitor

Flask app that tracks ATM cash levels, predicts demand with a bundled model, and surfaces dashboards for users and admins. Includes geolocation-aware lists, Leaflet maps, and a blue-themed login/sign-up experience.

## Overview
- Role-aware auth: users and admins have separate flows.
- ATM list with cash sufficiency badges, nearest ATM highlight, and demand predictions.
- Leaflet map with low-cash emphasis and proximity markers.
- Admin dashboard KPIs, charts, and model-backed demand signals.

## Tech Stack
- Python / Flask
- SQLite (users, admin, atm_data)
- HTML + Jinja2 templates, Vanilla JS, CSS
- Leaflet (maps) and Chart.js (charts)

## Project Structure
- app/ — Flask app, routes, DB helpers.
- templates/ — Jinja2 pages (login, register, dashboards).
- static/ — CSS/JS/assets for UI and maps.
- dataset/ — CSV data used for predictions/locations.
- model/ — Training, prediction, and analysis scripts.
- tools/ — Utility scripts for DB/data maintenance.

## Prerequisites
- Python 3.10+
- Python with SQLite support (included with standard Python installations).

## Quickstart
1) (Optional) Create and activate a virtualenv.
2) Install dependencies:
```bash
pip install -r requirements.txt
```
3) The local SQLite database is created automatically at `database/atm.db`.
4) Run the app:
```bash
python app/app.py
```
5) Open http://127.0.0.1:5000 in your browser.

## Accounts
- Admin: records live in the `admin` table (email/password stored as provided). Add an entry manually if none exists.
- Users: self-register via the sign-up page; passwords are hashed.

## Data and Models
- ATM/location CSVs live in dataset/ (e.g., final_atm_location_model_ready.csv). The app can operate with DB data alone, but coordinates/predictions are enriched from these files when present.
- Train or retrain the model:
```bash
python -m model.train_model
```
- Model analysis helpers: model/model_analysis.py

## Utilities
- See tools/ for scripts like populate_atm_data.py or alter_table.py. Run with the venv Python, for example:
```bash
python tools/populate_atm_data.py
```

## Troubleshooting
- Database errors: verify that the application can write to the project `database/` folder.
- Missing tables: ensure `users`, `admin`, and `atm_data` exist; use tools/ scripts to adjust schema if needed.
- Maps/tiles not loading: ensure internet access to OpenStreetMap tile servers.
