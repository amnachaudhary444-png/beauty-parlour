<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Every booking. Each one is also an event on Google Calendar.
     */
    public function up(): void
    {
        Schema::create('appointments', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('phone', 20);
            $table->string('service');               // Haircut, Beard Trim, Hair Color, Facial
            $table->date('date');                    // 2026-12-20
            $table->time('time');                    // 17:00:00 (Asia/Karachi)
            $table->string('google_event_id')->nullable(); // filled after the calendar event is created
            $table->string('status')->default('pending');  // pending, confirmed, cancelled
            $table->timestamps();

            $table->index(['date', 'time']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('appointments');
    }
};
