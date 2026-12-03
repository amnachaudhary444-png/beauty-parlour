# AI Salon Booking Assistant

An AI chatbot for a hair salon website. It answers questions and books appointments.
Every booking is added to Google Calendar.

**Salon:** Luxe Salon, Okara, Punjab, Pakistan · **Open:** Monday–Sunday, 10am–10pm

| Service    | Price    |
|------------|----------|
| Haircut    | Rs. 500  |
| Beard Trim | Rs. 300  |
| Hair Color | Rs. 1500 |
| Facial     | Rs. 2000 |

## Tech stack

Laravel 11 · Livewire 3 · Tailwind CSS · Google Calendar (spatie/google-calendar) · MySQL

## Build steps

| Step | What                                  | Guide |
|------|---------------------------------------|-------|
| 1    | Create Laravel project                | [docs/STEP-1-CREATE-PROJECT.md](docs/STEP-1-CREATE-PROJECT.md) |
| 2    | Migrations + seed FAQs                | [docs/STEP-2-DATABASE.md](docs/STEP-2-DATABASE.md) |
| 3    | Google Calendar setup                 | coming next |
| 4    | Calendar Service class                | — |
| 5    | 3 AI tools                            | — |
| 6    | Livewire: ChatWidget, BookingForm     | — |
| 7    | Test booking on Google Calendar       | — |

## Quick start

```bash
composer install
cp .env.example .env
php artisan key:generate
npm install
php artisan serve
```
