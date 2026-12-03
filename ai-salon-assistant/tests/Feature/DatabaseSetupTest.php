<?php

namespace Tests\Feature;

use App\Models\Appointment;
use App\Models\Callback;
use App\Models\Faq;
use Database\Seeders\FaqSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DatabaseSetupTest extends TestCase
{
    use RefreshDatabase;

    public function test_faq_seeder_adds_the_five_faqs_once(): void
    {
        $this->seed(FaqSeeder::class);
        $this->seed(FaqSeeder::class); // running twice must not duplicate

        $this->assertSame(5, Faq::count());
        $this->assertSame('Rs. 500', Faq::where('question', 'Haircut price?')->value('answer'));
        $this->assertSame('1.5 hours', Faq::where('question', 'Hair color time?')->value('answer'));
    }

    public function test_appointment_is_saved_as_pending(): void
    {
        $a = Appointment::create([
            'name' => 'Ali Raza', 'phone' => '03001234567', 'service' => 'Haircut',
            'date' => '2026-12-20', 'time' => '17:00',
        ]);

        $this->assertSame('pending', $a->fresh()->status);
        $this->assertNull($a->fresh()->google_event_id);
        $this->assertSame('2026-12-20', $a->fresh()->date->format('Y-m-d'));
    }

    public function test_callback_is_saved(): void
    {
        Callback::create(['name' => 'Sara', 'phone' => '03111234567', 'message' => 'Bridal package?']);

        $this->assertDatabaseHas('callbacks', ['name' => 'Sara', 'message' => 'Bridal package?']);
    }
}
