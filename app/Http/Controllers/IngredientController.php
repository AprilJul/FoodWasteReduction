<?php

namespace App\Http\Controllers;

use App\Enums\Role;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class IngredientController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::KITCHEN_STAFF) || $request->user()->hasRole(Role::PURCHASING_STAFF) || $request->user()->hasRole(Role::MANAGER), 403);

        return response()->json(DB::table('ingredients')->orderBy('nama_bahan')->paginate(20));
    }

    public function store(Request $request): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::MANAGER), 403);
        $data = $request->validate([
            'ingredient_id' => ['required', 'string', 'size:6', 'regex:/^ING\d{3}$/', 'unique:ingredients,ingredient_id'],
            'nama_bahan' => ['required', 'string', 'max:100'], 'satuan' => ['required', 'string', 'max:30'],
            'umur_simpan_hari' => ['required', 'integer', 'min:1'], 'faktor_susut' => ['required', 'numeric', 'min:0'],
            'ukuran_kemasan' => ['nullable', 'numeric', 'gt:0'],
        ]);
        DB::table('ingredients')->insert($data + ['created_at' => now(), 'updated_at' => now()]);

        return response()->json(DB::table('ingredients')->where('ingredient_id', $data['ingredient_id'])->first(), 201);
    }

    public function update(Request $request, string $ingredientId): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::MANAGER), 403);
        $data = $request->validate([
            'nama_bahan' => ['sometimes', 'required', 'string', 'max:100'], 'satuan' => ['sometimes', 'required', 'string', 'max:30'],
            'umur_simpan_hari' => ['sometimes', 'required', 'integer', 'min:1'], 'faktor_susut' => ['sometimes', 'required', 'numeric', 'min:0'],
            'ukuran_kemasan' => ['sometimes', 'nullable', 'numeric', 'gt:0'],
        ]);
        $data['updated_at'] = now();
        $query = DB::table('ingredients')->where('ingredient_id', $ingredientId);
        abort_unless($query->exists(), 404);
        $query->update($data);

        return response()->json(DB::table('ingredients')->where('ingredient_id', $ingredientId)->first());
    }

    public function usableStock(Request $request, string $ingredientId): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::KITCHEN_STAFF) || $request->user()->hasRole(Role::PURCHASING_STAFF) || $request->user()->hasRole(Role::MANAGER), 403);
        $date = $request->date('tanggal_acuan')?->toDateString() ?? today()->toDateString();
        $ingredient = DB::table('ingredients')->where('ingredient_id', $ingredientId)->firstOrFail();
        $batches = DB::table('inventory_batches')->where('ingredient_id', $ingredientId)
            ->whereDate('tanggal_kedaluwarsa', '>=', $date)->orderBy('tanggal_kedaluwarsa')->orderBy('tanggal_masuk')->get();

        return response()->json(['ingredient_id' => $ingredientId, 'stok_layak_pakai' => (float) $batches->sum('jumlah_stok'),
            'satuan' => $ingredient->satuan, 'batches' => $batches]);
    }

    public function reduceFefo(Request $request, string $ingredientId): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::KITCHEN_STAFF), 403);
        $data = $request->validate(['jumlah' => ['required', 'numeric', 'gt:0']]);
        $result = DB::transaction(function () use ($ingredientId, $data) {
            $remaining = (float) $data['jumlah'];
            $batches = DB::table('inventory_batches')->where('ingredient_id', $ingredientId)
                ->whereDate('tanggal_kedaluwarsa', '>=', today())->orderBy('tanggal_kedaluwarsa')
                ->orderBy('tanggal_masuk')->lockForUpdate()->get();
            if ((float) $batches->sum('jumlah_stok') + 0.00001 < $remaining) {
                abort(422, 'Stok layak pakai tidak mencukupi.');
            }
            foreach ($batches as $batch) {
                $take = min($remaining, (float) $batch->jumlah_stok);
                if ($take > 0) {
                    DB::table('inventory_batches')->where('batch_id', $batch->batch_id)->decrement('jumlah_stok', $take);
                }
                $remaining -= $take;
                if ($remaining <= 0.00001) {
                    break;
                }
            }

            return DB::table('inventory_batches')->where('ingredient_id', $ingredientId)->orderBy('tanggal_kedaluwarsa')->get();
        });

        return response()->json(['batches' => $result]);
    }
}
