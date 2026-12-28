<?php

namespace App\Http\Controllers;

use App\Enums\Role;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class PurchaseScheduleController extends Controller
{
    /** @var array<string, int> */
    private const array CYCLE_LENGTH_DAYS = [
        'MINGGU' => 3,
        'RABU' => 2,
        'JUMAT' => 2,
    ];

    public function index(Request $request): JsonResponse
    {
        $this->authorizeRoles($request, Role::PURCHASING_STAFF, Role::MANAGER);

        return response()->json(DB::table('purchase_schedules')->orderBy('hari_pembelian')->get());
    }

    public function store(Request $request): JsonResponse
    {
        $this->authorizeRoles($request, Role::MANAGER);
        $data = $request->validate([
            'hari_pembelian' => ['required', 'in:MINGGU,RABU,JUMAT'], 'aktif' => ['sometimes', 'boolean'],
        ]);
        $scheduleId = DB::table('purchase_schedules')->insertGetId($data + [
            'panjang_siklus_hari' => self::CYCLE_LENGTH_DAYS[$data['hari_pembelian']], 'aktif' => $data['aktif'] ?? true,
            'managed_by' => $request->user()->id, 'created_at' => now(), 'updated_at' => now(),
        ], 'schedule_id');

        return response()->json(DB::table('purchase_schedules')->where('schedule_id', $scheduleId)->first(), 201);
    }

    public function update(Request $request, int $scheduleId): JsonResponse
    {
        $this->authorizeRoles($request, Role::MANAGER);
        $data = $request->validate(['hari_pembelian' => ['sometimes', 'required', 'in:MINGGU,RABU,JUMAT'], 'aktif' => ['sometimes', 'boolean']]);
        if (isset($data['hari_pembelian'])) {
            $data['panjang_siklus_hari'] = self::CYCLE_LENGTH_DAYS[$data['hari_pembelian']];
        }
        abort_unless(DB::table('purchase_schedules')->where('schedule_id', $scheduleId)->exists(), 404);
        $data['managed_by'] = $request->user()->id;
        $data['updated_at'] = now();
        DB::table('purchase_schedules')->where('schedule_id', $scheduleId)->update($data);

        return response()->json(DB::table('purchase_schedules')->where('schedule_id', $scheduleId)->first());
    }

    public function destroy(Request $request, int $scheduleId): JsonResponse
    {
        $this->authorizeRoles($request, Role::MANAGER);
        abort_unless(DB::table('purchase_schedules')->where('schedule_id', $scheduleId)->delete() > 0, 404);

        return response()->json(status: 204);
    }
}
