<?php

namespace App\Enums;

enum Role: string
{
    case KASIR = 'KASIR';
    case KITCHEN_STAFF = 'KITCHEN_STAFF';
    case PURCHASING_STAFF = 'PURCHASING_STAFF';
    case MANAGER = 'MANAGER';

    public function defaultDashboardRoute(): string
    {
        return match ($this) {
            self::KASIR => 'orders',
            default => 'dashboard',
        };
    }

    /** @return list<string> */
    public function allowedPagePaths(): array
    {
        return match ($this) {
            self::MANAGER => ['/dashboard', '/forecasts', '/purchasing', '/menus', '/inventory', '/settings/profile', '/settings/security'],
            self::KITCHEN_STAFF => ['/dashboard', '/orders', '/inventory', '/settings/profile', '/settings/security'],
            self::PURCHASING_STAFF => ['/dashboard', '/purchasing', '/inventory', '/settings/profile', '/settings/security'],
            self::KASIR => ['/orders', '/settings/profile', '/settings/security'],
        };
    }

    public function canAccessPath(string $path): bool
    {
        $normalized = '/'.trim($path, '/');

        return in_array($normalized, $this->allowedPagePaths(), true);
    }
}
