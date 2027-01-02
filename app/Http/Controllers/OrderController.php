<?php

namespace App\Http\Controllers;

use App\Enums\Role;
use App\Http\Requests\Orders\StoreOrderRequest;
use App\Models\Order;
use DomainException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class OrderController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $this->authorizeRoles($request, Role::KASIR, Role::KITCHEN_STAFF, Role::MANAGER);

        $query = DB::table('orders')->orderByDesc('tanggal_waktu');

        $status = $request->string('status')->trim()->upper()->toString();
        if ($status !== '' && $status !== 'SEMUA') {
            $query->where('status_pesanan', $status);
        }

        $search = $request->string('search')->trim()->toString();
        if ($search !== '') {
            $query->where('order_id', 'ilike', "%{$search}%");
        }

        return response()->json($query->paginate(20));
    }

    public function store(StoreOrderRequest $request): JsonResponse
    {
        $this->authorizeRoles($request, Role::KASIR);
        $data = $request->validated();
        foreach ($data['details'] as $detail) {
            $menu = DB::table('menus')->where('menu_id', $detail['menu_id'])->first();
            if (! $menu || ! $menu->status_aktif) {
                throw ValidationException::withMessages(['details' => 'Semua menu pesanan harus aktif.']);
            }
            if (! DB::table('recipe_details')->where('menu_id', $detail['menu_id'])->exists()) {
                throw ValidationException::withMessages(['details' => "Menu {$menu->nama_menu} belum memiliki resep."]);
            }
        }

        $shortages = [];

        try {
            $order = DB::transaction(function () use ($data, $request, &$shortages) {
                $menuIds = array_values(array_unique(array_column($data['details'], 'menu_id')));
                $ingredientIds = DB::table('recipe_details')
                    ->whereIn('menu_id', $menuIds)
                    ->pluck('ingredient_id')
                    ->unique()
                    ->values()
                    ->all();

                if ($ingredientIds !== []) {
                    DB::table('ingredients')
                        ->whereIn('ingredient_id', $ingredientIds)
                        ->orderBy('ingredient_id')
                        ->lockForUpdate()
                        ->get();
                }

                $createdOrder = Order::query()->create([
                    'order_id' => $data['order_id'],
                    'tanggal_waktu' => $data['tanggal_waktu'],
                    'status_pesanan' => 'MENUNGGU',
                    'created_by' => $request->user()->id,
                ]);

                foreach ($data['details'] as $detail) {
                    $createdOrder->daftarDetail()->create($detail);
                }

                $shortages = $createdOrder->cekKekuranganBahan();
                if ($shortages !== []) {
                    throw new DomainException($this->formatShortageMessage($shortages));
                }

                return $createdOrder;
            });
        } catch (DomainException $e) {
            return response()->json([
                'message' => $e->getMessage(),
                'errors' => ['details' => [$e->getMessage()]],
                'shortages' => $shortages,
            ], 422);
        }

        return response()->json($order, 201);
    }

    public function show(Request $request, string $orderId): JsonResponse
    {
        $this->authorizeRoles($request, Role::KASIR, Role::KITCHEN_STAFF, Role::MANAGER);
        $order = DB::table('orders')->where('order_id', $orderId)->firstOrFail();
        $order->details = DB::table('order_details')->join('menus', 'menus.menu_id', '=', 'order_details.menu_id')
            ->where('order_id', $orderId)->get(['order_details.*', 'menus.nama_menu']);

        return response()->json($order);
    }

    public function availability(Request $request, string $orderId): JsonResponse
    {
        $this->authorizeRoles($request, Role::KASIR, Role::KITCHEN_STAFF);
        $order = Order::query()->findOrFail($orderId);

        try {
            $shortages = $order->cekKekuranganBahan();
        } catch (DomainException $e) {
            throw ValidationException::withMessages(['recipe' => $e->getMessage()]);
        }

        return response()->json(['available' => $shortages === [], 'shortages' => $shortages]);
    }

    public function process(Request $request, string $orderId): JsonResponse
    {
        $this->authorizeRoles($request, Role::KITCHEN_STAFF);
        $order = Order::query()->findOrFail($orderId);

        try {
            $order->prosesPesanan();
        } catch (DomainException $e) {
            throw ValidationException::withMessages(['order' => $e->getMessage()]);
        }

        return response()->json($order->fresh());
    }

    public function complete(Request $request, string $orderId): JsonResponse
    {
        $this->authorizeRoles($request, Role::KITCHEN_STAFF);
        $order = Order::query()->findOrFail($orderId);

        try {
            $order->selesaikanPesanan();
        } catch (DomainException $e) {
            abort(422, $e->getMessage());
        }

        return response()->json($order->fresh());
    }

    public function cancel(Request $request, string $orderId): JsonResponse
    {
        $this->authorizeRoles($request, Role::KASIR);
        $order = Order::query()->findOrFail($orderId);

        try {
            $order->batalkanPesanan();
        } catch (DomainException $e) {
            abort(422, $e->getMessage());
        }

        return response()->json($order->fresh());
    }

    /**
     * @param  array<int, array{ingredient_id: string, nama_bahan: string, dibutuhkan: float, tersedia: float, satuan: string}>  $shortages
     */
    private function formatShortageMessage(array $shortages): string
    {
        $details = array_map(
            static fn (array $item): string => sprintf(
                '%s (butuh %s %s, tersedia %s %s)',
                $item['nama_bahan'],
                rtrim(rtrim(number_format($item['dibutuhkan'], 4, '.', ''), '0'), '.'),
                $item['satuan'],
                rtrim(rtrim(number_format($item['tersedia'], 4, '.', ''), '0'), '.'),
                $item['satuan'],
            ),
            $shortages,
        );

        return 'Stok bahan baku tidak mencukupi: '.implode(', ', $details).'.';
    }
}
