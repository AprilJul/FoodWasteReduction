<?php

namespace App\Http\Controllers;

use App\Enums\Role;
use App\Http\Requests\Users\UpdateUserRoleRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class UserRoleController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $this->authorizeRoles($request, Role::MANAGER);

        return response()->json(DB::table('users')->orderBy('name')->get(['id', 'name', 'email', 'role']));
    }

    public function update(UpdateUserRoleRequest $request, int $userId): JsonResponse
    {
        $this->authorizeRoles($request, Role::MANAGER);
        $data = $request->validated();

        $target = DB::table('users')->where('id', $userId)->first(['id', 'role']);
        abort_unless($target !== null, 404);

        if ($userId === $request->user()->id && $data['role'] !== Role::MANAGER->value) {
            return response()->json([
                'message' => 'Anda tidak dapat menurunkan role akun Manager milik sendiri.',
            ], 422);
        }

        if ($target->role === Role::MANAGER->value && $data['role'] !== Role::MANAGER->value) {
            $managerCount = DB::table('users')->where('role', Role::MANAGER->value)->count();
            if ($managerCount <= 1) {
                return response()->json([
                    'message' => 'Tidak dapat menurunkan role satu-satunya Manager aktif di sistem.',
                ], 422);
            }
        }

        DB::table('users')->where('id', $userId)->update(['role' => $data['role'], 'updated_at' => now()]);

        return response()->json(DB::table('users')->where('id', $userId)->first(['id', 'name', 'email', 'role']));
    }
}
