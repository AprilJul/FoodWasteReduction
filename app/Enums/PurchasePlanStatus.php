<?php

namespace App\Enums;

enum PurchasePlanStatus: string
{
    case MENUNGGU = 'MENUNGGU';
    case DISETUJUI = 'DISETUJUI';
    case DITOLAK = 'DITOLAK';
}
