<?php
require 'db.php';
require_login();

// Like / comment buttons post back here
handle_post_actions($conn, 'feed.php');

$result = $conn->query('SELECT p.id, p.photo, p.caption, p.created_at,
                               u.name, u.username, u.profile_pic
                        FROM posts p JOIN users u ON u.id = p.user_id
                        ORDER BY p.created_at DESC, p.id DESC');
$posts = $result->fetch_all(MYSQLI_ASSOC);
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Home • SnapShare</title>
    <link rel="stylesheet" href="style.css">
</head>
<body>
    <?php render_nav('feed'); ?>

    <main class="container feed">
        <?php if (!$posts): ?>
            <div class="empty-state">
                <div class="empty-icon">📷</div>
                <h2>No posts yet</h2>
                <p>Be the first to share a photo on SnapShare.</p>
                <a href="upload.php" class="btn btn-gradient">Upload a photo</a>
            </div>
        <?php endif; ?>

        <?php foreach ($posts as $post) {
            render_post($conn, $post);
        } ?>
    </main>

    <?php render_scripts(); ?>
</body>
</html>
