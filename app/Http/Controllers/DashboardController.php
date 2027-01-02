<?php

namespace App\Http\Controllers;

use App\Enums\Role;
use App\Models\User;
use App\Services\DashboardMetricsService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function __invoke(Request $request, DashboardMetricsService $metrics): Response|RedirectResponse
    {
        $user = $request->user();
        if ($user instanceof User && $user->hasRole(Role::KASIR)) {
            return redirect()->route('orders');
        }

        return Inertia::render('dashboard', $metrics->forUser($user));
    }
}
