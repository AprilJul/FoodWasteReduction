<?php

namespace App\Http\Controllers;

use App\Enums\Role;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class PurchaseScheduleController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::PURCHASING_STAFF) || $request->user()->hasRole(Role::MANAGER), 403);

        return response()->json(DB::table('purchase_schedules')->orderBy('hari_pembelian')->get());
    }

    public function store(Request $request): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::MANAGER), 403);
        $data = $request->validate([
            'hari_pembelian' => ['required', 'in:MINGGU,RABU,JUMAT'], 'aktif' => ['sometimes', 'boolean'],
        ]);
        $cycles = ['MINGGU' => 3, 'RABU' => 2, 'JUMAT' => 2];
        $scheduleId = DB::table('purchase_schedules')->insertGetId($data + [
            'panjang_siklus_hari' => $cycles[$data['hari_pembelian']], 'aktif' => $data['aktif'] ?? true,
            'managed_by' => $request->user()->id, 'created_at' => now(), 'updated_at' => now(),
        ], 'schedule_id');

        return response()->json(DB::table('purchase_schedules')->where('schedule_id', $scheduleId)->first(), 201);
    }

    public function update(Request $request, int $scheduleId): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::MANAGER), 403);
        $data = $request->validate(['hari_pembelian' => ['sometimes', 'required', 'in:MINGGU,RABU,JUMAT'], 'aktif' => ['sometimes', 'boolean']]);
        if (isset($data['hari_pembelian'])) {
            $data['panjang_siklus_hari'] = ['MINGGU' => 3, 'RABU' => 2, 'JUMAT' => 2][$data['hari_pembelian']];
        }
        abort_unless(DB::table('purchase_schedules')->where('schedule_id', $scheduleId)->exists(), 404);
        $data['managed_by'] = $request->user()->id;
        $data['updated_at'] = now();
        DB::table('purchase_schedules')->where('schedule_id', $scheduleId)->update($data);

        return response()->json(DB::table('purchase_schedules')->where('schedule_id', $scheduleId)->first());
    }

    public function destroy(Request $request, int $scheduleId): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::MANAGER), 403);
        abort_unless(DB::table('purchase_schedules')->where('schedule_id', $scheduleId)->delete() > 0, 404);

        return response()->json(status: 204);
    }
}
