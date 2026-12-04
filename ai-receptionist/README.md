# AI Phone Receptionist: Step by Step Setup

Customer phone karega, AI (naam "Sana") baat karegi, khali time check karegi, aur appointment
khud aap ke Google Calendar mein daal degi.

Ye guide **Vapi** (vapi.ai) ke hisaab se hai. Kisi aur platform par bhi tareeqa yahi hai,
bas buttons ke naam thore mukhtalif ho sakte hain. Platform apna design badalta rehta hai.
Koi button na mile to screenshot bhej dein.

---

## Step 1: Account banayein
1. [vapi.ai](https://vapi.ai) kholein, **Sign up** dabayein, aur Google account se login karein.
2. Shuru mein kuch free trial credit milta hai, testing ke liye kaafi hai.

## Step 2: Google Calendar connect karein (yahan API key nahi chahiye)
1. Dashboard ki left side par **Integrations** (ya **Tools → Integrations**) kholein.
2. **Google Calendar** chunein, phir **Connect** dabayein.
3. Parlour wale Gmail se login karein aur **Allow** dabayein.
   Isay "OAuth" kehte hain. Google khud permission deta hai, aap ko koi key copy nahi karni.

## Step 3: Calendar Tools banayein
1. **Tools** mein jayein aur **Create Tool** dabayein.
2. **Google Calendar → Check Availability** wala tool banayein aur Save karein.
3. Ek aur tool banayein: **Google Calendar → Create Event**. Save karein.
4. Dono mein time zone **Asia/Karachi** chunein, agar option ho.

## Step 4: Assistant banayein
1. **Assistants → Create Assistant → Blank template** par jayein.
2. Naam rakhein: `Beauty Parlour Receptionist`.
3. **First Message** mein [system-prompt.md](system-prompt.md) ka hissa 1 paste karein.
4. **System Prompt** mein hissa 2 paste karein. `[ ]` wali jagah apna pata aur rates likhein.
5. **Voice** tab mein female awaz chunein. Urdu ke liye "multilingual" awaz behtar rehti hai.
   Test kar ke dekhein.
6. **Tools** tab mein Step 3 wale dono tools add karein.
7. **Publish / Save** dabayein.

## Step 5: Test karein (free)
- Assistant ke page par upar **Talk to Assistant** (ya **Test**) dabayein. Mic ki permission dein
  aur baat karein: "Mujhe kal 3 baje facial ki appointment chahiye."
- Phir Google Calendar check karein. Appointment wahan aa jani chahiye.

## Step 6: Phone number lagayein
1. **Phone Numbers → Create / Buy Number** par jayein.
2. Number ko apne assistant se jor dein.

**Pakistan ke liye zaroori baat:**
- Vapi ka diya hua number aam tor par **US ka number** hota hai. Pakistan se us par call karna
  international call hai, jo customer ke liye mehenga hai.
- Pakistani number ke liye **Twilio** se number lena padta hai, phir Vapi mein **Import** karte hain.
  Twilio par Pakistani numbers har waqt available nahi hote, aur in ke liye documents bhi
  maange ja sakte hain.
- Ek aur raasta: apne mojooda parlour number par **call forwarding** laga dein. Jab aap call
  na utha sakein to call AI ke number par chali jaye. Ye apni mobile company se poochhein.

## API key kab chahiye?
- Upar wale setup mein **koi API key copy nahi karni**. Sab kuch dashboard aur Google login se hota hai.
- **Vapi ki API key** (Dashboard → **API Keys**) sirf tab chahiye jab baad mein apni website
  ya apne code se assistant ko control karna ho.
- Agar kabhi key lein to:
  - Kabhi **GitHub par, website ke HTML mein, ya WhatsApp par** na daalein.
  - Sirf server ki `.env` file mein ya hosting ke "Environment Variables" mein rakhein.
  - Ghalti se leak ho jaye to dashboard se fauran **Delete / Revoke** kar ke nayi bana lein.

## Kharcha
- Vapi aur in jaise platforms **per minute** charge karte hain. Phone number ka alag mahana kharcha hai.
- Asal rates aur free credit platform ki **Pricing** page par check karein.
  Dashboard mein **Billing** par limit laga dein taake ghalti se zyada kharcha na ho.
