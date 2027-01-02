<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\Notification;
use App\Models\PasswordResetRequest;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class AuthWorkflowOverhaulTest extends TestCase
{
    use RefreshDatabase;

    public function test_user_can_login_with_name_and_not_email(): void
    {
        $user = User::factory()->create([
            'name' => 'Kasir Utama',
            'email' => 'kasir.utama@example.com',
            'password' => 'Password123!',
            'role' => Role::KASIR,
        ]);

        // Email as name should fail
        $this->post('/login', [
            'name' => $user->email,
            'password' => 'Password123!',
        ])->assertSessionHasErrors('name');
        $this->assertGuest();

        // Valid name + password should succeed (Kasir lands on /orders POS)
        $this->post('/login', [
            'name' => $user->name,
            'password' => 'Password123!',
        ])->assertRedirect('/orders');
        $this->assertAuthenticatedAs($user);
    }

    public function test_duplicate_user_name_cannot_be_registered(): void
    {
        User::factory()->create([
            'name' => 'UnikUser',
            'email' => 'unik1@example.com',
        ]);

        $this->post('/register', [
            'name' => 'UnikUser',
            'email' => 'unik2@example.com',
            'password' => 'Password123!',
            'password_confirmation' => 'Password123!',
        ])->assertSessionHasErrors('name');
    }

    public function test_manager_approved_forgot_password_workflow_end_to_end(): void
    {
        Mail::fake();

        $manager = User::factory()->create([
            'name' => 'ManagerSatu',
            'email' => 'manager@example.com',
            'role' => Role::MANAGER,
        ]);
        $kasir = User::factory()->create([
            'name' => 'KasirSatu',
            'email' => 'kasir@example.com',
            'password' => 'OldPassword123!',
            'role' => Role::KASIR,
        ]);

        // 1. User requests password reset
        $this->postJson('/forgot-password/request', ['name' => $kasir->name])
            ->assertOk();

        $resetRequest = PasswordResetRequest::query()->where('user_id', $kasir->id)->firstOrFail();
        $this->assertSame(PasswordResetRequest::STATUS_PENDING, $resetRequest->status);

        // Manager receives notification
        $this->assertTrue(
            Notification::query()->where('penerima_id', $manager->id)->exists()
        );

        // Non-manager cannot approve
        $this->actingAs($kasir)
            ->postJson("/api/password-reset-requests/{$resetRequest->id}/approve")
            ->assertForbidden();

        // Manager approves
        $this->actingAs($manager)
            ->postJson("/api/password-reset-requests/{$resetRequest->id}/approve")
            ->assertOk();

        // Cannot re-approve already processed request
        $this->actingAs($manager)
            ->postJson("/api/password-reset-requests/{$resetRequest->id}/approve")
            ->assertStatus(422);

        // Logout manager to continue as guest
        auth()->logout();

        // 2. Request email OTP and verify
        $this->postJson('/forgot-password/verify-email', [
            'name' => $kasir->name,
            'email' => $kasir->email,
        ])->assertOk();

        $resetRequest->refresh();
        $this->assertNotNull($resetRequest->email_otp_hash);

        // Set a known OTP hash to test verification deterministically
        $resetRequest->email_otp_hash = Hash::make('123456');
        $resetRequest->save();

        $verifyRes = $this->postJson('/forgot-password/verify-otp', [
            'name' => $kasir->name,
            'email' => $kasir->email,
            'otp' => '123456',
        ])->assertOk();

        $token = (string) $verifyRes->json('token');
        $this->assertSame(64, strlen($token));

        // 3. Complete password reset
        $this->postJson('/forgot-password/complete', [
            'name' => $kasir->name,
            'token' => $token,
            'password' => 'NewSecurePass123!',
            'password_confirmation' => 'NewSecurePass123!',
        ])->assertOk();

        $kasir->refresh();
        $this->assertTrue(Hash::check('NewSecurePass123!', $kasir->password));

        // Reusing single-use token must fail
        $this->postJson('/forgot-password/complete', [
            'name' => $kasir->name,
            'token' => $token,
            'password' => 'AnotherPass123!',
            'password_confirmation' => 'AnotherPass123!',
        ])->assertStatus(422);
    }

    public function test_manager_cannot_approve_own_password_reset_request(): void
    {
        $manager = User::factory()->create([
            'name' => 'ManagerSendiri',
            'email' => 'managersendiri@example.com',
            'role' => Role::MANAGER,
        ]);

        $resetRequest = PasswordResetRequest::query()->create([
            'user_id' => $manager->id,
            'status' => PasswordResetRequest::STATUS_PENDING,
        ]);

        $this->actingAs($manager)
            ->postJson("/api/password-reset-requests/{$resetRequest->id}/approve")
            ->assertForbidden();
    }
}
