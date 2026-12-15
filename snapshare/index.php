<?php
// Opening the folder sends visitors to the right page.
session_start();
header('Location: ' . (empty($_SESSION['user_id']) ? 'login.php' : 'feed.php'));
exit;
