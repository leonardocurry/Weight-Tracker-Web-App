# Weight-Tracker-Web-App
A minimal, responsive black-and-white landing page for My Weight Loss Journey.

Starts with a current weight of **175 lbs** and a goal weight of **155 lbs**. Saving daily weights updates the current weight, distance to goal, and progress chart.

## Preview

Open `index.html` in a browser, or serve this directory:

```sh
python3 -m http.server 5173
```

Then visit http://localhost:5173. No build or dependencies required. Google Fonts are used when available, with system sans-serif fallbacks. Use the same browser and address (including port) each time to access your saved entries reliably.

## Daily tracking

Choose an **Entry date**, enter your weight in pounds, and press **Save weight** or Enter. The date defaults to your device's local today; choose an earlier date to add a missed entry. Future dates are not allowed. Saving again for an existing date replaces that date's weight. Entries are plotted in date order, and current weight always reflects the latest dated entry. Missed days are not assigned weights: the chart spaces entries by elapsed calendar days and connects only recorded points. A single entry displays a dot. Expand **View recorded weights** for exact dates and values.

Entries persist in `localStorage` under `my-weight-loss-journey.entries.v1`. They remain after refresh or reopening in the same browser, but do not sync between devices. Clearing site data removes them; private browsing may discard them. Storage errors are shown without reporting a successful save or overwriting unreadable data. The initial 175 lbs is not inserted as a history entry.

Run the data, chart calculation, and UI integration checks with `node --test weight-data.test.js app.test.js`.

## Background image

The background is ready for a future photo and currently uses the plain page color. Add your new image to `photos/`, then change `--page-background-image` in `styles.css` from `none` to `url('photos/background.jpg')`, using your image's filename.

The image fits fully inside the viewport without cropping or repeating, positioned slightly right of center (`60% center`). The plain page color fills any remaining space. A light overlay covers the full viewport to keep the content readable. Adjust `--page-background-position` to change the alignment or the alpha in `--page-background-overlay` to change the overlay strength.
