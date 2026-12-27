<?php

namespace App\Http\Controllers;

use App\Enums\Role;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class PurchasePlanController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::PURCHASING_STAFF) || $request->user()->hasRole(Role::MANAGER), 403);

        $query = DB::table('purchase_plans')->orderByDesc('tanggal_evaluasi');
        if ($request->user()->hasRole(Role::PURCHASING_STAFF)) {
            $query->where('status', 'DISETUJUI');
        }

        return response()->json($query->paginate(20));
    }

    public function show(Request $request, int $planId): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::PURCHASING_STAFF) || $request->user()->hasRole(Role::MANAGER), 403);
        $plan = DB::table('purchase_plans')->where('id', $planId)->firstOrFail();
        if ($request->user()->hasRole(Role::PURCHASING_STAFF)) {
            abort_unless($plan->status === 'DISETUJUI', 403, 'Purchasing Staff hanya dapat melihat rencana pembelian yang telah disetujui Manager.');
        }
        $plan->recommendations = DB::table('purchase_recommendations')->join('ingredients', 'ingredients.ingredient_id', '=', 'purchase_recommendations.ingredient_id')
            ->where('purchase_plan_id', $planId)->get(['purchase_recommendations.*', 'ingredients.nama_bahan', 'ingredients.satuan']);

        return response()->json($plan);
    }

    public function store(Request $request): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::MANAGER), 403);
        $data = $request->validate([
            'tanggal_evaluasi' => ['required', 'date'], 'periode_mulai' => ['required', 'date'],
            'periode_selesai' => ['required', 'date', 'after_or_equal:periode_mulai'],
            'tanggal_beli_disarankan' => ['nullable', 'date'],
            'recommendation_ids' => ['required', 'array', 'min:1'],
            'recommendation_ids.*' => ['required', 'string', 'distinct', 'exists:purchase_recommendations,recommendation_id'],
        ]);

        $plan = DB::transaction(function () use ($data, $request) {
            $id = DB::table('purchase_plans')->insertGetId([
                'tanggal_evaluasi' => $data['tanggal_evaluasi'], 'periode_mulai' => $data['periode_mulai'],
                'periode_selesai' => $data['periode_selesai'],
                'tanggal_beli_disarankan' => $data['tanggal_beli_disarankan'] ?? null,
                'status' => 'MENUNGGU', 'created_by' => $request->user()->id,
                'created_at' => now(), 'updated_at' => now(),
            ]);
            $updated = DB::table('purchase_recommendations')->whereIn('recommendation_id', $data['recommendation_ids'])
                ->whereNull('purchase_plan_id')->update(['purchase_plan_id' => $id, 'updated_at' => now()]);
            if ($updated !== count($data['recommendation_ids'])) {
                throw ValidationException::withMessages(['recommendation_ids' => 'Satu atau lebih rekomendasi sudah terikat pada purchase plan lain.']);
            }

            return DB::table('purchase_plans')->where('id', $id)->first();
        });

        return response()->json($plan, 201);
    }

    public function approve(Request $request, int $planId): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::MANAGER), 403);
        $data = $request->validate(['tanggal_beli' => ['required', 'date', 'after_or_equal:today']]);
        $plan = DB::transaction(function () use ($request, $data, $planId) {
            $plan = DB::table('purchase_plans')->where('id', $planId)->lockForUpdate()->firstOrFail();
            if ($plan->status !== 'MENUNGGU') {
                throw ValidationException::withMessages(['status' => 'Hanya purchase plan yang menunggu yang dapat disetujui.']);
            }
            DB::table('purchase_plans')->where('id', $planId)->update([
                'status' => 'DISETUJUI', 'tanggal_beli_disetujui' => $data['tanggal_beli'],
                'penyetujui_id' => $request->user()->id, 'updated_at' => now(),
            ]);
            $purchasingIds = DB::table('users')
                ->where('role', Role::PURCHASING_STAFF->value)
                ->pluck('id')
                ->all();

            $recipientIds = $purchasingIds !== []
                ? $purchasingIds
                : [($plan->created_by ?? $request->user()->id)];

            foreach (array_unique($recipientIds) as $recipientId) {
                DB::table('user_notifications')->insert([
                    'penerima_id' => $recipientId,
                    'purchase_plan_id' => $planId,
                    'pesan' => 'Purchase plan #'.$planId.' telah disetujui Manager untuk tanggal beli '.$data['tanggal_beli'].'. Silakan proses Purchase Order.',
                    'created_at' => now(), 'updated_at' => now(),
                ]);
            }

            return DB::table('purchase_plans')->where('id', $planId)->first();
        });

        return response()->json($plan);
    }

    public function reject(Request $request, int $planId): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::MANAGER), 403);
        $data = $request->validate(['alasan' => ['required', 'string', 'min:3', 'max:2000']]);
        $plan = DB::transaction(function () use ($request, $data, $planId) {
            $plan = DB::table('purchase_plans')->where('id', $planId)->lockForUpdate()->firstOrFail();
            if ($plan->status !== 'MENUNGGU') {
                throw ValidationException::withMessages(['status' => 'Hanya purchase plan yang menunggu yang dapat ditolak.']);
            }
            DB::table('purchase_plans')->where('id', $planId)->update([
                'status' => 'DITOLAK', 'alasan_penolakan' => $data['alasan'],
                'penyetujui_id' => $request->user()->id, 'updated_at' => now(),
            ]);
            DB::table('user_notifications')->insert([
                'penerima_id' => $plan->created_by ?? $request->user()->id,
                'purchase_plan_id' => $planId,
                'pesan' => 'Purchase plan #'.$planId.' ditolak: '.$data['alasan'],
                'created_at' => now(), 'updated_at' => now(),
            ]);

            return DB::table('purchase_plans')->where('id', $planId)->first();
        });

        return response()->json($plan);
    }

    public function changePurchaseDate(Request $request, int $planId): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::MANAGER), 403);
        $data = $request->validate(['tanggal_beli' => ['required', 'date', 'after_or_equal:today']]);
        $plan = DB::table('purchase_plans')->where('id', $planId)->firstOrFail();
        abort_unless($plan->status === 'DISETUJUI', 422, 'Tanggal hanya dapat diubah pada purchase plan yang disetujui.');
        DB::table('purchase_plans')->where('id', $planId)->update(['tanggal_beli_disetujui' => $data['tanggal_beli'], 'updated_at' => now()]);

        return response()->json(DB::table('purchase_plans')->where('id', $planId)->first());
    }

    public function withoutMajorRevision(Request $request, int $planId): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::MANAGER), 403);
        $data = $request->validate(['batas_persen' => ['required', 'numeric', 'min:0']]);
        $recommendations = DB::table('purchase_recommendations')->where('purchase_plan_id', $planId)->get();
        abort_unless($recommendations->isNotEmpty(), 404, 'Purchase plan tidak memiliki rekomendasi.');
        $checks = $recommendations->map(function ($recommendation) use ($data) {
            $recommended = (float) $recommendation->jumlah_disarankan;
            $approved = $recommendation->jumlah_disetujui;
            $difference = $approved === null ? null : ($recommended == 0.0
                ? ((float) $approved == 0.0 ? 0.0 : null)
                : abs((float) $approved - $recommended) / $recommended * 100);

            return ['recommendation_id' => $recommendation->recommendation_id, 'selisih_relatif_persen' => $difference,
                'tanpa_revisi_besar' => $difference !== null && $difference <= (float) $data['batas_persen']];
        });

        return response()->json(['purchase_plan_id' => $planId, 'batas_persen' => (float) $data['batas_persen'],
            'tanpa_revisi_besar' => $checks->every(fn ($check) => $check['tanpa_revisi_besar']), 'rekomendasi' => $checks]);
    }
}
