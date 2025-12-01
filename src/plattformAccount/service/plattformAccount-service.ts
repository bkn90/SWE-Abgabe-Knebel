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
 * Das Modul besteht aus der Klasse {@linkcode PlatformAccountService}.
 * @packageDocumentation
 */

import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, PrismaClient } from '../../generated/prisma/client.js';
import { type PlatformAccountModel } from '../../generated/prisma/models/PlatformAccount.js';
import { getLogger } from '../../logger/logger.js';
import { type Pageable } from './pageable.js';
import { PrismaService } from './prisma-service.js';
import { type Slice } from './slice.js';
import { type Suchparameter, suchparameterNamen } from './suchparameter.js';

// Typdefinition für `findById`
type FindByIdParams = {
    // ID des gesuchten PlatformAccounts
    readonly id: number;
};

/**
 * Die Klasse `PlatformAccountService` implementiert das Lesen für PlatformAccounts
 * und greift mit _Prisma_ auf eine relationale DB zu.
 */
@Injectable()
export class PlatformAccountService {
    static readonly ID_PATTERN = /^[1-9]\d{0,10}$/u;

    readonly #prisma: PrismaClient;

    readonly #logger = getLogger(PlatformAccountService.name);

    constructor(prisma: PrismaService) {
        this.#prisma = prisma.client;
    }

    // Rueckgabetyp Promise bei asynchronen Funktionen
    //    ab ES2015
    //    vergleiche Task<> bei C#
    // Status eines Promise:
    //    Pending: das Resultat ist noch nicht vorhanden, weil die asynchrone
    //             Operation noch nicht abgeschlossen ist
    //    Fulfilled: die asynchrone Operation ist abgeschlossen und
    //               das Promise-Objekt hat einen Wert
    //    Rejected: die asynchrone Operation ist fehlgeschlagen and das
    //              Promise-Objekt wird nicht den Status "fulfilled" erreichen.
    //              Im Promise-Objekt ist dann die Fehlerursache enthalten.

    /**
     * Einen PlatformAccount asynchron anhand seiner ID suchen.
     * @param id ID des gesuchten PlatformAccounts.
     * @returns Der gefundene PlatformAccount in einem Promise aus ES2015.
     * @throws NotFoundException falls kein PlatformAccount mit der ID existiert.
     */
    // https://2ality.com/2015/01/es6-destructuring.html#simulating-named-parameters-in-javascript
    async findById({
        id,
    }: FindByIdParams): Promise<Readonly<PlatformAccountModel>> {
        this.#logger.debug('findById: id=%d', id);

        // Das Resultat ist null, falls kein Datensatz gefunden
        // Lesen: Keine Transaktion erforderlich
        const account = (await this.#prisma.platformAccount.findUnique({
            where: { id },
        })) as PlatformAccountModel | null;

        if (account === null) {
            this.#logger.debug(
                'Es gibt keinen PlatformAccount mit der ID %d',
                id,
            );
            throw new NotFoundException(
                `Es gibt keinen PlatformAccount mit der ID ${id}.`,
            );
        }

        this.#logger.debug('findById: platformAccount=%o', account);
        return account;
    }

    /**
     * PlatformAccounts asynchron suchen.
     * @param suchparameter JSON-Objekt mit Suchparameter.
     * @param pageable Maximale Anzahl an Datensätzen und Seitennummer.
     * @returns Ein JSON-Array mit den gefundenen PlatformAccounts.
     * @throws NotFoundException falls keine PlatformAccounts gefunden wurden.
     */
    async find(
        suchparameter: Suchparameter | undefined,
        pageable: Pageable,
    ): Promise<Readonly<Slice<Readonly<PlatformAccountModel>>>> {
        this.#logger.debug(
            'find: suchparameter=%s, pageable=%o',
            JSON.stringify(suchparameter),
            pageable,
        );

        // Keine Suchparameter?
        if (suchparameter === undefined) {
            return await this.#findAll(pageable);
        }
        const keys = Object.keys(suchparameter);
        if (keys.length === 0) {
            return await this.#findAll(pageable);
        }

        // Falsche Namen fuer Suchparameter?
        if (!this.#checkKeys(keys)) {
            this.#logger.debug('Ungueltige Suchparameter');
            throw new NotFoundException('Ungueltige Suchparameter');
        }

        // Das Resultat ist eine leere Liste, falls nichts gefunden.
        // Lesen: Keine Transaktion erforderlich.
        const where: Prisma.PlatformAccountWhereInput = {};
        const { displayName, ownerEmail, createdAt, updatedAt } = suchparameter;

        if (displayName !== undefined) {
            where.displayName = {
                contains: displayName,
                mode: 'insensitive',
            };
        }

        if (ownerEmail !== undefined) {
            where.ownerEmail = {
                contains: ownerEmail,
                mode: 'insensitive',
            };
        }

        if (createdAt !== undefined) {
            where.createdAt = createdAt;
        }

        if (updatedAt !== undefined) {
            where.updatedAt = updatedAt;
        }

        const { number, size } = pageable;
        const accounts = (await this.#prisma.platformAccount.findMany({
            where,
            skip: number * size,
            take: size,
            orderBy: { id: 'asc' },
        })) as PlatformAccountModel[];

        if (accounts.length === 0) {
            this.#logger.debug('find: Keine PlatformAccounts gefunden');
            throw new NotFoundException(
                `Keine PlatformAccounts gefunden: ${JSON.stringify(
                    suchparameter,
                )}, Seite ${pageable.number}}`,
            );
        }

        const totalElements = await this.count();
        return this.#createSlice(accounts, totalElements);
    }

    /**
     * Anzahl aller PlatformAccounts zurückliefern.
     * @returns Anzahl der PlatformAccounts.
     */
    async count() {
        this.#logger.debug('count');
        const count = await this.#prisma.platformAccount.count();
        this.#logger.debug('count: %d', count);
        return count;
    }

    async #findAll(
        pageable: Pageable,
    ): Promise<Readonly<Slice<Readonly<PlatformAccountModel>>>> {
        const { number, size } = pageable;
        const accounts = (await this.#prisma.platformAccount.findMany({
            skip: number * size,
            take: size,
            orderBy: { id: 'asc' },
        })) as PlatformAccountModel[];

        if (accounts.length === 0) {
            this.#logger.debug('#findAll: Keine PlatformAccounts gefunden');
            throw new NotFoundException(`Ungueltige Seite "${number}"`);
        }
        const totalElements = await this.count();
        return this.#createSlice(accounts, totalElements);
    }

    #createSlice(
        accounts: PlatformAccountModel[],
        totalElements: number,
    ): Readonly<Slice<Readonly<PlatformAccountModel>>> {
        const platformAccountSlice: Slice<Readonly<PlatformAccountModel>> = {
            content: accounts,
            totalElements,
        };
        this.#logger.debug(
            'createSlice: platformAccountSlice=%o',
            platformAccountSlice,
        );
        return platformAccountSlice;
    }

    #checkKeys(keys: string[]) {
        this.#logger.debug('#checkKeys: keys=%o', keys);
        // Ist jeder Suchparameter auch eine Property von PlatformAccount?
        let validKeys = true;
        keys.forEach((key) => {
            if (!suchparameterNamen.includes(key)) {
                this.#logger.debug(
                    '#checkKeys: ungueltiger Suchparameter "%s"',
                    key,
                );
                validKeys = false;
            }
        });

        return validKeys;
    }
}
