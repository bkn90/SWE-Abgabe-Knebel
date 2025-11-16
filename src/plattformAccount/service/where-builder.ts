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
 * Das Modul besteht aus der Klasse {@linkcode WhereBuilder}.
 * @packageDocumentation
 */

import { Injectable } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import { type PlatformAccountWhereInput } from '../../generated/prisma/models/PlatformAccount.js';
import { getLogger } from '../../logger/logger.js';
import { type Suchparameter } from './suchparameter.js';

/**
 * Die Klasse `WhereBuilder` baut die WHERE-Klausel für DB-Anfragen mit _Prisma_.
 */
@Injectable()
export class WhereBuilder {
    readonly #logger = getLogger(WhereBuilder.name);

    /**
     * WHERE-Klausel für die flexible Suche nach PlatformAccounts bauen.
     * @param suchparameter JSON-Objekt mit Suchparameter.
     * @returns PlatformAccountWhereInput
     */
    // eslint-disable-next-line max-lines-per-function, prettier/prettier
    build({
        displayName,
        ownerEmail,
        createdAt,
        updatedAt,
    }: Suchparameter): PlatformAccountWhereInput {
        this.#logger.debug(
            'build: displayName=%s, ownerEmail=%s, createdAt=%s, updatedAt=%s',
            displayName ?? 'undefined',
            ownerEmail ?? 'undefined',
            createdAt ?? 'undefined',
            updatedAt ?? 'undefined',
        );

        let where: PlatformAccountWhereInput = {};

        if (displayName !== undefined) {
            where.displayName = {
                contains: displayName,
                mode: Prisma.QueryMode.insensitive,
            };
        }

        if (ownerEmail !== undefined) {
            where.ownerEmail = {
                contains: ownerEmail,
                mode: Prisma.QueryMode.insensitive,
            };
        }

        if (createdAt !== undefined) {
            // ISO-String -> Date
            const created = new Date(createdAt);
            if (!Number.isNaN(created.getTime())) {
                where.createdAt = {
                    gte: created,
                };
            }
        }

        if (updatedAt !== undefined) {
            const updated = new Date(updatedAt);
            if (!Number.isNaN(updated.getTime())) {
                where.updatedAt = {
                    gte: updated,
                };
            }
        }

        this.#logger.debug('build: where=%o', where);
        return where;
    }
}
