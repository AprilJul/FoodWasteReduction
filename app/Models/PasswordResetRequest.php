<?php

namespace App\Models;

use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Hash;

/**
 * @property int $id
 * @property int $user_id
 * @property string $status
 * @property int|null $reviewed_by
 * @property CarbonInterface|null $reviewed_at
 * @property string|null $rejection_reason
 * @property CarbonInterface|null $approval_expires_at
 * @property string|null $email_otp_hash
 * @property CarbonInterface|null $email_otp_expires_at
 * @property CarbonInterface|null $email_verified_at
 * @property string|null $reset_token_hash
 * @property CarbonInterface|null $reset_token_expires_at
 * @property CarbonInterface|null $completed_at
 * @property string|null $requested_ip
 * @property array<int, array<string, mixed>>|null $audit_log
 * @property CarbonInterface|null $created_at
 * @property CarbonInterface|null $updated_at
 */
class PasswordResetRequest extends Model
{
    public const STATUS_PENDING = 'PENDING';

    public const STATUS_APPROVED = 'APPROVED';

    public const STATUS_REJECTED = 'REJECTED';

    public const STATUS_COMPLETED = 'COMPLETED';

    public const STATUS_EXPIRED = 'EXPIRED';

    protected $fillable = [
        'user_id',
        'status',
        'reviewed_by',
        'reviewed_at',
        'rejection_reason',
        'approval_expires_at',
        'email_otp_hash',
        'email_otp_expires_at',
        'email_verified_at',
        'reset_token_hash',
        'reset_token_expires_at',
        'completed_at',
        'requested_ip',
        'audit_log',
    ];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'reviewed_at' => 'datetime',
            'approval_expires_at' => 'datetime',
            'email_otp_expires_at' => 'datetime',
            'email_verified_at' => 'datetime',
            'reset_token_expires_at' => 'datetime',
            'completed_at' => 'datetime',
            'audit_log' => 'array',
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    /** @return BelongsTo<User, $this> */
    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }

    public function isApprovalActive(): bool
    {
        return $this->status === self::STATUS_APPROVED
            && $this->approval_expires_at !== null
            && $this->approval_expires_at->isFuture();
    }

    public function isOtpValid(string $otp): bool
    {
        return $this->email_otp_hash !== null
            && $this->email_otp_expires_at !== null
            && $this->email_otp_expires_at->isFuture()
            && Hash::check($otp, $this->email_otp_hash);
    }

    public function isResetTokenValid(string $plainToken): bool
    {
        return $this->isApprovalActive()
            && $this->email_verified_at !== null
            && $this->reset_token_hash !== null
            && $this->reset_token_expires_at !== null
            && $this->reset_token_expires_at->isFuture()
            && hash_equals($this->reset_token_hash, hash('sha256', $plainToken));
    }

    /**
     * @param  array<string, mixed>  $meta
     */
    public function appendAudit(string $action, ?int $actorId = null, array $meta = []): void
    {
        $log = is_array($this->audit_log) ? $this->audit_log : [];
        $log[] = [
            'action' => $action,
            'actor_id' => $actorId,
            'at' => now()->toIso8601String(),
            'meta' => $meta,
        ];
        $this->audit_log = $log;
    }
}
