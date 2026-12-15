<?php
require 'db.php';
require_login();

$post_id = (int)($_GET['id'] ?? $_POST['post_id'] ?? 0);

// Like / comment buttons post back here
handle_post_actions($conn, 'post.php?id=' . $post_id);

$stmt = $conn->prepare('SELECT p.id, p.user_id, p.photo, p.caption, p.created_at,
                               u.name, u.username, u.profile_pic
                        FROM posts p JOIN users u ON u.id = p.user_id
                        WHERE p.id = ?');
$stmt->bind_param('i', $post_id);
$stmt->execute();
$post = $stmt->get_result()->fetch_assoc();
$stmt->close();

if (!$post) {
    http_response_code(404);
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title><?= $post ? e($post['username']) . "'s post" : 'Post not found' ?> • SnapShare</title>
    <link rel="stylesheet" href="style.css">
</head>
<body class="single-post">
    <?php render_nav(); ?>

    <main class="container feed">
        <a href="feed.php" class="back-link">← Back</a>

        <?php if ($post): ?>
            <?php render_post($conn, $post, true); ?>
        <?php else: ?>
            <div class="empty-state">
                <div class="empty-icon">🔍</div>
                <h2>Post not found</h2>
                <p>This post may have been removed.</p>
                <a href="feed.php" class="btn btn-gradient">Go to feed</a>
            </div>
        <?php endif; ?>
    </main>

    <?php render_scripts(); ?>
</body>
</html>
