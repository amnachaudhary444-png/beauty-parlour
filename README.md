# Luxe Salon Website

`index.html` ek single-page website hai: services, online booking (Google Calendar), timings aur contact.
Koi API key ya backend nahi chahiye.

## Google Calendar booking kaise lagayein

1. [calendar.google.com](https://calendar.google.com) kholein aur parlour wale Gmail se login karein.
2. **+ Create → Appointment schedule** par jayein.
3. Title, duration, din/timings aur booking form ke fields (naam, phone, service) set karein, phir **Save** karein.
4. **Share** dabayein, phir **Website embed** mein jo `<iframe src="...">` milta hai us ka `src` wala link copy karein.
5. `index.html` ke bilkul neeche `SETTINGS` mein paste karein:

```js
const SETTINGS = {
  BOOKING_URL: "https://calendar.google.com/calendar/appointments/schedules/....?gv=true",
  PHONE: "+92 300 1234567",
  WHATSAPP: "923001234567",
  ADDRESS: "Shop #, Street, City"
};
```

Bas itna karna hai. Customer jo bhi appointment book karega woh khud aapke Google Calendar mein aa jayegi, aur customer ko confirmation email Google bhejega.

Timings badalni hon to `index.html` mein "Opening Hours" wala hissa edit karein.

## Website online kaise karein (free)

**GitHub Pages:** repo ki **Settings → Pages** mein jayein. **Source: Deploy from a branch** chunein, branch `main` aur folder `/ (root)` select karke Save karein.
Kuch minute baad website `https://<username>.github.io/beauty-parlour/` par live ho jayegi.

## Dashboard aur API keys

- `dashboard.html`: staff dashboard. GitHub Pages par ye demo data dikhata hai.
- Asli bookings (Google Calendar) aur asli AI calls (Vapi) dikhane ke liye project ko Vercel par lagana hota hai,
  aur keys Vercel ki settings mein daalni hoti hain. Poora tareeqa: [API-KEYS.md](API-KEYS.md)
