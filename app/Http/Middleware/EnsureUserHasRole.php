<?php

namespace App\Http\Middleware;

use App\Enums\Role;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureUserHasRole
{
    /**
     * Handle an incoming request.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();

        if ($user === null) {
            abort(403, 'Anda tidak memiliki izin untuk mengakses sumber daya ini.');
        }

        foreach ($roles as $role) {
            if ($user->hasRole($role)) {
                return $next($request);
            }
        }

        if ($request->is('api/*') || ($request->expectsJson() && ! $request->header('X-Inertia'))) {
            abort(403, 'Anda tidak memiliki izin untuk mengakses sumber daya ini.');
        }

        $userRole = $user->role instanceof Role
            ? $user->role
            : (Role::tryFrom(strtoupper((string) $user->role)) ?? Role::KASIR);

        $redirectUrl = $this->resolveSafeRedirectUrl($request, $userRole);

        return redirect()
            ->to($redirectUrl)
            ->with('error', 'Anda tidak memiliki izin untuk mengakses halaman tersebut.');
    }

    private function resolveSafeRedirectUrl(Request $request, Role $userRole): string
    {
        $fallback = route($userRole->defaultDashboardRoute());
        $previous = url()->previous();

        if ($previous === '') {
            return $fallback;
        }

        $parsed = parse_url($previous);
        if (! is_array($parsed)) {
            return $fallback;
        }

        if (isset($parsed['host']) && strcasecmp($parsed['host'], $request->getHost()) !== 0) {
            return $fallback;
        }

        $previousPath = '/'.trim((string) ($parsed['path'] ?? ''), '/');
        $currentPath = '/'.trim($request->getPathInfo(), '/');

        if ($previousPath === $currentPath) {
            return $fallback;
        }

        if (! $userRole->canAccessPath($previousPath)) {
            return $fallback;
        }

        return $previous;
    }
}
