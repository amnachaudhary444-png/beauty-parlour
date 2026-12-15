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
