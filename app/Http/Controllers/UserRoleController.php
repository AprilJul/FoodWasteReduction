<?php

namespace App\Http\Controllers;

use App\Enums\Role;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class UserRoleController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::MANAGER), 403);

        return response()->json(DB::table('users')->orderBy('name')->get(['id', 'name', 'email', 'role']));
    }

    public function update(Request $request, int $userId): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::MANAGER), 403);
        $data = $request->validate(['role' => ['required', 'in:KASIR,KITCHEN_STAFF,PURCHASING_STAFF,MANAGER']]);
        abort_unless(DB::table('users')->where('id', $userId)->exists(), 404);
        DB::table('users')->where('id', $userId)->update(['role' => $data['role'], 'updated_at' => now()]);

        return response()->json(DB::table('users')->where('id', $userId)->first(['id', 'name', 'email', 'role']));
    }
}
