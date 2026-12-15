<?php
require 'db.php';
require_login();

$user_id = (int)$_SESSION['user_id'];
$error = '';

// Change profile picture
if ($_SERVER['REQUEST_METHOD'] === 'POST' && ($_POST['action'] ?? '') === 'avatar') {
    if (!csrf_ok()) {
        $error = 'Your session expired. Please try again.';
    } else {
        $pic = save_image($_FILES['profile_pic'] ?? [], $error);
        if ($pic !== null) {
            $stmt = $conn->prepare('UPDATE users SET profile_pic = ? WHERE id = ?');
            $stmt->bind_param('si', $pic, $user_id);
            $stmt->execute();
            $stmt->close();
            header('Location: profile.php');
            exit;
        }
    }
}

$stmt = $conn->prepare('SELECT name, username, profile_pic, created_at FROM users WHERE id = ?');
$stmt->bind_param('i', $user_id);
$stmt->execute();
$user = $stmt->get_result()->fetch_assoc();
$stmt->close();

if (!$user) { // account no longer exists
    header('Location: logout.php');
    exit;
}

$stmt = $conn->prepare('SELECT COUNT(*) AS c FROM posts WHERE user_id = ?');
$stmt->bind_param('i', $user_id);
$stmt->execute();
$total_posts = (int)$stmt->get_result()->fetch_assoc()['c'];
$stmt->close();

$stmt = $conn->prepare('SELECT COUNT(*) AS c FROM likes l JOIN posts p ON p.id = l.post_id WHERE p.user_id = ?');
$stmt->bind_param('i', $user_id);
$stmt->execute();
$total_likes = (int)$stmt->get_result()->fetch_assoc()['c'];
$stmt->close();

$stmt = $conn->prepare('SELECT p.id, p.photo,
                               (SELECT COUNT(*) FROM likes l WHERE l.post_id = p.id) AS like_count,
                               (SELECT COUNT(*) FROM comments c WHERE c.post_id = p.id) AS comment_count
                        FROM posts p WHERE p.user_id = ?
                        ORDER BY p.created_at DESC, p.id DESC');
$stmt->bind_param('i', $user_id);
$stmt->execute();
$posts = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);
$stmt->close();
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title><?= e($user['name']) ?> (@<?= e($user['username']) ?>) • SnapShare</title>
    <link rel="stylesheet" href="style.css">
</head>
<body>
    <?php render_nav('profile'); ?>

    <main class="container wide">
        <section class="profile-head">
            <form method="post" action="profile.php" enctype="multipart/form-data" class="avatar-form" title="Change profile photo">
                <?= csrf_field() ?>
                <input type="hidden" name="action" value="avatar">
                <label>
                    <?= avatar($user, 'lg') ?>
                    <span class="avatar-edit">Change</span>
                    <input type="file" name="profile_pic" accept="image/jpeg,image/png,image/gif,image/webp" onchange="this.form.submit()">
                </label>
            </form>

            <div class="profile-info">
                <h2 class="profile-username"><?= e($user['username']) ?></h2>
                <ul class="profile-stats">
                    <li><strong><?= $total_posts ?></strong> <?= $total_posts === 1 ? 'post' : 'posts' ?></li>
                    <li><strong><?= $total_likes ?></strong> <?= $total_likes === 1 ? 'like' : 'likes' ?></li>
                </ul>
                <p class="profile-name"><?= e($user['name']) ?></p>
                <p class="muted small">Joined <?= e(date('F Y', strtotime($user['created_at']))) ?></p>
            </div>
        </section>

        <?php if ($error): ?>
            <div class="alert alert-error"><?= e($error) ?></div>
        <?php endif; ?>

        <div class="grid-tab"><span>▦ POSTS</span></div>

        <?php if (!$posts): ?>
            <div class="empty-state">
                <div class="empty-icon">📷</div>
                <h2>Share your first photo</h2>
                <p>When you share photos, they will appear on your profile.</p>
                <a href="upload.php" class="btn btn-gradient">Upload a photo</a>
            </div>
        <?php else: ?>
            <div class="photo-grid">
                <?php foreach ($posts as $p): ?>
                    <a href="post.php?id=<?= (int)$p['id'] ?>" class="grid-item">
                        <img src="<?= e(photo_src($p['photo'])) ?>"<?= photo_backup_attr($p['photo']) ?> alt="Post" loading="lazy">
                        <span class="grid-overlay">
                            <span>♥ <?= (int)$p['like_count'] ?></span>
                            <span>💬 <?= (int)$p['comment_count'] ?></span>
                        </span>
                    </a>
                <?php endforeach; ?>
            </div>
        <?php endif; ?>
    </main>
</body>
</html>
