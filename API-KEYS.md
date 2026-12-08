# API Keys jorne ka tareeqa (Step by Step)

Dashboard ab **asli data** dikha sakta hai:
- **Google Calendar:** asli bookings
- **Vapi:** AI receptionist ki asli calls

Keys kabhi bhi GitHub, website ke code, ya WhatsApp par nahi daalni. Ye sirf **Vercel** ki settings mein lagti hain.
GitHub Pages wala dashboard hamesha demo data hi dikhayega. Asli data sirf Vercel wale link par aayega.

```
Customer  ─►  Vercel par dashboard  ─►  /api (Vercel)  ─►  Google Calendar + Vapi
                                         keys sirf yahan
```

---

## Hissa 1: Vercel par project lagayein (free)

1. [vercel.com](https://vercel.com) kholein, **Sign Up** dabayein, phir **Continue with GitHub** chunein.
2. **Add New… → Project** par jayein.
3. `beauty-parlour` repo ke saamne **Import** dabayein.
4. Kuch na badlein, bas **Deploy** dabayein.
5. 1 minute baad link milega, misal ke taur par `https://beauty-parlour-xxxx.vercel.app`.
   Dashboard ka link hoga: `https://beauty-parlour-xxxx.vercel.app/dashboard.html`

## Hissa 2: Dashboard ka password

1. Vercel mein project kholein, phir **Settings → Environment Variables** par jayein.
2. Ye variable add karein:

| Key | Value |
|---|---|
| `DASHBOARD_PASSWORD` | koi mazboot password, misal `Luxe#2026!Salon` |

3. **Save** dabayein.

---

## Hissa 3: Google Calendar ki key (Service Account)

### 3.1 Google Cloud project
1. [console.cloud.google.com](https://console.cloud.google.com) kholein, parlour wale Gmail se.
2. Upar project dropdown se **New Project** chunein, naam `luxe-salon` rakhein aur **Create** dabayein.

### 3.2 Calendar API on karein
1. Upar search mein **"Google Calendar API"** likhein.
2. **Enable** dabayein.

### 3.3 Service account banayein
1. **APIs & Services → Credentials → + Create credentials → Service account** par jayein.
2. Naam `luxe-dashboard` rakhein, phir **Create and continue** aur **Done** dabayein.
3. List mein naye service account par click karein. Us ki email copy kar lein. Ye kuch aisi hogi:
   `luxe-dashboard@luxe-salon.iam.gserviceaccount.com`
4. **Keys** tab kholein, phir **Add key → Create new key → JSON → Create**.
   Ek `.json` file download hogi. **Ye aap ki secret key hai.**

### 3.4 Calendar ko service account se share karein
1. [calendar.google.com](https://calendar.google.com) kholein, phir **⚙️ Settings** par jayein.
2. Left side par apne calendar ke naam (aap ka naam) par click karein.
3. **Share with specific people → + Add people** dabayein.
4. Step 3.3 wali service account email paste karein.
   Permission **"See all event details"** chunein aur **Send** dabayein.
5. Isi page par neeche **Integrate calendar → Calendar ID** copy karein.
   Aap ke main calendar ka ID aap ki Gmail address hi hoti hai.

### 3.5 Vercel mein lagayein
**Settings → Environment Variables** mein ye do variables add karein:

| Key | Value |
|---|---|
| `GOOGLE_SERVICE_ACCOUNT_JSON` | download hui `.json` file ko Notepad mein kholein aur **poora text** copy karke paste karein |
| `GOOGLE_CALENDAR_ID` | Step 3.4 wala Calendar ID |

---

## Hissa 4: Vapi ki key

1. [dashboard.vapi.ai](https://dashboard.vapi.ai) kholein, phir left side par **API Keys** (ya **Org → API Keys**) par jayein.
2. **Private Key** copy karein. **Public key nahi.**
3. Vercel mein add karein:

| Key | Value |
|---|---|
| `VAPI_API_KEY` | Vapi ki Private Key |

---

## Hissa 4B: Website ka chat assistant (Gemini)

Website par 💬 **Chat with Sana** ka button hai. Ye sirf Vercel wale link par nazar aata hai.
AI sawalon ke jawab deti hai, khali time check karti hai, aur Google Calendar mein booking banati hai.

1. [aistudio.google.com/api-keys](https://aistudio.google.com/api-keys) kholein aur apni key ke saamne **copy** ka icon dabayein.
2. Vercel → **Settings → Environment Variables** mein add karein:

| Key | Value |
|---|---|
| `GEMINI_API_KEY` | Google AI Studio wali key |

3. **Booking ki ijazat:** Google Calendar → Settings → apna calendar → **Shared with** mein `luxe-dashboard@...`
   ki permission **"See event details"** se badal kar **"Make changes to events"** karein.
   Is ke baghair AI time check kar legi, lekin booking nahi bana sakegi.
4. Ikhtiyari settings (na lagayein to ye default chalte hain):

| Key | Matlab | Default |
|---|---|---|
| `OPEN_DAYS` | khule din, 0 = Sunday … 6 = Saturday | `1,2,3,4,5,6` (Mon–Sat) |
| `OPEN_HOURS` | khulne aur band hone ka ghanta | `14-22` (2pm–10pm) |
| `GEMINI_MODEL` | koi khaas Gemini model | sab se naya "flash" model khud chuna jata hai |

`OPEN_DAYS` aur `OPEN_HOURS` ko Google Calendar ke booking schedule wale din aur time ke barabar rakhein.
5. **Redeploy** karein.

**Note:** Chat sab ke liye khuli hai, is mein password nahi. Gemini ka free tier ek had tak messages deta hai.
Zyada use hone par Google AI Studio mein **Usage** dekhte rahein.

---

## Hissa 4C: Assistant ko Google Calendar se check karein

Dashboard → **Assistants** → koi assistant kholein → **Google Calendar** tab.
- Upar **Connection** mein Calendar ID, service account email aur permission nazar aati hai.
  **Connected · can book** likha ho to AI booking bana sakti hai. **Read only** ho to permission "Make changes to events" karein.
- **Check free time** mein date aur service chunein, phir **Check availability** dabayein.
  Wahi khali time aate hain jo AI caller ko batayegi, aur us din ki pehle se bani bookings bhi.
- Ye tab bhi `DASHBOARD_PASSWORD` se mehfooz hai (`/api/calendar`).

---

## Hissa 5: Dobara deploy karein aur check karein

1. Vercel mein **Deployments** kholein, sab se upar wali deployment ke **⋯** par jayein aur **Redeploy** dabayein.
   Nayi keys sirf naye deploy ke baad kaam karti hain.
2. `https://<aap-ka-link>.vercel.app/dashboard.html` kholein.
3. Password daalein (Hissa 2 wala).
4. Dashboard ke upar ye dikhna chahiye:
   - **Live bookings** 🟢: Google Calendar jur gaya.
   - **Live AI calls** 🟢: Vapi jur gaya.
5. **Settings → Connections** mein bhi har cheez ke saamne **Connected** likha hoga.

Jis cheez ki key nahi lagi, us ki jagah dashboard demo data dikhata rahega.

## Agar error aaye

| Dashboard par error | Matlab | Hal |
|---|---|---|
| Wrong password | Password ghalat hai | Vercel mein `DASHBOARD_PASSWORD` check karein |
| DASHBOARD_PASSWORD is not set | Password wala variable nahi laga | Hissa 2 karein, phir Redeploy |
| Calendar not found… | Calendar share nahi hua, ya ID ghalat hai | Hissa 3.4 dobara karein |
| Chat: "GEMINI_API_KEY missing" | Gemini key nahi lagi | Hissa 4B karein, phir Redeploy |
| Chat: "booking calendar is not connected" | Calendar ki permission kam hai | Permission "Make changes to events" karein |
| …not valid JSON | JSON poora paste nahi hua | Poori file ka text dobara paste karein, `{` se `}` tak |
| Vapi rejected the key | Public key lagi hai | Private Key lagayein |

## Hifazat (zaroori)
- `.json` key file aur Vapi key **kisi ko na bhejein**, aur GitHub par upload na karein.
  Ye repo `.gitignore` se aisi files ko rokta hai, phir bhi khayal rakhein.
- Key leak ho jaye to **fauran delete karein**: Google Cloud mein **Keys → Delete**, Vapi mein **API Keys → Delete**.
  Phir nayi key bana kar Vercel mein badal dein.
- Dashboard ka password sirf staff ko batayein.

## Dashboard asli data kaise samajhta hai
- **Bookings:** Google Calendar ke pichhle 30 din aur agle 14 din ke events. Booking karne wale ka naam guest se liya jata hai.
  Service ka naam event ke title ya details mein ho, misal "Facial", to us ka rate bhi dikhega.
  Guzar chuki booking ko "Completed" maana jata hai. Asli badlav (cancel waghaira) Google Calendar mein hi karein.
- **AI calls:** Vapi ki pichhle 7 din ki calls. Jis call mein Calendar "create event" tool chala, woh **Booked** hai.
  Jis mein callback ya transfer ki baat hui, woh **Callback needed** hai. Baaqi **Answered** hain.
