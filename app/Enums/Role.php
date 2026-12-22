<?php

namespace App\Enums;

enum Role: string
{
    case KASIR = 'KASIR';
    case KITCHEN_STAFF = 'KITCHEN_STAFF';
    case PURCHASING_STAFF = 'PURCHASING_STAFF';
    case MANAGER = 'MANAGER';
}
