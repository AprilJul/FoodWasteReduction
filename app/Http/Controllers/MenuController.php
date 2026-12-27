<?php

namespace App\Http\Controllers;

use App\Enums\Role;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class MenuController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::MANAGER) || $request->user()->hasRole(Role::KASIR), 403);

        return response()->json(DB::table('menus')->orderBy('nama_menu')->paginate(20));
    }

    public function store(Request $request): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::MANAGER), 403);
        $data = $request->validate([
            'menu_id' => ['required', 'string', 'size:16', 'regex:/^MNU\d{13}$/', 'unique:menus,menu_id'],
            'nama_menu' => ['required', 'string', 'max:100'], 'harga_jual' => ['required', 'numeric', 'min:0'],
            'status_aktif' => ['sometimes', 'boolean'],
        ]);
        DB::table('menus')->insert($data + ['status_aktif' => $data['status_aktif'] ?? true, 'created_at' => now(), 'updated_at' => now()]);

        return response()->json(DB::table('menus')->where('menu_id', $data['menu_id'])->first(), 201);
    }

    public function update(Request $request, string $menuId): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::MANAGER), 403);
        $data = $request->validate([
            'nama_menu' => ['sometimes', 'required', 'string', 'max:100'],
            'harga_jual' => ['sometimes', 'required', 'numeric', 'min:0'], 'status_aktif' => ['sometimes', 'boolean'],
        ]);
        abort_unless($data !== [], 422, 'Tidak ada perubahan yang dikirim.');
        $data['updated_at'] = now();
        abort_unless(DB::table('menus')->where('menu_id', $menuId)->exists(), 404);
        DB::table('menus')->where('menu_id', $menuId)->update($data);

        return response()->json(DB::table('menus')->where('menu_id', $menuId)->first());
    }

    public function destroy(Request $request, string $menuId): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::MANAGER), 403);
        $deleted = DB::table('menus')->where('menu_id', $menuId)->delete();
        abort_unless($deleted > 0, 404);

        return response()->json(status: 204);
    }

    public function recipes(Request $request, string $menuId): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::MANAGER) || $request->user()->hasRole(Role::KITCHEN_STAFF), 403);
        abort_unless(DB::table('menus')->where('menu_id', $menuId)->exists(), 404);

        return response()->json(DB::table('recipe_details')->join('ingredients', 'ingredients.ingredient_id', '=', 'recipe_details.ingredient_id')
            ->where('menu_id', $menuId)->get(['recipe_details.*', 'ingredients.nama_bahan', 'ingredients.satuan']));
    }

    public function addRecipe(Request $request, string $menuId): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::MANAGER), 403);
        abort_unless(DB::table('menus')->where('menu_id', $menuId)->exists(), 404);
        $data = $request->validate([
            'recipe_detail_id' => ['required', 'string', 'size:6', 'regex:/^RCD\d{3}$/', 'unique:recipe_details,recipe_detail_id'],
            'ingredient_id' => ['required', 'exists:ingredients,ingredient_id', 'unique:recipe_details,ingredient_id,NULL,recipe_detail_id,menu_id,'.$menuId],
            'jumlah_per_porsi' => ['required', 'numeric', 'gt:0'],
        ]);
        DB::table('recipe_details')->insert($data + ['menu_id' => $menuId, 'created_at' => now(), 'updated_at' => now()]);

        return response()->json(DB::table('recipe_details')->where('recipe_detail_id', $data['recipe_detail_id'])->first(), 201);
    }

    public function isActive(Request $request, string $menuId): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::MANAGER) || $request->user()->hasRole(Role::KASIR), 403);
        $menu = DB::table('menus')->where('menu_id', $menuId)->firstOrFail();

        return response()->json(['menu_id' => $menuId, 'active' => (bool) $menu->status_aktif]);
    }
}
