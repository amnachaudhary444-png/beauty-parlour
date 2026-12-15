# SnapShare – Mini Instagram (PHP + MySQL)

## Files
| File | What it does |
|---|---|
| `db.php` | MySQL connection, creates the `snapshare` database and 4 tables automatically, shared helpers |
| `signup.php` | Create account (password saved with `password_hash`) |
| `login.php` | Log in (`password_verify`, session) |
| `feed.php` | Home feed: all posts, likes, comments, share buttons |
| `upload.php` | Upload a photo + caption (saved in `uploads/`) |
| `profile.php` | Your name, username, post count, likes count, 3-column grid, change profile photo |
| `post.php` | Single post with all comments and like button |
| `logout.php` | Ends the session |
| `index.php` | Sends visitors to login or feed |
| `style.css` | All styling |

## How to run (XAMPP / WAMP / Laragon)
1. Copy the `snapshare` folder into `htdocs` (XAMPP) or `www` (WAMP).
2. Start **Apache** and **MySQL**.
3. If your MySQL password is not empty, change `DB_USER` / `DB_PASS` at the top of `db.php`.
4. Open `http://localhost/snapshare/` – the database and tables are created automatically on first visit.
5. Sign up, log in, and upload your first photo.

The `uploads/` folder must be writable by the web server. Photos up to 5 MB (JPG, PNG, GIF, WEBP).
For bigger photos, raise `upload_max_filesize` and `post_max_size` in `php.ini`.

## Demo posts (real Unsplash photos)
On the first visit, `db.php` adds 6 demo accounts and 6 demo posts. The photos and profile pictures
load straight from `images.unsplash.com`, cropped to 4:5 in high quality:

| Account | Photo |
|---|---|
| sara.sips | Café and coffee |
| ali.rides | Mountain biking |
| foodie.hina | Burger (backup: pizza) |
| meow.diaries | Cat |
| zain.travels | Beach at sunset |
| city.lights | City lights at night |

Each demo photo has a backup Unsplash photo that shows automatically if the first one fails to load.

**To change a demo photo:** open a photo on unsplash.com, right-click it and choose *Copy image address*
(it starts with `https://images.unsplash.com/photo-`). Copy the part after `photo-` and before `?`, then
paste it into the `$demo` list in `seed_demo()` in `db.php`. Demo posts are only added once, so to
re-create them, drop the `snapshare` database (or delete the demo users) and open the site again.

Users who have not chosen a profile photo get Instagram's grey default picture. They can add one
when signing up, or by clicking their picture on the profile page.
