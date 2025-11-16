// Copyright (C) 2016 - present Juergen Zimmermann, Hochschule Karlsruhe
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// This program is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with this program. If not, see <https://www.gnu.org/licenses/>.

/**
 * Das Modul besteht aus der Entity-Klasse.
 * @packageDocumentation
 */

/* eslint-disable max-classes-per-file, @typescript-eslint/no-magic-numbers */

import { ApiProperty } from '@nestjs/swagger';
import {
    IsBoolean,
    IsEmail,
    IsISO8601,
    IsOptional,
    IsString,
    IsUrl,
    MinLength,
} from 'class-validator';

/**
 * Entity-Klasse für PlatformAccounts ohne Referenzen.
 */
export class PlatformAccountDtoOhneRef {
    @IsString()
    @MinLength(3)
    @ApiProperty({ example: 'Acme GmbH', type: String })
    readonly displayName!: string;

    @IsEmail()
    @ApiProperty({ example: 'owner@acme.com', type: String })
    readonly ownerEmail!: string;

    @IsUrl()
    @IsOptional()
    @ApiProperty({ example: 'https://acme.com/', type: String })
    readonly homepage: string | undefined;

    @IsBoolean()
    @IsOptional()
    @ApiProperty({ example: true, type: Boolean })
    readonly active: boolean | undefined;

    @IsISO8601({ strict: true })
    @IsOptional()
    @ApiProperty({ example: '2024-01-31T12:00:00.000Z' })
    readonly createdAt: string | Date | undefined;

    @IsISO8601({ strict: true })
    @IsOptional()
    @ApiProperty({ example: '2024-02-01T12:00:00.000Z' })
    readonly updatedAt: string | Date | undefined;
}

/**
 * Entity-Klasse für PlatformAccounts.
 */
export class PlatformAccountDTO extends PlatformAccountDtoOhneRef {
    // keine Referenzen
}
/* eslint-enable max-classes-per-file, @typescript-eslint/no-magic-numbers */
