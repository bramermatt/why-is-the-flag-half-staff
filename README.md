# Why Is The Flag Half-Staff

A static HTML web app that answers "why is my flag half-staff today?" with:

- a location-aware live status box
- an All USA view
- a yearly half-staff calendar
- Google/Apple/Outlook calendar export links
- an explainer section on what half-staff means

## Run it

Because the app calls public APIs from the browser, serve it over HTTP instead of opening the file directly.

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

## APIs used

- `navigator.geolocation` for browser location, when allowed
- `https://api.bigdatacloud.net/data/reverse-geocode-client` to map coordinates to a U.S. state
- `https://ipapi.co/json/` as a fallback location lookup
- `https://halfstaff.org/wp-json/halfstaff/v1/widget` for active half-staff notices

## Notes

- The calendar currently includes the recurring federal half-staff observances that can be predicted ahead of time.
- Temporary federal or gubernatorial orders are checked live through the notice API and may happen with little notice.
- Google Calendar support is provided through per-event add links plus an ICS export file that can be imported.
