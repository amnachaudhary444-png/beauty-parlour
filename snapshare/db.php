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

/** Profile picture, or a gradient circle with the first letter. */
function avatar($user, $size = 'sm')
{
    if (!empty($user['profile_pic'])) {
        return '<img class="avatar avatar-' . $size . '" src="uploads/' . e($user['profile_pic']) . '" alt="' . e($user['username']) . '">';
    }
    $letter = strtoupper(mb_substr($user['name'] ?: $user['username'], 0, 1));
    return '<span class="avatar avatar-' . $size . ' avatar-letter">' . e($letter) . '</span>';
}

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
 * Print one post card. $full = true on post.php (shows every comment
 * and no "view all" link).
 */
function render_post($conn, $post, $full = false)
{
    $me = (int)$_SESSION['user_id'];
    $x = post_extras($conn, (int)$post['id'], $me);
    $link = post_url($post['id']);
    $share_text = rawurlencode('Check out this post on SnapShare: ' . $link);
    $comments = $x['comments'];
    $hidden = 0;
    if (!$full && count($comments) > 3) {
        $hidden = count($comments) - 3;
        $comments = array_slice($comments, -3);
    }
    $back = $full ? 'post.php?id=' . (int)$post['id'] : 'feed.php';
    ?>
    <article class="post-card" id="post-<?= (int)$post['id'] ?>">
        <header class="post-head">
            <?= avatar($post) ?>
            <div>
                <span class="post-user"><?= e($post['username']) ?></span>
                <span class="post-time"><?= e(time_ago($post['created_at'])) ?></span>
            </div>
        </header>

        <a href="post.php?id=<?= (int)$post['id'] ?>" class="post-photo-link">
            <img class="post-photo" src="uploads/<?= e($post['photo']) ?>" alt="Photo by <?= e($post['username']) ?>" loading="lazy">
        </a>

        <div class="post-body">
            <div class="post-actions">
                <form method="post" action="<?= e($back) ?>" class="like-form">
                    <?= csrf_field() ?>
                    <input type="hidden" name="action" value="like">
                    <input type="hidden" name="post_id" value="<?= (int)$post['id'] ?>">
                    <button type="submit" class="icon-btn like-btn<?= $x['liked'] ? ' liked' : '' ?>" aria-label="Like">
                        <svg viewBox="0 0 24 24" width="26" height="26"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.1 0 3.6 1.1 4.4 2.5h1.8c.8-1.4 2.3-2.5 4.4-2.5 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z"/></svg>
                    </button>
                </form>
                <a class="icon-btn" href="post.php?id=<?= (int)$post['id'] ?>#comment-box" aria-label="Comment">
                    <svg viewBox="0 0 24 24" width="26" height="26" class="outline"><path d="M20.7 16.6A9 9 0 1 0 17 20l4 1.2z"/></svg>
                </a>
            </div>

            <p class="like-count"><span><?= $x['likes'] ?></span> <?= $x['likes'] === 1 ? 'like' : 'likes' ?></p>

            <?php if (trim((string)$post['caption']) !== ''): ?>
                <p class="caption"><strong><?= e($post['username']) ?></strong> <?= nl2br(e($post['caption'])) ?></p>
            <?php endif; ?>

            <?php if ($hidden > 0): ?>
                <a class="view-all" href="post.php?id=<?= (int)$post['id'] ?>">View all <?= count($x['comments']) ?> comments</a>
            <?php endif; ?>

            <ul class="comments">
                <?php foreach ($comments as $c): ?>
                    <li><strong><?= e($c['username']) ?></strong> <?= e($c['comment_text']) ?>
                        <span class="comment-time"><?= e(time_ago($c['created_at'])) ?></span></li>
                <?php endforeach; ?>
                <?php if ($full && !$comments): ?>
                    <li class="muted">No comments yet. Be the first!</li>
                <?php endif; ?>
            </ul>

            <form method="post" action="<?= e($back) ?>" class="comment-form"<?= $full ? ' id="comment-box"' : '' ?>>
                <?= csrf_field() ?>
                <input type="hidden" name="action" value="comment">
                <input type="hidden" name="post_id" value="<?= (int)$post['id'] ?>">
                <input type="text" name="comment_text" placeholder="Add a comment..." maxlength="1000" required>
                <button type="submit">Post</button>
            </form>

            <div class="share-row">
                <a class="share-btn whatsapp" target="_blank" rel="noopener" href="https://wa.me/?text=<?= $share_text ?>">WhatsApp</a>
                <a class="share-btn facebook" target="_blank" rel="noopener" href="https://www.facebook.com/sharer/sharer.php?u=<?= rawurlencode($link) ?>">Facebook</a>
                <button type="button" class="share-btn copy" data-link="<?= e($link) ?>">Copy Link</button>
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

    document.querySelectorAll('.like-form').forEach(function (form) {
        form.addEventListener('submit', function (ev) {
            ev.preventDefault();
            var btn = form.querySelector('.like-btn');
            var count = form.closest('.post-card').querySelector('.like-count');
            fetch(form.action, { method: 'POST', body: new FormData(form), headers: { 'X-Requested-With': 'fetch' } })
                .then(function (r) { return r.json(); })
                .then(function (data) {
                    if (data.error) { toast(data.error); return; }
                    btn.classList.toggle('liked', data.liked);
                    btn.classList.remove('pop'); void btn.offsetWidth; btn.classList.add('pop');
                    count.innerHTML = '<span>' + data.count + '</span> ' + (data.count === 1 ? 'like' : 'likes');
                })
                .catch(function () { form.submit(); });
        });
    });

    document.querySelectorAll('.share-btn.copy').forEach(function (btn) {
        btn.addEventListener('click', function () {
            var link = btn.getAttribute('data-link');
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
        });
    });
    </script>
    <?php
}
