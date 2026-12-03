# Step 2 — Database Tables and FAQs

**Project:** AI Salon Booking Assistant · **Salon:** Luxe Salon, Okara

---

## What we do in this step

1. Create 3 tables: `faqs`, `appointments`, `callbacks`.
2. Create 3 models (PHP classes for the tables).
3. Add the 5 FAQs to the database (this is called "seeding").
4. Test that everything works.

---

## 1. The 3 tables

### `faqs` — answers the AI is allowed to give

| Column     | Type   | Example          |
|------------|--------|------------------|
| id         | number | 1                |
| question   | text   | Haircut price?   |
| answer     | text   | Rs. 500          |

`question` is **unique**, so the same question can't be saved twice.

### `appointments` — every booking

| Column          | Type   | Example                     |
|-----------------|--------|-----------------------------|
| id              | number | 1                           |
| name            | text   | Ali Raza                    |
| phone           | text   | 03001234567                 |
| service         | text   | Haircut                     |
| date            | date   | 2026-12-20                  |
| time            | time   | 17:00:00 (Pakistan time)    |
| google_event_id | text   | empty now, filled in Step 5 |
| status          | text   | pending / confirmed / cancelled |

- A new booking starts as **pending**.
- After Google Calendar creates the event (Step 5), we save its ID in
  `google_event_id` and change status to **confirmed**.
- There is an index on `date + time`, so checking free time is fast.

### `callbacks` — questions the AI could not answer

| Column  | Type   | Example                  |
|---------|--------|--------------------------|
| id      | number | 1                        |
| name    | text   | Sara                     |
| phone   | text   | 03111234567              |
| message | text   | Bridal package price?    |

---

## 2. Files we made

| File | What it does |
|------|--------------|
| `database/migrations/2026_12_03_000001_create_faqs_table.php` | Makes the `faqs` table |
| `database/migrations/2026_12_03_000002_create_appointments_table.php` | Makes the `appointments` table |
| `database/migrations/2026_12_03_000003_create_callbacks_table.php` | Makes the `callbacks` table |
| `app/Models/Faq.php` | Model for FAQs |
| `app/Models/Appointment.php` | Model for bookings (status starts as `pending`) |
| `app/Models/Callback.php` | Model for callbacks |
| `database/seeders/FaqSeeder.php` | Adds the 5 FAQs |
| `database/seeders/DatabaseSeeder.php` | Runs `FaqSeeder` |
| `tests/Feature/DatabaseSetupTest.php` | Tests for this step |

### The 5 FAQs

| # | Question | Answer |
|---|----------|--------|
| 1 | Haircut price? | Rs. 500 |
| 2 | Beard trim price? | Rs. 300 |
| 3 | Hair color time? | 1.5 hours |
| 4 | Facial price? | Rs. 2000 |
| 5 | Booking ke liye kya chahiye? | Name, phone, service, date, time |

The seeder uses `updateOrCreate`. This means you can run it many times —
it will **never make duplicates**. If you change an answer in the seeder and run it
again, the answer is updated.

---

## 3. Run it on your computer

Make sure MySQL is running and `.env` has your database details (Step 1).

Get the latest code:

```bash
git pull
```

Create the tables and add the FAQs:

```bash
php artisan migrate --seed
```

You should see:

```
2026_12_03_000001_create_faqs_table ........... DONE
2026_12_03_000002_create_appointments_table ... DONE
2026_12_03_000003_create_callbacks_table ...... DONE
Database\Seeders\FaqSeeder .................... DONE
```

---

## 4. Check the FAQs are saved

```bash
php artisan tinker --execute="App\Models\Faq::all(['question','answer'])->each(fn(\$f) => print(\$f->question.' => '.\$f->answer.PHP_EOL));"
```

You should see all 5 FAQs.

Or open phpMyAdmin / MySQL Workbench → database `salon_assistant` → table `faqs`.

---

## 5. Run the tests

```bash
php artisan test
```

Expected: **5 passed**.

Tests use a **temporary database** (set in `phpunit.xml`), so they never touch
your real MySQL data. You don't need MySQL running to run them.

---

## Problems?

| Error | Fix |
|-------|-----|
| `Access denied for user` | Check `DB_USERNAME` / `DB_PASSWORD` in `.env` |
| `Unknown database 'salon_assistant'` | Create it (Step 1, part 3) |
| `Table 'faqs' already exists` | Run `php artisan migrate:fresh --seed` (this **deletes all data**) |
| `could not find driver` | Turn on the `pdo_mysql` extension in `php.ini` |

---

## Step 2 checklist

- [ ] `php artisan migrate --seed` ran with no errors
- [ ] Table `faqs` has 5 rows
- [ ] Tables `appointments` and `callbacks` exist (empty)
- [ ] `php artisan test` shows 5 passed

---

## What's next — Step 3

Google Calendar setup: create a Google Cloud project, a service account,
share your calendar with it, and connect it with `spatie/google-calendar`.
