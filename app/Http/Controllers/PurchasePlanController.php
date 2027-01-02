<?php

namespace App\Http\Controllers;

use App\Enums\Role;
use App\Models\PurchasePlan;
use DomainException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class PurchasePlanController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $this->authorizeRoles($request, Role::PURCHASING_STAFF, Role::MANAGER);

        $query = DB::table('purchase_plans')->orderByDesc('id');
        if ($request->user()->hasRole(Role::PURCHASING_STAFF)) {
            $query->where('status', 'DISETUJUI');
        }

        $paginator = $query->paginate(20);
        $planIds = collect($paginator->items())->pluck('id')->all();

        $recommendationsByPlan = $planIds === []
            ? collect()
            : DB::table('purchase_recommendations')
                ->join('ingredients', 'ingredients.ingredient_id', '=', 'purchase_recommendations.ingredient_id')
                ->whereIn('purchase_plan_id', $planIds)
                ->get([
                    'purchase_recommendations.recommendation_id',
                    'purchase_recommendations.purchase_plan_id',
                    'purchase_recommendations.ingredient_id',
                    'purchase_recommendations.jumlah_disarankan',
                    'purchase_recommendations.jumlah_disetujui',
                    'ingredients.nama_bahan',
                    'ingredients.satuan',
                ])
                ->groupBy('purchase_plan_id');

        $paginator->getCollection()->transform(function (\stdClass $plan) use ($recommendationsByPlan): \stdClass {
            $plan->recommendations = $recommendationsByPlan->get($plan->id, collect())->values()->all();

            return $plan;
        });

        return response()->json($paginator);
    }

    public function show(Request $request, int $planId): JsonResponse
    {
        $this->authorizeRoles($request, Role::PURCHASING_STAFF, Role::MANAGER);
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
        $this->authorizeRoles($request, Role::MANAGER);
        $data = $request->validate([
            'tanggal_evaluasi' => ['required', 'date'], 'periode_mulai' => ['required', 'date'],
            'periode_selesai' => ['required', 'date', 'after_or_equal:periode_mulai'],
            'tanggal_beli_disarankan' => ['nullable', 'date'],
            'recommendation_ids' => ['required', 'array', 'min:1'],
            'recommendation_ids.*' => ['required', 'string', 'distinct', 'exists:purchase_recommendations,recommendation_id'],
        ]);

        try {
            $plan = PurchasePlan::buatDenganRekomendasi(
                Arr::only($data, ['tanggal_evaluasi', 'periode_mulai', 'periode_selesai', 'tanggal_beli_disarankan']),
                $data['recommendation_ids'],
                $request->user(),
            );
        } catch (DomainException $exception) {
            throw ValidationException::withMessages(['recommendation_ids' => $exception->getMessage()]);
        }

        return response()->json(DB::table('purchase_plans')->where('id', $plan->id)->first(), 201);
    }

    public function update(Request $request, int $planId): JsonResponse
    {
        $this->authorizeRoles($request, Role::MANAGER);
        $data = $request->validate([
            'periode_mulai' => ['required', 'date'],
            'periode_selesai' => ['required', 'date', 'after_or_equal:periode_mulai'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.recommendation_id' => ['nullable', 'string'],
            'items.*.ingredient_id' => ['required', 'string', 'exists:ingredients,ingredient_id'],
            'items.*.jumlah_disarankan' => ['required', 'numeric', 'min:0.0001'],
        ]);

        $plan = PurchasePlan::query()->findOrFail($planId);
        try {
            $plan->perbaruiPlan(
                [
                    'periode_mulai' => (string) $data['periode_mulai'],
                    'periode_selesai' => (string) $data['periode_selesai'],
                ],
                $data['items'],
                $request->user(),
            );
        } catch (DomainException $exception) {
            throw ValidationException::withMessages(['items' => $exception->getMessage()]);
        }

        $updated = DB::table('purchase_plans')->where('id', $planId)->first();
        $updated->recommendations = DB::table('purchase_recommendations')
            ->join('ingredients', 'ingredients.ingredient_id', '=', 'purchase_recommendations.ingredient_id')
            ->where('purchase_plan_id', $planId)
            ->get([
                'purchase_recommendations.recommendation_id',
                'purchase_recommendations.purchase_plan_id',
                'purchase_recommendations.ingredient_id',
                'purchase_recommendations.jumlah_disarankan',
                'purchase_recommendations.jumlah_disetujui',
                'ingredients.nama_bahan',
                'ingredients.satuan',
            ]);

        return response()->json($updated);
    }

    public function approve(Request $request, int $planId): JsonResponse
    {
        $this->authorizeRoles($request, Role::MANAGER);
        $data = $request->validate(['tanggal_beli' => ['required', 'date', 'after_or_equal:today']]);
        $plan = PurchasePlan::query()->findOrFail($planId);
        try {
            $plan->setujui($request->user(), $data['tanggal_beli']);
        } catch (DomainException $exception) {
            throw ValidationException::withMessages(['status' => $exception->getMessage()]);
        }

        return response()->json(DB::table('purchase_plans')->where('id', $planId)->first());
    }

    public function reject(Request $request, int $planId): JsonResponse
    {
        $this->authorizeRoles($request, Role::MANAGER);
        $data = $request->validate(['alasan' => ['required', 'string', 'min:3', 'max:2000']]);
        $plan = PurchasePlan::query()->findOrFail($planId);
        try {
            $plan->tolak($request->user(), $data['alasan']);
        } catch (DomainException $exception) {
            throw ValidationException::withMessages(['status' => $exception->getMessage()]);
        }

        return response()->json(DB::table('purchase_plans')->where('id', $planId)->first());
    }

    public function changePurchaseDate(Request $request, int $planId): JsonResponse
    {
        $this->authorizeRoles($request, Role::MANAGER);
        $data = $request->validate(['tanggal_beli' => ['required', 'date', 'after_or_equal:today']]);
        $plan = PurchasePlan::query()->findOrFail($planId);
        try {
            $plan->ubahTanggalBeli($data['tanggal_beli']);
        } catch (DomainException $exception) {
            throw ValidationException::withMessages(['status' => $exception->getMessage()]);
        }

        return response()->json(DB::table('purchase_plans')->where('id', $planId)->first());
    }

    public function withoutMajorRevision(Request $request, int $planId): JsonResponse
    {
        $this->authorizeRoles($request, Role::MANAGER);
        $data = $request->validate(['batas_persen' => ['required', 'numeric', 'min:0']]);
        $plan = PurchasePlan::query()->findOrFail($planId);
        $evaluation = $plan->evaluasiRevisi((float) $data['batas_persen']);
        abort_unless($evaluation['rekomendasi']->isNotEmpty(), 404, 'Purchase plan tidak memiliki rekomendasi.');

        return response()->json(['purchase_plan_id' => $planId, 'batas_persen' => (float) $data['batas_persen'],
            'tanpa_revisi_besar' => $evaluation['tanpa_revisi_besar'], 'rekomendasi' => $evaluation['rekomendasi']]);
    }
}
