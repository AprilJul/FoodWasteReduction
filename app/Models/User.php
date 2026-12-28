<?php

namespace App\Models;

use App\Enums\Role;
use Database\Factories\UserFactory;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Carbon;
use Laravel\Fortify\Contracts\PasskeyUser;
use Laravel\Fortify\PasskeyAuthenticatable;
use Laravel\Fortify\TwoFactorAuthenticatable;

/**
 * @property int $id
 * @property string $name
 * @property string $email
 * @property Role|string $role
 * @property Carbon|null $email_verified_at
 * @property string $password
 * @property string|null $two_factor_secret
 * @property string|null $two_factor_recovery_codes
 * @property Carbon|null $two_factor_confirmed_at
 * @property string|null $remember_token
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable(['name', 'email', 'password', 'role'])]
#[Hidden(['password', 'two_factor_secret', 'two_factor_recovery_codes', 'remember_token'])]
class User extends Authenticatable implements MustVerifyEmail, PasskeyUser
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable, PasskeyAuthenticatable, TwoFactorAuthenticatable;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'two_factor_confirmed_at' => 'datetime',
            'role' => Role::class,
        ];
    }

    public function hasRole(Role|string $role): bool
    {
        $expected = $role instanceof Role ? $role->value : strtoupper(str_replace(' ', '_', $role));
        $current = $this->role instanceof Role ? $this->role->value : strtoupper(str_replace(' ', '_', (string) $this->role));

        return $current === $expected;
    }

    public function hasAnyRole(Role|string ...$roles): bool
    {
        foreach ($roles as $role) {
            if ($this->hasRole($role)) {
                return true;
            }
        }

        return false;
    }

    /** @return HasMany<Order, $this> */
    public function orders(): HasMany
    {
        return $this->hasMany(Order::class, 'created_by');
    }

    /** @return HasMany<Notification, $this> */
    public function userNotifications(): HasMany
    {
        return $this->hasMany(Notification::class, 'penerima_id');
    }

    /** @return HasMany<MenuPrediction, $this> */
    public function menuPredictions(): HasMany
    {
        return $this->hasMany(MenuPrediction::class, 'triggered_by');
    }

    /** @return HasMany<PurchasePlan, $this> */
    public function createdPurchasePlans(): HasMany
    {
        return $this->hasMany(PurchasePlan::class, 'created_by');
    }

    /** @return HasMany<PurchasePlan, $this> */
    public function approvedPurchasePlans(): HasMany
    {
        return $this->hasMany(PurchasePlan::class, 'penyetujui_id');
    }

    /** @return HasMany<Purchase, $this> */
    public function purchases(): HasMany
    {
        return $this->hasMany(Purchase::class, 'recorded_by');
    }

    /** @return HasMany<PurchaseSchedule, $this> */
    public function purchaseSchedules(): HasMany
    {
        return $this->hasMany(PurchaseSchedule::class, 'managed_by');
    }

    /** @return HasMany<InventoryBatch, $this> */
    public function inventoryBatches(): HasMany
    {
        return $this->hasMany(InventoryBatch::class, 'recorded_by');
    }

    /** @return HasMany<WasteRecord, $this> */
    public function wasteRecords(): HasMany
    {
        return $this->hasMany(WasteRecord::class, 'recorded_by');
    }
}
