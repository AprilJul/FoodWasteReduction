<?php

namespace App\Http\Controllers;

use App\Enums\Role;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class SpecialDayController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::MANAGER), 403);

        return response()->json(DB::table('special_days')->orderBy('tanggal')->paginate(30));
    }

    public function store(Request $request): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::MANAGER), 403);
        $data = $request->validate(['tanggal' => ['required', 'date', 'unique:special_days,tanggal'], 'keterangan' => ['required', 'string', 'max:255']]);
        $id = DB::table('special_days')->insertGetId($data + ['created_at' => now(), 'updated_at' => now()]);

        return response()->json(DB::table('special_days')->where('id', $id)->first(), 201);
    }

    public function isSpecialDay(Request $request, string $date): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::MANAGER), 403);
        $specialDay = DB::table('special_days')->whereDate('tanggal', $date)->first();

        return response()->json(['tanggal' => $date, 'is_special_day' => $specialDay !== null, 'keterangan' => $specialDay?->keterangan]);
    }
}
