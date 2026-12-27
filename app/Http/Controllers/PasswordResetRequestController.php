<?php

namespace App\Http\Controllers;

use App\Enums\Role;
use App\Models\Notification;
use App\Models\PasswordResetRequest;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;

class PasswordResetRequestController extends Controller
{
    public function create(Request $request): Response
    {
        return Inertia::render('auth/forgot-password', [
            'status' => $request->session()->get('status'),
        ]);
    }

    /**
     * Step 1: User submits a password reset request by account name.
     * Generic response prevents account enumeration.
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
        ]);

        $user = User::query()->where('name', $validated['name'])->first();

        if ($user !== null) {
            DB::transaction(function () use ($user, $request): void {
                $existingPending = PasswordResetRequest::query()
                    ->where('user_id', $user->id)
                    ->where('status', PasswordResetRequest::STATUS_PENDING)
                    ->lockForUpdate()
                    ->first();

                if ($existingPending !== null) {
                    return;
                }

                $resetRequest = new PasswordResetRequest([
                    'user_id' => $user->id,
                    'status' => PasswordResetRequest::STATUS_PENDING,
                    'requested_ip' => $request->ip(),
                ]);
                $resetRequest->appendAudit('REQUESTED', $user->id, ['ip' => $request->ip()]);
                $resetRequest->save();

                $managers = User::query()
                    ->where('role', Role::MANAGER->value)
                    ->where('id', '!=', $user->id)
                    ->get(['id']);

                foreach ($managers as $manager) {
                    Notification::query()->create([
                        'penerima_id' => $manager->id,
                        'purchase_plan_id' => null,
                        'pesan' => "Permintaan perubahan password baru dari akun {$user->name}. Tinjau dan setujui/tolak di Dashboard Manager.",
                        'sudah_dibaca' => false,
                    ]);
                }
            });
        }

        return response()->json([
            'message' => 'Permintaan perubahan password telah dikirim dan sedang menunggu persetujuan Manager.',
        ]);
    }

    /**
     * Step 2a: After Manager approval, user submits registered email to receive a single-use OTP.
     * Generic response prevents account/email enumeration.
     */
    public function sendEmailOtp(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255'],
        ]);

        $user = User::query()->where('name', $validated['name'])->first();

        if ($user !== null && strcasecmp($user->email, $validated['email']) === 0) {
            $resetRequest = PasswordResetRequest::query()
                ->where('user_id', $user->id)
                ->where('status', PasswordResetRequest::STATUS_APPROVED)
                ->latest('id')
                ->first();

            if ($resetRequest !== null && $resetRequest->isApprovalActive()) {
                $otp = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
                $resetRequest->email_otp_hash = Hash::make($otp);
                $resetRequest->email_otp_expires_at = now()->addMinutes(15);
                $resetRequest->appendAudit('EMAIL_OTP_SENT', $user->id, ['ip' => $request->ip()]);
                $resetRequest->save();

                Mail::raw(
                    "Kode OTP verifikasi pemulihan password akun {$user->name} Anda adalah: {$otp}\n\nKode ini berlaku selama 15 menit dan hanya dapat digunakan satu kali.",
                    function ($message) use ($user): void {
                        $message->to($user->email)
                            ->subject('Kode OTP Pemulihan Password FRS');
                    },
                );
            }
        }

        return response()->json([
            'message' => 'Jika permintaan Anda telah disetujui Manager dan email sesuai, kode OTP verifikasi telah dikirim ke email terdaftar.',
        ]);
    }

    /**
     * Step 2b: Verify the 6-digit email OTP and issue a single-use, time-limited reset token.
     */
    public function verifyEmailOtp(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255'],
            'otp' => ['required', 'digits:6'],
        ]);

        $user = User::query()->where('name', $validated['name'])->first();
        if ($user === null || strcasecmp($user->email, $validated['email']) !== 0) {
            return response()->json([
                'message' => 'Verifikasi gagal. Pastikan nama akun, email, dan kode OTP valid serta permintaan sudah disetujui Manager.',
            ], 422);
        }

        $resetRequest = PasswordResetRequest::query()
            ->where('user_id', $user->id)
            ->where('status', PasswordResetRequest::STATUS_APPROVED)
            ->latest('id')
            ->first();

        if ($resetRequest === null || ! $resetRequest->isApprovalActive() || ! $resetRequest->isOtpValid($validated['otp'])) {
            return response()->json([
                'message' => 'Kode OTP tidak valid, sudah kedaluwarsa, atau persetujuan Manager belum aktif/sudah habis.',
            ], 422);
        }

        $plainToken = Str::random(64);
        $resetRequest->email_verified_at = now();
        $resetRequest->email_otp_hash = null;
        $resetRequest->email_otp_expires_at = null;
        $resetRequest->reset_token_hash = hash('sha256', $plainToken);
        $resetRequest->reset_token_expires_at = now()->addMinutes(15);
        $resetRequest->appendAudit('EMAIL_OTP_VERIFIED', $user->id, ['ip' => $request->ip()]);
        $resetRequest->save();

        return response()->json([
            'verified' => true,
            'token' => $plainToken,
            'message' => 'Email berhasil diverifikasi. Silakan buat password baru Anda.',
        ]);
    }

    /**
     * Step 3: Complete password reset using the single-use verified token.
     */
    public function complete(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'token' => ['required', 'string', 'size:64'],
            'password' => ['required', 'string', 'confirmed', Password::defaults()],
        ]);

        $user = User::query()->where('name', $validated['name'])->first();
        if ($user === null) {
            return response()->json([
                'message' => 'Token pemulihan tidak valid atau sudah kedaluwarsa.',
            ], 422);
        }

        $completed = DB::transaction(function () use ($user, $validated, $request): bool {
            $resetRequest = PasswordResetRequest::query()
                ->where('user_id', $user->id)
                ->where('status', PasswordResetRequest::STATUS_APPROVED)
                ->lockForUpdate()
                ->latest('id')
                ->first();

            if ($resetRequest === null || ! $resetRequest->isResetTokenValid($validated['token'])) {
                return false;
            }

            $user->forceFill([
                'password' => $validated['password'],
                'remember_token' => Str::random(60),
            ])->save();

            $resetRequest->status = PasswordResetRequest::STATUS_COMPLETED;
            $resetRequest->completed_at = now();
            $resetRequest->reset_token_hash = null;
            $resetRequest->reset_token_expires_at = null;
            $resetRequest->appendAudit('PASSWORD_RESET_COMPLETED', $user->id, ['ip' => $request->ip()]);
            $resetRequest->save();

            return true;
        });

        if (! $completed) {
            return response()->json([
                'message' => 'Token pemulihan tidak valid, sudah digunakan, atau sudah kedaluwarsa.',
            ], 422);
        }

        return response()->json([
            'message' => 'Password berhasil diperbarui. Silakan login menggunakan nama akun dan password baru Anda.',
        ]);
    }

    /**
     * Manager API: List password reset requests.
     */
    public function index(Request $request): JsonResponse
    {
        if (! $request->user()?->hasRole(Role::MANAGER)) {
            return response()->json(['message' => 'Hanya Manager yang berwenang melihat permintaan perubahan password.'], 403);
        }

        $requests = PasswordResetRequest::query()
            ->with(['user:id,name,email,role', 'reviewer:id,name'])
            ->latest('id')
            ->limit(50)
            ->get()
            ->map(fn (PasswordResetRequest $item) => [
                'id' => $item->id,
                'user_id' => $item->user_id,
                'user_name' => $item->user?->name,
                'user_email' => $item->user?->email,
                'user_role' => $item->user?->role instanceof Role ? $item->user->role->value : (string) $item->user?->role,
                'status' => $item->status,
                'reviewer_name' => $item->reviewer?->name,
                'reviewed_at' => $item->reviewed_at?->toIso8601String(),
                'approval_expires_at' => $item->approval_expires_at?->toIso8601String(),
                'rejection_reason' => $item->rejection_reason,
                'created_at' => $item->created_at?->toIso8601String(),
                'is_self' => $item->user_id === $request->user()->id,
            ]);

        return response()->json(['data' => $requests]);
    }

    /**
     * Manager API: Approve a pending password reset request.
     */
    public function approve(Request $request, int $requestId): JsonResponse
    {
        $manager = $request->user();
        if (! $manager?->hasRole(Role::MANAGER)) {
            return response()->json(['message' => 'Hanya Manager yang berwenang menyetujui permintaan ini.'], 403);
        }

        $resetRequest = PasswordResetRequest::query()->findOrFail($requestId);

        if ($resetRequest->user_id === $manager->id) {
            return response()->json(['message' => 'Anda tidak dapat menyetujui permintaan perubahan password milik sendiri.'], 403);
        }

        if ($resetRequest->status !== PasswordResetRequest::STATUS_PENDING) {
            return response()->json(['message' => 'Permintaan ini sudah diproses sebelumnya.'], 422);
        }

        $resetRequest->status = PasswordResetRequest::STATUS_APPROVED;
        $resetRequest->reviewed_by = $manager->id;
        $resetRequest->reviewed_at = now();
        $resetRequest->approval_expires_at = now()->addMinutes(60);
        $resetRequest->appendAudit('APPROVED', $manager->id, [
            'approval_expires_at' => $resetRequest->approval_expires_at->toIso8601String(),
        ]);
        $resetRequest->save();

        return response()->json([
            'message' => 'Permintaan perubahan password disetujui. Pemohon dapat memverifikasi email dalam 60 menit.',
            'data' => [
                'id' => $resetRequest->id,
                'status' => $resetRequest->status,
                'approval_expires_at' => $resetRequest->approval_expires_at->toIso8601String(),
            ],
        ]);
    }

    /**
     * Manager API: Reject a pending password reset request.
     */
    public function reject(Request $request, int $requestId): JsonResponse
    {
        $manager = $request->user();
        if (! $manager?->hasRole(Role::MANAGER)) {
            return response()->json(['message' => 'Hanya Manager yang berwenang menolak permintaan ini.'], 403);
        }

        $validated = $request->validate([
            'reason' => ['nullable', 'string', 'max:500'],
        ]);

        $resetRequest = PasswordResetRequest::query()->findOrFail($requestId);

        if ($resetRequest->user_id === $manager->id) {
            return response()->json(['message' => 'Anda tidak dapat memproses permintaan perubahan password milik sendiri.'], 403);
        }

        if ($resetRequest->status !== PasswordResetRequest::STATUS_PENDING) {
            return response()->json(['message' => 'Permintaan ini sudah diproses sebelumnya.'], 422);
        }

        $resetRequest->status = PasswordResetRequest::STATUS_REJECTED;
        $resetRequest->reviewed_by = $manager->id;
        $resetRequest->reviewed_at = now();
        $resetRequest->rejection_reason = $validated['reason'] ?? 'Ditolak oleh Manager';
        $resetRequest->appendAudit('REJECTED', $manager->id, [
            'reason' => $resetRequest->rejection_reason,
        ]);
        $resetRequest->save();

        return response()->json([
            'message' => 'Permintaan perubahan password telah ditolak.',
            'data' => [
                'id' => $resetRequest->id,
                'status' => $resetRequest->status,
            ],
        ]);
    }
}
