<?php

namespace App\Http\Controllers;

use App\Enums\Role;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class WasteRecordController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::KITCHEN_STAFF) || $request->user()->hasRole(Role::MANAGER), 403);

        return response()->json(DB::table('waste_records')->join('ingredients', 'ingredients.ingredient_id', '=', 'waste_records.ingredient_id')
            ->orderByDesc('tanggal')->paginate(30, ['waste_records.*', 'ingredients.nama_bahan', 'ingredients.satuan']));
    }

    public function record(Request $request): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::KITCHEN_STAFF) || $request->user()->hasRole(Role::MANAGER), 403);
        $data = $request->validate([
            'waste_id' => ['required', 'string', 'size:16', 'regex:/^WST\d{13}$/', 'unique:waste_records,waste_id'],
            'batch_id' => ['required', 'exists:inventory_batches,batch_id'], 'tanggal' => ['required', 'date'],
            'jumlah_terbuang' => ['required', 'numeric', 'gt:0'], 'alasan' => ['required', 'string', 'max:255'],
        ]);

        $waste = DB::transaction(function () use ($data, $request) {
            $batch = DB::table('inventory_batches')->where('batch_id', $data['batch_id'])->lockForUpdate()->firstOrFail();
            if ((float) $batch->jumlah_stok < (float) $data['jumlah_terbuang']) {
                throw ValidationException::withMessages(['jumlah_terbuang' => 'Jumlah limbah melebihi stok batch.']);
            }
            DB::table('inventory_batches')->where('batch_id', $batch->batch_id)->decrement('jumlah_stok', $data['jumlah_terbuang']);
            DB::table('waste_records')->insert($data + [
                'ingredient_id' => $batch->ingredient_id, 'recorded_by' => $request->user()->id,
                'created_at' => now(), 'updated_at' => now(),
            ]);

            return DB::table('waste_records')->where('waste_id', $data['waste_id'])->first();
        });

        return response()->json($waste, 201);
    }
}
