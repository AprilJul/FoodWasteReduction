<?php

namespace App\Http\Controllers;

use App\Enums\Role;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class NotificationController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $this->authorizeRoles($request, Role::PURCHASING_STAFF);

        $notifications = DB::table('user_notifications')->where('penerima_id', $request->user()->id)
            ->orderByDesc('created_at')->paginate(30);

        return response()->json($notifications);
    }

    public function markRead(Request $request, int $notificationId): JsonResponse
    {
        $this->authorizeRoles($request, Role::PURCHASING_STAFF);

        $notification = DB::table('user_notifications')->where('id', $notificationId)
            ->where('penerima_id', $request->user()->id)->first();
        abort_unless($notification !== null, 404);
        if (! $notification->sudah_dibaca) {
            DB::table('user_notifications')->where('id', $notificationId)->update(['sudah_dibaca' => true, 'updated_at' => now()]);
        }

        return response()->json(DB::table('user_notifications')->where('id', $notificationId)->first());
    }
}
