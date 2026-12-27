<?php

namespace App\Http\Controllers;

use App\Enums\Role;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class InventoryBatchController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::KITCHEN_STAFF) || $request->user()->hasRole(Role::PURCHASING_STAFF) || $request->user()->hasRole(Role::MANAGER), 403);

        return response()->json(DB::table('inventory_batches')->join('ingredients', 'ingredients.ingredient_id', '=', 'inventory_batches.ingredient_id')
            ->orderBy('tanggal_kedaluwarsa')->paginate(30, ['inventory_batches.*', 'ingredients.nama_bahan', 'ingredients.satuan']));
    }

    public function store(Request $request): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::PURCHASING_STAFF), 403);
        $data = $request->validate([
            'batch_id' => ['required', 'string', 'size:16', 'regex:/^IBT\d{13}$/', 'unique:inventory_batches,batch_id'],
            'ingredient_id' => ['required', 'exists:ingredients,ingredient_id'], 'jumlah_stok' => ['required', 'numeric', 'gt:0'],
            'tanggal_masuk' => ['required', 'date'], 'tanggal_kedaluwarsa' => ['required', 'date', 'after_or_equal:tanggal_masuk'],
        ]);
        DB::table('inventory_batches')->insert($data + ['recorded_by' => $request->user()->id, 'created_at' => now(), 'updated_at' => now()]);

        return response()->json(DB::table('inventory_batches')->where('batch_id', $data['batch_id'])->first(), 201);
    }

    public function usable(Request $request, string $batchId): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::KITCHEN_STAFF) || $request->user()->hasRole(Role::PURCHASING_STAFF) || $request->user()->hasRole(Role::MANAGER), 403);
        $batch = DB::table('inventory_batches')->where('batch_id', $batchId)->firstOrFail();
        $usable = $batch->tanggal_kedaluwarsa >= today()->toDateString();

        return response()->json(['batch' => $batch, 'layak_pakai' => $usable]);
    }
}
