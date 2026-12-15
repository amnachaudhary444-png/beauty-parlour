<?php
require 'db.php';

if (!empty($_SESSION['user_id'])) {
    header('Location: feed.php');
    exit;
}

$error = '';
$name = '';
$username = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $name = trim($_POST['name'] ?? '');
    $username = strtolower(trim($_POST['username'] ?? ''));
    $password = $_POST['password'] ?? '';

    if (!csrf_ok()) {
        $error = 'Your session expired. Please try again.';
    } elseif ($name === '' || $username === '' || $password === '') {
        $error = 'Please fill in all fields.';
    } elseif (mb_strlen($name) > 100) {
        $error = 'Name is too long.';
    } elseif (!preg_match('/^[a-z0-9._]{3,30}$/', $username)) {
        $error = 'Username must be 3-30 characters: letters, numbers, dot or underscore.';
    } elseif (strlen($password) < 6) {
        $error = 'Password must be at least 6 characters.';
    } else {
        $stmt = $conn->prepare('SELECT id FROM users WHERE username = ?');
        $stmt->bind_param('s', $username);
        $stmt->execute();
        $taken = $stmt->get_result()->num_rows > 0;
        $stmt->close();

        if ($taken) {
            $error = 'That username is already taken.';
        } else {
            $hash = password_hash($password, PASSWORD_DEFAULT);
            $stmt = $conn->prepare('INSERT INTO users (name, username, password) VALUES (?, ?, ?)');
            $stmt->bind_param('sss', $name, $username, $hash);
            $stmt->execute();
            $stmt->close();
            header('Location: login.php?registered=1');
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
    <title>Sign up • SnapShare</title>
    <link rel="stylesheet" href="style.css">
</head>
<body class="auth-page">
    <main class="auth-wrap">
        <div class="auth-card">
            <h1 class="logo logo-big">SnapShare</h1>
            <p class="auth-sub">Sign up to share photos with your friends.</p>

            <?php if ($error): ?>
                <div class="alert alert-error"><?= e($error) ?></div>
            <?php endif; ?>

            <form method="post" action="signup.php" class="auth-form">
                <?= csrf_field() ?>
                <input type="text" name="name" placeholder="Full Name" value="<?= e($name) ?>" maxlength="100" required>
                <input type="text" name="username" placeholder="Username" value="<?= e($username) ?>" maxlength="30" autocapitalize="none" required>
                <input type="password" name="password" placeholder="Password (min 6 characters)" minlength="6" required>
                <button type="submit" class="btn btn-gradient btn-block">Sign up</button>
            </form>
        </div>
        <div class="auth-card auth-switch">
            Have an account? <a href="login.php">Log in</a>
        </div>
    </main>
</body>
</html>
