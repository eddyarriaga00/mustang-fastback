# Fastback File

A private owner's dashboard for a white 2024 Ford Mustang EcoBoost fastback (S650): fuel economy, service schedule, mods and running costs. It's a static site with no build step and no server. Everything is stored in your browser.

## What it does
- **Cockpit dashboard:** an original side-profile drawing in your paint colour, with a live odometer and an oil-life ring.
- **Key numbers:** average MPG (full-tank method), running cost per mile, miles per month, and total spent.
- **Service schedule:** each item has a mileage and/or month interval (editable) with OK / Soon / Due status. Custom reminders can be set by date or mileage.
- **Trends:** an MPG-per-tank line chart and a monthly spend chart (fuel / service / mods), both with hover tooltips and a table view.
- **Logbook:** fill-ups, services, mods, odometer readings and reminders, grouped by month, with filters and search.
- **Vehicle file:** nickname, paint, plate, VIN (stays on the device), purchase date and mileage, factory spec, and a build sheet.
- **Your data:** JSON backup and restore, CSV export, and sample data to explore with. Older v1 logbooks upgrade automatically.
- **Installable and offline:** a web app manifest and service worker, with "Log fill-up" and "Log service" home-screen shortcuts.

## Run it
Open `index.html`, or serve the folder (`python3 -m http.server`) so the offline service worker can register.

## Credits
The model reference photo is by Ethan Llamas, used under CC BY-SA 4.0 (see the credits section on the page). The car drawing is an original illustration.
