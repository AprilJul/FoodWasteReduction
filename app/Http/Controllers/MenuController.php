<?php

namespace App\Http\Controllers;

use App\Enums\Role;
use App\Http\Requests\Menus\AddMenuRecipeRequest;
use App\Http\Requests\Menus\StoreMenuRequest;
use App\Http\Requests\Menus\UpdateMenuRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class MenuController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $this->authorizeRoles($request, Role::MANAGER, Role::KASIR);

        return response()->json(DB::table('menus')->orderBy('nama_menu')->paginate(20));
    }

    public function store(StoreMenuRequest $request): JsonResponse
    {
        $this->authorizeRoles($request, Role::MANAGER);
        $data = $request->validated();
        DB::table('menus')->insert($data + ['status_aktif' => $data['status_aktif'] ?? true, 'created_at' => now(), 'updated_at' => now()]);

        return response()->json(DB::table('menus')->where('menu_id', $data['menu_id'])->first(), 201);
    }

    public function update(UpdateMenuRequest $request, string $menuId): JsonResponse
    {
        $this->authorizeRoles($request, Role::MANAGER);
        $data = $request->validated();
        abort_unless($data !== [], 422, 'Tidak ada perubahan yang dikirim.');
        $data['updated_at'] = now();
        abort_unless(DB::table('menus')->where('menu_id', $menuId)->exists(), 404);
        DB::table('menus')->where('menu_id', $menuId)->update($data);

        return response()->json(DB::table('menus')->where('menu_id', $menuId)->first());
    }

    public function destroy(Request $request, string $menuId): JsonResponse
    {
        $this->authorizeRoles($request, Role::MANAGER);
        abort_unless(DB::table('menus')->where('menu_id', $menuId)->exists(), 404);

        if (DB::table('order_details')->where('menu_id', $menuId)->exists()) {
            return response()->json([
                'message' => 'Menu tidak dapat dihapus karena sudah digunakan pada riwayat pesanan. Nonaktifkan menu sebagai gantinya.',
            ], 422);
        }

        DB::table('menus')->where('menu_id', $menuId)->delete();

        return response()->json(status: 204);
    }

    public function recipes(Request $request, string $menuId): JsonResponse
    {
        $this->authorizeRoles($request, Role::MANAGER, Role::KITCHEN_STAFF);
        abort_unless(DB::table('menus')->where('menu_id', $menuId)->exists(), 404);

        return response()->json(DB::table('recipe_details')->join('ingredients', 'ingredients.ingredient_id', '=', 'recipe_details.ingredient_id')
            ->where('menu_id', $menuId)->get(['recipe_details.*', 'ingredients.nama_bahan', 'ingredients.satuan']));
    }

    public function addRecipe(AddMenuRecipeRequest $request, string $menuId): JsonResponse
    {
        $this->authorizeRoles($request, Role::MANAGER);
        abort_unless(DB::table('menus')->where('menu_id', $menuId)->exists(), 404);
        $data = $request->validated();

        $duplicate = DB::table('recipe_details')
            ->where('menu_id', $menuId)
            ->where('ingredient_id', $data['ingredient_id'])
            ->exists();

        if ($duplicate) {
            throw ValidationException::withMessages([
                'ingredient_id' => 'Bahan baku ini sudah terdaftar dalam resep menu ini. Ubah jumlahnya langsung pada daftar resep.',
            ]);
        }

        $record = DB::transaction(function () use ($data, $menuId) {
            DB::table('recipe_details')->insert($data + [
                'menu_id' => $menuId,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            return DB::table('recipe_details')
                ->join('ingredients', 'ingredients.ingredient_id', '=', 'recipe_details.ingredient_id')
                ->where('recipe_details.recipe_detail_id', $data['recipe_detail_id'])
                ->first(['recipe_details.*', 'ingredients.nama_bahan', 'ingredients.satuan']);
        });

        return response()->json($record, 201);
    }

    public function updateRecipe(Request $request, string $menuId, string $recipeDetailId): JsonResponse
    {
        $this->authorizeRoles($request, Role::MANAGER);
        $data = $request->validate([
            'jumlah_per_porsi' => ['required', 'numeric', 'gt:0'],
        ]);

        $updated = DB::transaction(function () use ($data, $menuId, $recipeDetailId) {
            $exists = DB::table('recipe_details')
                ->where('menu_id', $menuId)
                ->where('recipe_detail_id', $recipeDetailId)
                ->exists();

            abort_unless($exists, 404, 'Rincian resep tidak ditemukan.');

            DB::table('recipe_details')
                ->where('menu_id', $menuId)
                ->where('recipe_detail_id', $recipeDetailId)
                ->update([
                    'jumlah_per_porsi' => $data['jumlah_per_porsi'],
                    'updated_at' => now(),
                ]);

            return DB::table('recipe_details')
                ->join('ingredients', 'ingredients.ingredient_id', '=', 'recipe_details.ingredient_id')
                ->where('recipe_details.recipe_detail_id', $recipeDetailId)
                ->first(['recipe_details.*', 'ingredients.nama_bahan', 'ingredients.satuan']);
        });

        return response()->json($updated);
    }

    public function deleteRecipe(Request $request, string $menuId, string $recipeDetailId): JsonResponse
    {
        $this->authorizeRoles($request, Role::MANAGER);

        DB::transaction(function () use ($menuId, $recipeDetailId): void {
            $exists = DB::table('recipe_details')
                ->where('menu_id', $menuId)
                ->where('recipe_detail_id', $recipeDetailId)
                ->lockForUpdate()
                ->exists();

            abort_unless($exists, 404, 'Rincian resep tidak ditemukan.');

            $recipeCount = DB::table('recipe_details')
                ->where('menu_id', $menuId)
                ->count();

            if ($recipeCount <= 1) {
                $hasPendingOrders = DB::table('order_details')
                    ->join('orders', 'orders.order_id', '=', 'order_details.order_id')
                    ->where('order_details.menu_id', $menuId)
                    ->where('orders.status_pesanan', 'MENUNGGU')
                    ->exists();

                if ($hasPendingOrders) {
                    throw ValidationException::withMessages([
                        'recipe' => 'Bahan resep terakhir tidak dapat dihapus selama masih ada pesanan menunggu untuk menu ini.',
                    ]);
                }
            }

            DB::table('recipe_details')
                ->where('menu_id', $menuId)
                ->where('recipe_detail_id', $recipeDetailId)
                ->delete();
        });

        return response()->json(status: 204);
    }

    public function isActive(Request $request, string $menuId): JsonResponse
    {
        $this->authorizeRoles($request, Role::MANAGER, Role::KASIR);
        $menu = DB::table('menus')->where('menu_id', $menuId)->firstOrFail();

        return response()->json(['menu_id' => $menuId, 'active' => (bool) $menu->status_aktif]);
    }
}
