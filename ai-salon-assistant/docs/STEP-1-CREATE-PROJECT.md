# Step 1 — Create the Laravel Project

**Project:** AI Salon Booking Assistant
**Business:** Hair Salon, Okara, Punjab, Pakistan
**Open:** Monday to Sunday, 10am to 10pm

---

## What we do in this step

1. Check your computer has the right tools.
2. Create a new Laravel 11 project.
3. Connect it to MySQL.
4. Set the time zone to Pakistan.
5. Start the app and see it work.

Nothing else. No AI, no calendar yet. Those come in later steps.

---

## 1. Tools you need

Open your terminal and run each command. Each one should print a version.

```bash
php -v
```

```bash
composer -V
```

```bash
node -v
```

```bash
mysql --version
```

| Tool     | Minimum version | Why we need it              |
|----------|-----------------|-----------------------------|
| PHP      | 8.2             | Laravel 11 runs on PHP      |
| Composer | 2.x             | Installs PHP packages       |
| Node.js  | 18+             | Builds Tailwind CSS         |
| MySQL    | 8.0             | Saves bookings and FAQs     |

PHP must also have these extensions turned on:
`pdo_mysql`, `mbstring`, `xml`, `curl`, `zip`, `openssl`.

Check with:

```bash
php -m
```

---

## 2. Create the project

Go to the folder where you keep your projects. Then run:

```bash
composer create-project laravel/laravel:^11.0 ai-salon-assistant
```

This makes a new folder called `ai-salon-assistant`.
It takes 1–5 minutes.

Go inside the folder:

```bash
cd ai-salon-assistant
```

Check the Laravel version:

```bash
php artisan --version
```

You should see `Laravel Framework 11.x.x`.

---

## 3. Create the MySQL database

Log in to MySQL:

```bash
mysql -u root -p
```

Then run this SQL:

```sql
CREATE DATABASE salon_assistant CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
EXIT;
```

`utf8mb4` is important. It lets us save Urdu text and emojis.

---

## 4. Edit the `.env` file

Open the `.env` file in the project folder. Change these lines:

```dotenv
APP_NAME="AI Salon Booking Assistant"
APP_URL=http://localhost:8000
APP_TIMEZONE=Asia/Karachi

DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=salon_assistant
DB_USERNAME=root
DB_PASSWORD=your_mysql_password

# Salon details (we will use these later)
SALON_NAME="Okara Hair Salon"
SALON_CITY="Okara, Punjab, Pakistan"
SALON_OPEN_TIME=10:00
SALON_CLOSE_TIME=22:00
```

> Note: In a new Laravel 11 project, the `DB_` lines may start with `#`.
> Remove the `#` so they work.

### Why `Asia/Karachi`?

All bookings are in Pakistan time.
If we skip this, a 4pm booking could show at 11am on Google Calendar.

Open `config/app.php` and make sure this line reads the `.env` value:

```php
'timezone' => env('APP_TIMEZONE', 'Asia/Karachi'),
```

(We already changed this in the project.)

---

## 5. Install front-end packages

Laravel 11 already includes Tailwind CSS 3 and Vite. Just install them:

```bash
npm install
```

---

## 6. Run the app

Open **two** terminals inside the project folder.

Terminal 1 — PHP server:

```bash
php artisan serve
```

Terminal 2 — Vite (for CSS):

```bash
npm run dev
```

Now open **http://localhost:8000** in your browser.
You should see the Laravel welcome page. ✅

---

## 7. Test the database connection

```bash
php artisan migrate
```

If you see `INFO  Running migrations.` with green `DONE` lines, MySQL works. ✅

If you see an error like `Access denied`, check `DB_USERNAME` and `DB_PASSWORD` in `.env`.

---

## Step 1 checklist

- [ ] `php artisan --version` shows Laravel 11
- [ ] Database `salon_assistant` exists
- [ ] `.env` has MySQL details and `APP_TIMEZONE=Asia/Karachi`
- [ ] `npm install` finished with no errors
- [ ] http://localhost:8000 shows the welcome page
- [ ] `php artisan migrate` ran with no errors

When all boxes are ticked, Step 1 is done. 🎉

---

## What's next — Step 2

- Create tables: `faqs`, `appointments`, `callbacks`
- Seed the 5 FAQs (prices, hair color time, booking needs)
