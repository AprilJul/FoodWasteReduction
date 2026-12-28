<?php

namespace App\Http\Controllers;

use App\Enums\Role;
use Illuminate\Http\Request;

abstract class Controller
{
    protected function authorizeRoles(Request $request, Role ...$roles): void
    {
        $user = $request->user();

        abort_unless($user !== null && $user->hasAnyRole(...$roles), 403);
    }
}
