<?php

namespace App\Enums;

enum OrderStatus: string
{
    case MENUNGGU = 'MENUNGGU';
    case DIPROSES = 'DIPROSES';
    case SELESAI = 'SELESAI';
    case BATAL = 'BATAL';
}
