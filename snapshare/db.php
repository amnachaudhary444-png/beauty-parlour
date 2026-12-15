<?php
/*
 * SnapShare - database connection, table setup and shared helpers.
 * Every page includes this file first.
 */

// ---- MySQL settings (change these to match your server) ----
define('DB_HOST', 'localhost');
define('DB_USER', 'root');
define('DB_PASS', '');
define('DB_NAME', 'snapshare');

if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

try {
    $conn = new mysqli(DB_HOST, DB_USER, DB_PASS);
    $conn->set_charset('utf8mb4');
    $conn->query("CREATE DATABASE IF NOT EXISTS `" . DB_NAME . "` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
    $conn->select_db(DB_NAME);
} catch (mysqli_sql_exception $e) {
    http_response_code(500);
    die('Database connection failed. Check the settings at the top of db.php.');
}

// ---- Create the 4 tables (runs safely every time) ----
$conn->query("CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    username VARCHAR(50) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    profile_pic VARCHAR(255) DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB");

$conn->query("CREATE TABLE IF NOT EXISTS posts (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    photo VARCHAR(255) NOT NULL,
    caption TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB");

$conn->query("CREATE TABLE IF NOT EXISTS likes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    post_id INT NOT NULL,
    user_id INT NOT NULL,
    UNIQUE KEY one_like (post_id, user_id),
    FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB");

$conn->query("CREATE TABLE IF NOT EXISTS comments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    post_id INT NOT NULL,
    user_id INT NOT NULL,
    comment_text TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB");

// ---- Helpers ----

/** Escape text for safe HTML output. */
function e($text)
{
    return htmlspecialchars((string)$text, ENT_QUOTES, 'UTF-8');
}

/** Send visitors who are not logged in to login.php. */
function require_login()
{
    if (empty($_SESSION['user_id'])) {
        header('Location: login.php');
        exit;
    }
}

/** Token that protects forms from cross-site requests. */
function csrf_token()
{
    if (empty($_SESSION['csrf'])) {
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf'];
}

function csrf_field()
{
    return '<input type="hidden" name="csrf" value="' . e(csrf_token()) . '">';
}

function csrf_ok()
{
    return isset($_POST['csrf']) && hash_equals(csrf_token(), (string)$_POST['csrf']);
}

/* ---- Unsplash images ----
 * Demo photos load straight from images.unsplash.com.
 * Each demo photo also has a backup Unsplash photo that is shown
 * if the first one ever fails to load.
 */
define('UNSPLASH_POST', '?auto=format&fit=crop&w=1080&h=1350&q=85');  // 4:5, high quality
define('UNSPLASH_AVATAR', '?auto=format&fit=crop&crop=faces&w=150&h=150&q=80');

function unsplash($id, $size)
{
    return 'https://images.unsplash.com/photo-' . $id . $size;
}

// photo id => backup photo id
$GLOBALS['UNSPLASH_BACKUP'] = [
    '1501339847302-ac426a4a7cbb' => '1442512595331-e89e73853f31', // cafe -> latte cup
    '1541625602330-2277a4c46182' => '1464822759023-fed622ff2c3b', // mountain biker -> mountains
    '1568901346375-23c9450c58cd' => '1513104890138-7c749659a591', // burger -> pizza
    '1514888286974-6c03e2ca1dba' => '1573865526739-10659fec78a5', // cat -> cat
    '1507525428034-b723cf961d3e' => '1505228395891-9a51e7e86bf6', // beach -> beach
    '1519501025264-65ba15a82390' => '1477959858617-67f85cf4f1df', // city night -> city
];

/** Image address: full https URL (Unsplash) or a file in uploads/. */
function photo_src($value)
{
    if (preg_match('#^https://#i', (string)$value)) {
        return $value;
    }
    return 'uploads/' . $value;
}

/** Extra <img> attribute with a backup Unsplash photo, if one exists. */
function photo_backup_attr($value)
{
    if (preg_match('#photo-([0-9a-f]+-[0-9a-f]+)(\?.*)?$#i', (string)$value, $m)
        && isset($GLOBALS['UNSPLASH_BACKUP'][$m[1]])) {
        $backup = 'https://images.unsplash.com/photo-' . $GLOBALS['UNSPLASH_BACKUP'][$m[1]] . ($m[2] ?? '');
        return ' data-fallback="' . e($backup) . '" onerror="if(this.dataset.fallback){this.src=this.dataset.fallback;this.removeAttribute(\'data-fallback\');}"';
    }
    return '';
}

/** Round profile photo. Users without one get Instagram's grey default picture. */
function avatar($user, $size = 'sm')
{
    if (!empty($user['profile_pic'])) {
        return '<img class="avatar avatar-' . $size . '" src="' . e(photo_src($user['profile_pic'])) . '" alt="' . e($user['username']) . '\'s profile picture">';
    }
    $default = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Crect width='100' height='100' fill='%23dbdbdb'/%3E%3Ccircle cx='50' cy='39' r='18' fill='%23fff'/%3E%3Cpath d='M16 92c3-20 17-30 34-30s31 10 34 30z' fill='%23fff'/%3E%3C/svg%3E";
    return '<img class="avatar avatar-' . $size . '" src="' . $default . '" alt="' . e($user['username']) . '\'s profile picture">';
}

/**
 * Add 6 demo users and 6 demo posts with real Unsplash photos,
 * plus some likes and comments. Runs only once.
 */
function seed_demo($conn)
{
    $stmt = $conn->prepare('SELECT id FROM users WHERE username = ?');
    $check = 'sara.sips';
    $stmt->bind_param('s', $check);
    $stmt->execute();
    $done = $stmt->get_result()->num_rows > 0;
    $stmt->close();
    if ($done) {
        // Sites set up before the café photo was changed: swap in the new one
        $old = '%photo-1554118811-1e0d58224f24%';
        $new = unsplash('1501339847302-ac426a4a7cbb', UNSPLASH_POST);
        $stmt = $conn->prepare('UPDATE posts SET photo = ? WHERE photo LIKE ?');
        $stmt->bind_param('ss', $new, $old);
        $stmt->execute();
        $stmt->close();
        return;
    }

    // [name, username, avatar photo id, post photo id, caption, hours ago]
    $demo = [
        ['Sara Ahmed',  'sara.sips',      '1494790108377-be9c29b29330', '1501339847302-ac426a4a7cbb',
         "Slow mornings, warm latte and a good book ☕📖 #cafevibes", 2],
        ['Ali Raza',    'ali.rides',      '1507003211169-0a1dd7228f2b', '1541625602330-2277a4c46182',
         "Climbed 1,200 m today. Legs are gone, view was worth it 🚵‍♂️🏔️", 5],
        ['Hina Malik',  'foodie.hina',    '1438761681033-6461ffad8d80', '1568901346375-23c9450c58cd',
         "Double cheese, extra crispy. Diet starts Monday 🍔🍕", 9],
        ['Maya Noor',   'meow.diaries',   '1534528741775-53994a69daeb', '1514888286974-6c03e2ca1dba',
         "Caught him in his serious model mode 😼", 14],
        ['Zain Qureshi', 'zain.travels',  '1500648767791-00dcc994a43e', '1507525428034-b723cf961d3e',
         "Golden hour by the sea. No filter needed 🌅🌊", 22],
        ['Omar Shah',   'city.lights',    '1506794778202-cad84cf45f1d', '1519501025264-65ba15a82390',
         "The city never sleeps ✨🌃 #nightlights", 30],
    ];

    $user_ids = [];
    $post_ids = [];
    foreach ($demo as $d) {
        [$name, $username, $avatar_id, $photo_id, $caption, $hours] = $d;
        // Demo accounts get a random password nobody knows, so nobody can log in as them
        $hash = password_hash(bin2hex(random_bytes(16)), PASSWORD_DEFAULT);
        $pic = unsplash($avatar_id, UNSPLASH_AVATAR);
        $stmt = $conn->prepare('INSERT INTO users (name, username, password, profile_pic, created_at)
                                VALUES (?, ?, ?, ?, NOW() - INTERVAL 30 DAY)');
        $stmt->bind_param('ssss', $name, $username, $hash, $pic);
        $stmt->execute();
        $uid = $stmt->insert_id;
        $stmt->close();

        $photo = unsplash($photo_id, UNSPLASH_POST);
        $stmt = $conn->prepare('INSERT INTO posts (user_id, photo, caption, created_at)
                                VALUES (?, ?, ?, NOW() - INTERVAL ? HOUR)');
        $stmt->bind_param('issi', $uid, $photo, $caption, $hours);
        $stmt->execute();
        $post_ids[] = $stmt->insert_id;
        $stmt->close();
        $user_ids[] = $uid;
    }

    // Likes: every post gets liked by some of the other demo users
    $stmt = $conn->prepare('INSERT IGNORE INTO likes (post_id, user_id) VALUES (?, ?)');
    foreach ($post_ids as $i => $pid) {
        foreach ($user_ids as $j => $uid) {
            if ($i !== $j && ($i + $j) % 3 !== 0) {
                $stmt->bind_param('ii', $pid, $uid);
                $stmt->execute();
            }
        }
    }
    $stmt->close();

    // [post index, user index, text, hours ago]
    $comments = [
        [0, 2, 'This place looks so cozy 😍', 1],
        [0, 3, 'Which café is this??', 1],
        [1, 4, 'Beast mode 🔥', 4],
        [1, 0, 'Take me with you next time!', 3],
        [2, 0, 'I am hungry now, thanks 😭', 8],
        [2, 5, 'Where is this from?', 7],
        [3, 1, 'Look at that face 😂', 12],
        [3, 2, 'Prettiest cat on the internet', 11],
        [4, 3, 'Wow, wallpaper material 🌅', 20],
        [5, 4, 'Stunning shot 👏', 26],
    ];
    $stmt = $conn->prepare('INSERT INTO comments (post_id, user_id, comment_text, created_at)
                            VALUES (?, ?, ?, NOW() - INTERVAL ? HOUR)');
    foreach ($comments as $c) {
        [$pi, $ui, $text, $hours] = $c;
        $stmt->bind_param('iisi', $post_ids[$pi], $user_ids[$ui], $text, $hours);
        $stmt->execute();
    }
    $stmt->close();
}

seed_demo($conn);

/** "5m", "3h", "2d" style time. */
function time_ago($datetime)
{
    $diff = time() - strtotime($datetime);
    if ($diff < 60) return 'just now';
    if ($diff < 3600) return floor($diff / 60) . 'm';
    if ($diff < 86400) return floor($diff / 3600) . 'h';
    if ($diff < 604800) return floor($diff / 86400) . 'd';
    return date('M j, Y', strtotime($datetime));
}

/** Full link to a single post, used by the share buttons. */
function post_url($post_id)
{
    $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off');
    $scheme = $https ? 'https' : 'http';
    $host = $_SERVER['HTTP_HOST'] ?? 'localhost';
    $dir = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/')), '/');
    return $scheme . '://' . $host . $dir . '/post.php?id=' . (int)$post_id;
}

/**
 * Save an uploaded image into uploads/ and return its file name.
 * Returns null and fills $error when the file is not a valid image.
 */
function save_image($file, &$error)
{
    if (!isset($file['error']) || $file['error'] === UPLOAD_ERR_NO_FILE) {
        $error = 'Please choose a photo.';
        return null;
    }
    if ($file['error'] !== UPLOAD_ERR_OK) {
        $error = 'Upload failed. The file may be too large.';
        return null;
    }
    if ($file['size'] > 5 * 1024 * 1024) {
        $error = 'Photo must be 5 MB or smaller.';
        return null;
    }
    $allowed = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/gif' => 'gif', 'image/webp' => 'webp'];
    $info = @getimagesize($file['tmp_name']);
    if ($info === false || !isset($allowed[$info['mime']])) {
        $error = 'Only JPG, PNG, GIF or WEBP images are allowed.';
        return null;
    }
    $dir = __DIR__ . '/uploads';
    if (!is_dir($dir)) {
        mkdir($dir, 0755, true);
    }
    $name = bin2hex(random_bytes(12)) . '.' . $allowed[$info['mime']];
    if (!move_uploaded_file($file['tmp_name'], $dir . '/' . $name)) {
        $error = 'Could not save the photo. Check that uploads/ is writable.';
        return null;
    }
    return $name;
}

/**
 * Handle Like / Comment form posts. Used by feed.php and post.php.
 * Like requests sent with JavaScript get a JSON answer; everything
 * else is redirected back to $back.
 */
function handle_post_actions($conn, $back)
{
    if ($_SERVER['REQUEST_METHOD'] !== 'POST' || empty($_POST['action'])) {
        return;
    }
    $is_ajax = ($_SERVER['HTTP_X_REQUESTED_WITH'] ?? '') === 'fetch';
    $user_id = (int)$_SESSION['user_id'];
    $post_id = (int)($_POST['post_id'] ?? 0);

    if (!csrf_ok()) {
        if ($is_ajax) {
            http_response_code(403);
            echo json_encode(['error' => 'Session expired, please reload.']);
            exit;
        }
        header('Location: ' . $back);
        exit;
    }

    // Make sure the post exists
    $stmt = $conn->prepare('SELECT id FROM posts WHERE id = ?');
    $stmt->bind_param('i', $post_id);
    $stmt->execute();
    $exists = $stmt->get_result()->num_rows > 0;
    $stmt->close();

    if ($exists && $_POST['action'] === 'like') {
        $stmt = $conn->prepare('SELECT id FROM likes WHERE post_id = ? AND user_id = ?');
        $stmt->bind_param('ii', $post_id, $user_id);
        $stmt->execute();
        $already = $stmt->get_result()->num_rows > 0;
        $stmt->close();

        if ($already) {
            $stmt = $conn->prepare('DELETE FROM likes WHERE post_id = ? AND user_id = ?');
        } else {
            $stmt = $conn->prepare('INSERT IGNORE INTO likes (post_id, user_id) VALUES (?, ?)');
        }
        $stmt->bind_param('ii', $post_id, $user_id);
        $stmt->execute();
        $stmt->close();

        if ($is_ajax) {
            $stmt = $conn->prepare('SELECT COUNT(*) AS c FROM likes WHERE post_id = ?');
            $stmt->bind_param('i', $post_id);
            $stmt->execute();
            $count = (int)$stmt->get_result()->fetch_assoc()['c'];
            $stmt->close();
            header('Content-Type: application/json');
            echo json_encode(['liked' => !$already, 'count' => $count]);
            exit;
        }
    }

    if ($exists && $_POST['action'] === 'comment') {
        $text = trim((string)($_POST['comment_text'] ?? ''));
        if ($text !== '' && mb_strlen($text) <= 1000) {
            $stmt = $conn->prepare('INSERT INTO comments (post_id, user_id, comment_text) VALUES (?, ?, ?)');
            $stmt->bind_param('iis', $post_id, $user_id, $text);
            $stmt->execute();
            $stmt->close();
        }
    }

    header('Location: ' . $back . '#post-' . $post_id);
    exit;
}

/** Like count, "did I like it", and comments for one post. */
function post_extras($conn, $post_id, $user_id)
{
    $stmt = $conn->prepare('SELECT COUNT(*) AS c, SUM(user_id = ?) AS mine FROM likes WHERE post_id = ?');
    $stmt->bind_param('ii', $user_id, $post_id);
    $stmt->execute();
    $row = $stmt->get_result()->fetch_assoc();
    $stmt->close();

    $stmt = $conn->prepare('SELECT c.comment_text, c.created_at, u.username
                            FROM comments c JOIN users u ON u.id = c.user_id
                            WHERE c.post_id = ? ORDER BY c.created_at ASC, c.id ASC');
    $stmt->bind_param('i', $post_id);
    $stmt->execute();
    $comments = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);
    $stmt->close();

    return [
        'likes'    => (int)$row['c'],
        'liked'    => (int)$row['mine'] > 0,
        'comments' => $comments,
    ];
}

/**
 * Print one post card, laid out like an Instagram post.
 * $full = true on post.php (shows every comment).
 */
function render_post($conn, $post, $full = false)
{
    $me = (int)$_SESSION['user_id'];
    $id = (int)$post['id'];
    $x = post_extras($conn, $id, $me);
    $link = post_url($id);
    $share_text = rawurlencode('Check out this post on SnapShare: ' . $link);
    $comments = $x['comments'];
    $total_comments = count($comments);
    if (!$full && $total_comments > 2) {
        $comments = array_slice($comments, -2);
    }
    $back = $full ? 'post.php?id=' . $id : 'feed.php';
    ?>
    <article class="post-card" id="post-<?= $id ?>">
        <header class="post-head">
            <span class="story-ring"><?= avatar($post) ?></span>
            <div class="post-meta">
                <a href="post.php?id=<?= $id ?>" class="post-user"><?= e($post['username']) ?></a>
                <span class="post-dot">•</span>
                <time class="post-time" datetime="<?= e($post['created_at']) ?>"><?= e(time_ago($post['created_at'])) ?></time>
            </div>
            <a href="post.php?id=<?= $id ?>" class="more-btn" aria-label="Open post">
                <svg viewBox="0 0 24 24" width="22" height="22"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>
            </a>
        </header>

        <div class="post-media" data-post="<?= $id ?>">
            <img class="post-photo" src="<?= e(photo_src($post['photo'])) ?>"<?= photo_backup_attr($post['photo']) ?>
                 alt="Photo by <?= e($post['username']) ?>" loading="lazy">
            <svg class="big-heart" viewBox="0 0 24 24"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.1 0 3.6 1.1 4.4 2.5h1.8c.8-1.4 2.3-2.5 4.4-2.5 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z"/></svg>
        </div>

        <div class="post-body">
            <div class="post-actions">
                <form method="post" action="<?= e($back) ?>" class="like-form">
                    <?= csrf_field() ?>
                    <input type="hidden" name="action" value="like">
                    <input type="hidden" name="post_id" value="<?= $id ?>">
                    <button type="submit" class="icon-btn like-btn<?= $x['liked'] ? ' liked' : '' ?>" aria-label="Like">
                        <svg viewBox="0 0 24 24" width="24" height="24"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.1 0 3.6 1.1 4.4 2.5h1.8c.8-1.4 2.3-2.5 4.4-2.5 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z"/></svg>
                    </button>
                </form>
                <a class="icon-btn" href="post.php?id=<?= $id ?>#comment-box" aria-label="Comment">
                    <svg viewBox="0 0 24 24" width="24" height="24"><path d="M20.66 16.6A9 9 0 1 0 17 20l4 1.2z"/></svg>
                </a>
                <button type="button" class="icon-btn share-native" data-link="<?= e($link) ?>" aria-label="Share">
                    <svg viewBox="0 0 24 24" width="24" height="24"><path d="M22 3 9.2 10.1M22 3l-6.4 18-6.4-10.9L2 5.6z"/></svg>
                </button>
                <button type="button" class="icon-btn save-btn" data-post="<?= $id ?>" aria-label="Save">
                    <svg viewBox="0 0 24 24" width="24" height="24"><path d="M19 21l-7-6.5L5 21V3h14z"/></svg>
                </button>
            </div>

            <p class="like-count"><span><?= number_format($x['likes']) ?></span> <?= $x['likes'] === 1 ? 'like' : 'likes' ?></p>

            <?php if (trim((string)$post['caption']) !== ''): ?>
                <p class="caption"><a href="post.php?id=<?= $id ?>" class="c-user"><?= e($post['username']) ?></a> <?= nl2br(e($post['caption'])) ?></p>
            <?php endif; ?>

            <?php if (!$full && $total_comments > 2): ?>
                <a class="view-all" href="post.php?id=<?= $id ?>">View all <?= $total_comments ?> comments</a>
            <?php endif; ?>

            <ul class="comments">
                <?php foreach ($comments as $c): ?>
                    <li><span class="c-user"><?= e($c['username']) ?></span> <?= e($c['comment_text']) ?></li>
                <?php endforeach; ?>
                <?php if ($full && !$comments): ?>
                    <li class="muted">No comments yet. Start the conversation.</li>
                <?php endif; ?>
            </ul>

            <?php if ($full): ?>
                <p class="post-date"><?= e(strtoupper(date('F j, Y', strtotime($post['created_at'])))) ?></p>
            <?php endif; ?>

            <form method="post" action="<?= e($back) ?>" class="comment-form"<?= $full ? ' id="comment-box"' : '' ?>>
                <?= csrf_field() ?>
                <input type="hidden" name="action" value="comment">
                <input type="hidden" name="post_id" value="<?= $id ?>">
                <input type="text" name="comment_text" placeholder="Add a comment…" maxlength="1000" autocomplete="off" required>
                <button type="submit" disabled>Post</button>
            </form>

            <div class="share-row">
                <a class="share-btn whatsapp" target="_blank" rel="noopener" href="https://wa.me/?text=<?= $share_text ?>">
                    <svg viewBox="0 0 24 24" width="16" height="16"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .1-3.3-.8-2.8-1.1-4.5-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.9s.7-2.1 1-2.4c.3-.3.6-.3.8-.3h.6c.2 0 .4 0 .6.5l.8 2c.1.2.1.4 0 .5l-.4.6-.4.4c-.1.1-.3.3-.1.6.2.3.7 1.2 1.6 2 1.1 1 2 1.3 2.3 1.4.3.1.4.1.6-.1l.8-1c.2-.3.4-.2.6-.1l1.9.9c.3.1.5.2.5.3.1.2.1.7-.2 1.4z"/></svg>
                    WhatsApp</a>
                <a class="share-btn facebook" target="_blank" rel="noopener" href="https://www.facebook.com/sharer/sharer.php?u=<?= rawurlencode($link) ?>">
                    <svg viewBox="0 0 24 24" width="16" height="16"><path fill="currentColor" d="M22 12a10 10 0 1 0-11.6 9.9v-7H7.9V12h2.5V9.8c0-2.5 1.5-3.9 3.8-3.9 1.1 0 2.2.2 2.2.2v2.5h-1.3c-1.2 0-1.6.8-1.6 1.6V12h2.8l-.4 2.9h-2.3v7A10 10 0 0 0 22 12z"/></svg>
                    Facebook</a>
                <button type="button" class="share-btn copy" data-link="<?= e($link) ?>">
                    <svg viewBox="0 0 24 24" width="16" height="16"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/></svg>
                    Copy Link</button>
            </div>
        </div>
    </article>
    <?php
}

/** Top navigation bar used on logged-in pages. */
function render_nav($active = '')
{
    ?>
    <nav class="navbar">
        <div class="nav-inner">
            <a href="feed.php" class="logo">SnapShare</a>
            <div class="nav-links">
                <a href="upload.php" class="btn btn-gradient<?= $active === 'upload' ? ' active' : '' ?>" title="Upload">
                    <span class="nav-icon">＋</span><span class="nav-text">Upload</span></a>
                <a href="profile.php" class="btn btn-light<?= $active === 'profile' ? ' active' : '' ?>" title="Profile">
                    <span class="nav-icon">☺</span><span class="nav-text">Profile</span></a>
                <a href="logout.php" class="btn btn-light" title="Logout">
                    <span class="nav-icon">⎋</span><span class="nav-text">Logout</span></a>
            </div>
        </div>
    </nav>
    <?php
}

/** Small script for the like button (no page reload) and Copy Link. */
function render_scripts()
{
    ?>
    <div class="toast" id="toast"></div>
    <script>
    function toast(msg) {
        var t = document.getElementById('toast');
        t.textContent = msg;
        t.classList.add('show');
        clearTimeout(t._timer);
        t._timer = setTimeout(function () { t.classList.remove('show'); }, 1800);
    }

    function likePost(form, forceLike) {
        var btn = form.querySelector('.like-btn');
        if (forceLike && btn.classList.contains('liked')) return; // double-tap only likes
        var count = form.closest('.post-card').querySelector('.like-count');
        fetch(form.getAttribute('action'), { method: 'POST', body: new FormData(form), headers: { 'X-Requested-With': 'fetch' } })
            .then(function (r) { return r.json(); })
            .then(function (data) {
                if (data.error) { toast(data.error); return; }
                btn.classList.toggle('liked', data.liked);
                btn.classList.remove('pop'); void btn.offsetWidth; btn.classList.add('pop');
                count.innerHTML = '<span>' + data.count.toLocaleString() + '</span> ' + (data.count === 1 ? 'like' : 'likes');
            })
            .catch(function () { form.submit(); });
    }

    document.querySelectorAll('.like-form').forEach(function (form) {
        form.addEventListener('submit', function (ev) { ev.preventDefault(); likePost(form, false); });
    });

    // Double-tap / double-click the photo to like, like Instagram
    document.querySelectorAll('.post-media').forEach(function (media) {
        var lastTap = 0;
        function heart() {
            clearTimeout(media._t);
            var form = media.closest('.post-card').querySelector('.like-form');
            media.classList.remove('show-heart'); void media.offsetWidth; media.classList.add('show-heart');
            likePost(form, true);
        }
        media.addEventListener('dblclick', heart);
        media.addEventListener('touchend', function (ev) {
            var now = Date.now();
            if (now - lastTap < 300) { ev.preventDefault(); heart(); }
            lastTap = now;
        });
        media.addEventListener('click', function (ev) {
            if (ev.detail === 1 && !document.body.classList.contains('single-post')) {
                var id = media.getAttribute('data-post');
                media._t = setTimeout(function () { location.href = 'post.php?id=' + id; }, 280);
            } else { clearTimeout(media._t); }
        });
    });

    // Paper-plane button: phone share sheet, or copy the link
    document.querySelectorAll('.share-native').forEach(function (btn) {
        btn.addEventListener('click', function () {
            var link = btn.getAttribute('data-link');
            if (navigator.share) { navigator.share({ title: 'SnapShare', url: link }).catch(function () {}); }
            else { copyLink(link); }
        });
    });

    // Bookmark (saved on this device only)
    var saved = JSON.parse(localStorage.getItem('snapshare_saved') || '[]');
    document.querySelectorAll('.save-btn').forEach(function (btn) {
        var id = btn.getAttribute('data-post');
        btn.classList.toggle('saved', saved.indexOf(id) !== -1);
        btn.addEventListener('click', function () {
            var i = saved.indexOf(id);
            if (i === -1) { saved.push(id); toast('Saved'); } else { saved.splice(i, 1); toast('Removed from saved'); }
            btn.classList.toggle('saved', i === -1);
            localStorage.setItem('snapshare_saved', JSON.stringify(saved));
        });
    });

    // "Post" turns blue only when something is typed
    document.querySelectorAll('.comment-form').forEach(function (form) {
        var input = form.querySelector('input[name=comment_text]');
        var btn = form.querySelector('button');
        input.addEventListener('input', function () { btn.disabled = input.value.trim() === ''; });
    });

    function copyLink(link) {
        if (navigator.clipboard && window.isSecureContext) {
            navigator.clipboard.writeText(link).then(function () { toast('Link copied!'); });
        } else {
            var tmp = document.createElement('textarea');
            tmp.value = link;
            document.body.appendChild(tmp);
            tmp.select();
            document.execCommand('copy');
            document.body.removeChild(tmp);
            toast('Link copied!');
        }
    }

    document.querySelectorAll('.share-btn.copy').forEach(function (btn) {
        btn.addEventListener('click', function () { copyLink(btn.getAttribute('data-link')); });
    });
    </script>
    <?php
}
