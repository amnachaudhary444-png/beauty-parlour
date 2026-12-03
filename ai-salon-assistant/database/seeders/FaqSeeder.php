<?php

namespace Database\Seeders;

use App\Models\Faq;
use Illuminate\Database\Seeder;

class FaqSeeder extends Seeder
{
    /**
     * The 5 salon FAQs. Safe to run again: it updates, never duplicates.
     */
    public function run(): void
    {
        $faqs = [
            'Haircut price?' => 'Rs. 500',
            'Beard trim price?' => 'Rs. 300',
            'Hair color time?' => '1.5 hours',
            'Facial price?' => 'Rs. 2000',
            'Booking ke liye kya chahiye?' => 'Name, phone, service, date, time',
        ];

        foreach ($faqs as $question => $answer) {
            Faq::updateOrCreate(['question' => $question], ['answer' => $answer]);
        }
    }
}
