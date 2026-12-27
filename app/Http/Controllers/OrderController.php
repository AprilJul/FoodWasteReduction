<?php

namespace App\Http\Controllers;

use App\Enums\Role;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class OrderController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::KASIR) || $request->user()->hasRole(Role::KITCHEN_STAFF) || $request->user()->hasRole(Role::MANAGER), 403);

        return response()->json(DB::table('orders')->orderByDesc('tanggal_waktu')->paginate(20));
    }

    public function store(Request $request): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::KASIR), 403);
        $data = $request->validate([
            'order_id' => ['required', 'string', 'size:16', 'unique:orders,order_id', 'regex:/^ORD\d{13}$/'],
            'tanggal_waktu' => ['required', 'date'],
            'details' => ['required', 'array', 'min:1'],
            'details.*.order_detail_id' => ['required', 'string', 'size:16', 'distinct', 'unique:order_details,order_detail_id', 'regex:/^ODT\d{13}$/'],
            'details.*.menu_id' => ['required', 'exists:menus,menu_id'],
            'details.*.jumlah_porsi' => ['required', 'integer', 'min:1'],
        ]);
        foreach ($data['details'] as $detail) {
            $menu = DB::table('menus')->where('menu_id', $detail['menu_id'])->first();
            if (! $menu || ! $menu->status_aktif) {
                throw ValidationException::withMessages(['details' => 'Semua menu pesanan harus aktif.']);
            }
            if (! DB::table('recipe_details')->where('menu_id', $detail['menu_id'])->exists()) {
                throw ValidationException::withMessages(['details' => "Menu {$menu->nama_menu} belum memiliki resep."]);
            }
        }

        $order = DB::transaction(function () use ($data, $request) {
            DB::table('orders')->insert([
                'order_id' => $data['order_id'], 'tanggal_waktu' => $data['tanggal_waktu'],
                'status_pesanan' => 'MENUNGGU', 'created_by' => $request->user()->id,
                'created_at' => now(), 'updated_at' => now(),
            ]);
            foreach ($data['details'] as $detail) {
                DB::table('order_details')->insert($detail + [
                    'order_id' => $data['order_id'], 'created_at' => now(), 'updated_at' => now(),
                ]);
            }

            return DB::table('orders')->where('order_id', $data['order_id'])->first();
        });

        return response()->json($order, 201);
    }

    public function show(Request $request, string $orderId): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::KASIR) || $request->user()->hasRole(Role::KITCHEN_STAFF) || $request->user()->hasRole(Role::MANAGER), 403);
        $order = DB::table('orders')->where('order_id', $orderId)->firstOrFail();
        $order->details = DB::table('order_details')->join('menus', 'menus.menu_id', '=', 'order_details.menu_id')
            ->where('order_id', $orderId)->get(['order_details.*', 'menus.nama_menu']);

        return response()->json($order);
    }

    public function availability(Request $request, string $orderId): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::KASIR) || $request->user()->hasRole(Role::KITCHEN_STAFF), 403);
        $order = DB::table('orders')->where('order_id', $orderId)->firstOrFail();
        $required = $this->requiredIngredients($orderId);
        if ($required === []) {
            throw ValidationException::withMessages(['recipe' => 'Pesanan belum memiliki resep bahan baku.']);
        }
        $shortages = [];

        foreach ($required as $ingredientId => $quantity) {
            $ingredient = DB::table('ingredients')->where('ingredient_id', $ingredientId)->first();
            $stock = DB::table('inventory_batches')->where('ingredient_id', $ingredientId)
                ->whereDate('tanggal_kedaluwarsa', '>=', $order->tanggal_waktu)
                ->sum('jumlah_stok');
            if ((float) $stock + 0.00001 < $quantity) {
                $shortages[] = ['ingredient_id' => $ingredientId, 'nama_bahan' => $ingredient->nama_bahan,
                    'dibutuhkan' => $quantity, 'tersedia' => (float) $stock, 'satuan' => $ingredient->satuan];
            }
        }

        return response()->json(['available' => $shortages === [], 'shortages' => $shortages]);
    }

    public function process(Request $request, string $orderId): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::KITCHEN_STAFF), 403);
        $result = DB::transaction(function () use ($orderId) {
            $order = DB::table('orders')->where('order_id', $orderId)->lockForUpdate()->firstOrFail();
            if ($order->status_pesanan !== 'MENUNGGU') {
                throw ValidationException::withMessages(['status' => 'Hanya pesanan berstatus menunggu yang dapat diproses.']);
            }

            $requirements = $this->requiredIngredients($orderId);
            if ($requirements === []) {
                throw ValidationException::withMessages(['recipe' => 'Pesanan belum memiliki resep bahan baku.']);
            }
            foreach ($requirements as $ingredientId => $needed) {
                $batches = DB::table('inventory_batches')->where('ingredient_id', $ingredientId)
                    ->whereDate('tanggal_kedaluwarsa', '>=', $order->tanggal_waktu)
                    ->orderBy('tanggal_kedaluwarsa')->orderBy('tanggal_masuk')->lockForUpdate()->get();
                $available = (float) $batches->sum('jumlah_stok');
                if ($available + 0.00001 < $needed) {
                    throw ValidationException::withMessages(['inventory' => "Stok bahan {$ingredientId} tidak mencukupi."]);
                }

                foreach ($batches as $batch) {
                    $used = min($needed, (float) $batch->jumlah_stok);
                    if ($used > 0) {
                        DB::table('inventory_batches')->where('batch_id', $batch->batch_id)->decrement('jumlah_stok', $used);
                        $needed -= $used;
                    }
                    if ($needed <= 0.00001) {
                        break;
                    }
                }
            }

            DB::table('orders')->where('order_id', $orderId)->update(['status_pesanan' => 'DIPROSES', 'updated_at' => now()]);

            return DB::table('orders')->where('order_id', $orderId)->first();
        });

        return response()->json($result);
    }

    public function complete(Request $request, string $orderId): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::KITCHEN_STAFF), 403);
        $updated = DB::table('orders')->where('order_id', $orderId)->where('status_pesanan', 'DIPROSES')
            ->update(['status_pesanan' => 'SELESAI', 'updated_at' => now()]);
        abort_unless($updated > 0, 422, 'Hanya pesanan yang sedang diproses yang dapat diselesaikan.');

        return response()->json(DB::table('orders')->where('order_id', $orderId)->first());
    }

    public function cancel(Request $request, string $orderId): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::KASIR), 403);
        $updated = DB::table('orders')->where('order_id', $orderId)->where('status_pesanan', 'MENUNGGU')
            ->update(['status_pesanan' => 'BATAL', 'updated_at' => now()]);
        abort_unless($updated > 0, 422, 'Pesanan hanya dapat dibatalkan sebelum bahan dikeluarkan dari stok.');

        return response()->json(DB::table('orders')->where('order_id', $orderId)->first());
    }

    /** @return array<string, float> */
    private function requiredIngredients(string $orderId): array
    {
        $rows = DB::table('order_details')
            ->join('recipe_details', 'recipe_details.menu_id', '=', 'order_details.menu_id')
            ->join('ingredients', 'ingredients.ingredient_id', '=', 'recipe_details.ingredient_id')
            ->where('order_details.order_id', $orderId)
            ->select('recipe_details.ingredient_id')
            ->selectRaw('SUM(recipe_details.jumlah_per_porsi * (1 + ingredients.faktor_susut) * order_details.jumlah_porsi) AS required_quantity')
            ->groupBy('recipe_details.ingredient_id')->get();

        return $rows->mapWithKeys(fn ($row) => [$row->ingredient_id => (float) $row->required_quantity])->all();
    }
}
