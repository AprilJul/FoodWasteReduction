<?php

namespace App\Enums;

enum OrderStatus: string
{
    case MENUNGGU = 'MENUNGGU';
    case DIPROSES = 'DIPROSES';
    case SELESAI = 'SELESAI';
    case BATAL = 'BATAL';

    public function canTransitionTo(self $target): bool
    {
        return match ($this) {
            self::MENUNGGU => in_array($target, [self::DIPROSES, self::BATAL], true),
            self::DIPROSES => in_array($target, [self::SELESAI, self::BATAL], true),
            self::SELESAI, self::BATAL => false,
        };
    }
}
