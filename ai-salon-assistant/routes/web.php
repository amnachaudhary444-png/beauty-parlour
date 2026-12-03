<?php

use Illuminate\Support\Facades\Route;

// Salon website (first page) with the AI chat widget
Route::view('/', 'home')->name('home');

// Admin console for setting up the AI assistant
Route::view('/admin', 'admin')->name('admin');
