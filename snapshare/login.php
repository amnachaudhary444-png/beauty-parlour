<?php
require 'db.php';

if (!empty($_SESSION['user_id'])) {
    header('Location: feed.php');
    exit;
}

$error = '';
$username = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $username = strtolower(trim($_POST['username'] ?? ''));
    $password = $_POST['password'] ?? '';

    if (!csrf_ok()) {
        $error = 'Your session expired. Please try again.';
    } elseif ($username === '' || $password === '') {
        $error = 'Please enter your username and password.';
    } else {
        $stmt = $conn->prepare('SELECT id, password FROM users WHERE username = ?');
        $stmt->bind_param('s', $username);
        $stmt->execute();
        $user = $stmt->get_result()->fetch_assoc();
        $stmt->close();

        if ($user && password_verify($password, $user['password'])) {
            session_regenerate_id(true);
            $_SESSION['user_id'] = (int)$user['id'];
            header('Location: feed.php');
            exit;
        }
        $error = 'Wrong username or password. Please try again.';
    }
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Log in • SnapShare</title>
    <link rel="stylesheet" href="style.css">
</head>
<body class="auth-page">
    <main class="auth-wrap">
        <div class="auth-card">
            <h1 class="logo logo-big">SnapShare</h1>
            <p class="auth-sub">Welcome back! Log in to see photos from your friends.</p>

            <?php if (isset($_GET['registered'])): ?>
                <div class="alert alert-success">Account created! You can log in now.</div>
            <?php endif; ?>
            <?php if ($error): ?>
                <div class="alert alert-error"><?= e($error) ?></div>
            <?php endif; ?>

            <form method="post" action="login.php" class="auth-form">
                <?= csrf_field() ?>
                <input type="text" name="username" placeholder="Username" value="<?= e($username) ?>" autocapitalize="none" required>
                <input type="password" name="password" placeholder="Password" required>
                <button type="submit" class="btn btn-gradient btn-block">Log in</button>
            </form>
        </div>
        <div class="auth-card auth-switch">
            Don't have an account? <a href="signup.php">Sign up</a>
        </div>
    </main>
</body>
</html>
