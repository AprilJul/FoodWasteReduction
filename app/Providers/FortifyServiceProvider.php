<?php

namespace App\Providers;

use App\Actions\Fortify\CreateNewUser;
use App\Actions\Fortify\ResetUserPassword;
use App\Enums\Role;
use App\Models\User;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Laravel\Fortify\Contracts\LoginResponse;
use Laravel\Fortify\Contracts\PasswordConfirmedResponse;
use Laravel\Fortify\Fortify;

class FortifyServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->configureActions();
        $this->configureViews();
        $this->configureRateLimiting();
        $this->configureResponses();
    }

    /**
     * Configure Fortify responses.
     */
    private function configureResponses(): void
    {
        $this->app->singleton(LoginResponse::class, fn () => new class implements LoginResponse
        {
            public function toResponse($request)
            {
                if ($request->wantsJson()) {
                    return new JsonResponse(['two_factor' => false]);
                }

                $user = $request->user();
                $defaultRoute = ($user instanceof User && $user->role instanceof Role)
                    ? $user->role->defaultDashboardRoute()
                    : 'dashboard';

                return redirect()->intended(route($defaultRoute, absolute: false));
            }
        });

        $this->app->singleton(PasswordConfirmedResponse::class, fn () => new class implements PasswordConfirmedResponse
        {
            public function toResponse($request)
            {
                if ($request->wantsJson()) {
                    return new JsonResponse('', 201);
                }

                $intended = $request->session()->pull('url.intended');
                if (is_string($intended) && $intended !== '') {
                    return redirect()->to($intended);
                }

                $referer = (string) $request->headers->get('referer', '');
                if ($referer !== '') {
                    $parsed = parse_url($referer);
                    $refererPath = '/'.trim((string) ($parsed['path'] ?? ''), '/');
                    $sameHost = ! isset($parsed['host']) || strcasecmp($parsed['host'], $request->getHost()) === 0;

                    if ($sameHost && $refererPath !== '/user/confirm-password' && $refererPath !== '/') {
                        return redirect()->to($referer);
                    }
                }

                return redirect()->to(Fortify::redirects('password-confirmation'));
            }
        });
    }

    /**
     * Configure Fortify actions.
     */
    private function configureActions(): void
    {
        Fortify::resetUserPasswordsUsing(ResetUserPassword::class);
        Fortify::createUsersUsing(CreateNewUser::class);
    }

    /**
     * Configure Fortify views.
     */
    private function configureViews(): void
    {
        Fortify::loginView(fn (Request $request) => Inertia::render('auth/login', [
            'canResetPassword' => true,
            'status' => $request->session()->get('status'),
        ]));

        Fortify::verifyEmailView(fn (Request $request) => Inertia::render('auth/verify-email', [
            'status' => $request->session()->get('status'),
        ]));

        Fortify::registerView(fn () => Inertia::render('auth/register', [
            'passwordRules' => Password::defaults()->toPasswordRulesString(),
        ]));

        Fortify::confirmPasswordView(fn () => Inertia::render('auth/confirm-password'));
    }

    /**
     * Configure rate limiting.
     */
    private function configureRateLimiting(): void
    {
        RateLimiter::for('login', function (Request $request) {
            $throttleKey = Str::transliterate(Str::lower((string) $request->input(Fortify::username())).'|'.$request->ip());

            return Limit::perMinute(5)->by($throttleKey);
        });

        RateLimiter::for('passkeys', function (Request $request) {
            return Limit::perMinute(10)->by(
                ($request->input('credential.id') ?: $request->session()->getId()).'|'.$request->ip(),
            );
        });
    }
}
