<?php
require 'db.php';
require_login();

$error = '';
$caption = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $caption = trim($_POST['caption'] ?? '');

    if (!csrf_ok()) {
        $error = 'Your session expired. Please try again.';
    } elseif (mb_strlen($caption) > 2200) {
        $error = 'Caption can be at most 2200 characters.';
    } else {
        $photo = save_image($_FILES['photo'] ?? [], $error);
        if ($photo !== null) {
            $user_id = (int)$_SESSION['user_id'];
            $stmt = $conn->prepare('INSERT INTO posts (user_id, photo, caption) VALUES (?, ?, ?)');
            $stmt->bind_param('iss', $user_id, $photo, $caption);
            $stmt->execute();
            $stmt->close();
            header('Location: feed.php');
            exit;
        }
    }
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>New post • SnapShare</title>
    <link rel="stylesheet" href="style.css">
</head>
<body>
    <?php render_nav('upload'); ?>

    <main class="container narrow">
        <div class="card upload-card">
            <h2 class="card-title">Create new post</h2>

            <?php if ($error): ?>
                <div class="alert alert-error"><?= e($error) ?></div>
            <?php endif; ?>

            <form method="post" action="upload.php" enctype="multipart/form-data" class="upload-form">
                <?= csrf_field() ?>
                <label class="drop-zone" id="dropZone">
                    <input type="file" name="photo" id="photoInput" accept="image/jpeg,image/png,image/gif,image/webp" required>
                    <img id="preview" alt="" hidden>
                    <span class="drop-text" id="dropText">
                        <span class="drop-icon">🖼️</span>
                        <strong>Tap to choose a photo</strong>
                        <small>JPG, PNG, GIF or WEBP · max 5 MB</small>
                    </span>
                </label>

                <textarea name="caption" rows="4" maxlength="2200" placeholder="Write a caption..."><?= e($caption) ?></textarea>

                <button type="submit" class="btn btn-gradient btn-block">Post</button>
            </form>
        </div>
    </main>

    <script>
    // Show the chosen photo before posting
    document.getElementById('photoInput').addEventListener('change', function () {
        var file = this.files[0];
        var img = document.getElementById('preview');
        var text = document.getElementById('dropText');
        if (!file) { img.hidden = true; text.hidden = false; return; }
        img.src = URL.createObjectURL(file);
        img.hidden = false;
        text.hidden = true;
    });
    </script>
</body>
</html>
