<?php

namespace App\Http\Controllers;

use App\Enums\Role;
use App\Http\Requests\Ingredients\ReduceFefoStockRequest;
use App\Http\Requests\Ingredients\StoreIngredientRequest;
use App\Http\Requests\Ingredients\UpdateIngredientRequest;
use App\Models\Ingredient;
use DomainException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class IngredientController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $this->authorizeRoles($request, Role::KITCHEN_STAFF, Role::PURCHASING_STAFF, Role::MANAGER);

        return response()->json(DB::table('ingredients')->orderBy('nama_bahan')->paginate(20));
    }

    public function store(StoreIngredientRequest $request): JsonResponse
    {
        $this->authorizeRoles($request, Role::MANAGER);
        $data = $request->validated();
        DB::table('ingredients')->insert($data + ['created_at' => now(), 'updated_at' => now()]);

        return response()->json(DB::table('ingredients')->where('ingredient_id', $data['ingredient_id'])->first(), 201);
    }

    public function update(UpdateIngredientRequest $request, string $ingredientId): JsonResponse
    {
        $this->authorizeRoles($request, Role::MANAGER);
        $data = $request->validated();
        $data['updated_at'] = now();
        $query = DB::table('ingredients')->where('ingredient_id', $ingredientId);
        abort_unless($query->exists(), 404);
        $query->update($data);

        return response()->json(DB::table('ingredients')->where('ingredient_id', $ingredientId)->first());
    }

    public function destroy(Request $request, string $ingredientId): JsonResponse
    {
        $this->authorizeRoles($request, Role::MANAGER);
        $query = DB::table('ingredients')->where('ingredient_id', $ingredientId);
        abort_unless($query->exists(), 404, 'Bahan baku tidak ditemukan.');

        $inUseTables = [
            'recipe_details' => 'resep menu',
            'inventory_batches' => 'batch inventori',
            'purchase_details' => 'riwayat pembelian',
            'purchase_recommendations' => 'rekomendasi pembelian',
            'waste_records' => 'catatan food waste',
        ];

        foreach ($inUseTables as $table => $label) {
            if (DB::table($table)->where('ingredient_id', $ingredientId)->exists()) {
                throw ValidationException::withMessages([
                    'ingredient_id' => "Bahan baku tidak dapat dihapus karena masih digunakan pada {$label}.",
                ]);
            }
        }

        $query->delete();

        return response()->json(['deleted' => true, 'ingredient_id' => $ingredientId]);
    }

    public function usableStock(Request $request, string $ingredientId): JsonResponse
    {
        $this->authorizeRoles($request, Role::KITCHEN_STAFF, Role::PURCHASING_STAFF, Role::MANAGER);
        $date = $request->date('tanggal_acuan')?->toDateString() ?? today()->toDateString();
        $ingredient = Ingredient::query()->findOrFail($ingredientId);
        $batches = $ingredient->getBatchFefo($date);

        return response()->json([
            'ingredient_id' => $ingredientId,
            'stok_layak_pakai' => $ingredient->hitungStokLayakPakai($date),
            'satuan' => $ingredient->satuan,
            'batches' => $batches,
        ]);
    }

    public function reduceFefo(ReduceFefoStockRequest $request, string $ingredientId): JsonResponse
    {
        $this->authorizeRoles($request, Role::KITCHEN_STAFF);
        $data = $request->validated();
        $ingredient = Ingredient::query()->findOrFail($ingredientId);

        try {
            $ingredient->kurangiStokFefo((float) $data['jumlah'], today());
        } catch (DomainException $e) {
            abort(422, $e->getMessage());
        }

        return response()->json([
            'batches' => $ingredient->daftarBatch()->orderBy('tanggal_kedaluwarsa')->get(),
        ]);
    }
}
