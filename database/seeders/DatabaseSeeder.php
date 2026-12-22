<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        if (! app()->environment('local')) {
            $this->command?->warn('Demo accounts are only seeded in the local environment.');

            return;
        }

        $password = (string) config('app.frs_demo_password', 'FoodWasteDemo2026!');

        foreach ([
            ['name' => 'FRS Manager Demo', 'email' => 'manager@frs.local', 'role' => 'MANAGER'],
            ['name' => 'FRS Kasir Demo', 'email' => 'kasir@frs.local', 'role' => 'KASIR'],
            ['name' => 'FRS Kitchen Demo', 'email' => 'kitchen@frs.local', 'role' => 'KITCHEN_STAFF'],
            ['name' => 'FRS Purchasing Demo', 'email' => 'purchasing@frs.local', 'role' => 'PURCHASING_STAFF'],
        ] as $account) {
            $user = User::firstOrNew(['email' => $account['email']]);
            $user->forceFill([
                'name' => $account['name'],
                'role' => $account['role'],
                'email_verified_at' => now(),
                'password' => Hash::make($password),
            ])->save();
        }

        $this->command?->info('Four verified local demo accounts are ready.');
    }
}
