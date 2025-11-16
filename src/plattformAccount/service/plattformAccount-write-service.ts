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
 * Das Modul besteht aus der Klasse {@linkcode PlatformAccountWriteService} für die
 * Schreiboperationen im Anwendungskern.
 * @packageDocumentation
 */

import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, PrismaClient } from '../../generated/prisma/client.js';
import { getLogger } from '../../logger/logger.js';
import {
    VersionInvalidException,
    VersionOutdatedException,
} from './exceptions.js';
import { PlatformAccountService } from './plattformAccount-service.js';
import { PrismaService } from './prisma-service.js';

export type PlatformAccountCreate = Prisma.PlatformAccountCreateInput;
type PlatformAccountCreated = Prisma.PlatformAccountGetPayload<{}>;

export type PlatformAccountUpdate = Prisma.PlatformAccountUpdateInput;
/** Typdefinitionen zum Aktualisieren eines PlatformAccounts mit `update`. */
export type UpdateParams = {
    /** ID des zu aktualisierenden PlatformAccounts. */
    readonly id: number | undefined;
    /** PlatformAccount-Objekt mit den aktualisierten Werten. */
    readonly account: PlatformAccountUpdate;
    /** Versionsnummer (basierend auf `updatedAt`) für die zu aktualisierenden Werte. */
    readonly version: string;
};
type PlatformAccountUpdated = Prisma.PlatformAccountGetPayload<{}>;

/**
 * Die Klasse `PlatformAccountWriteService` implementiert den Anwendungskern für das
 * Schreiben von PlatformAccounts und greift mit _Prisma_ auf die DB zu.
 */
@Injectable()
export class PlatformAccountWriteService {
    private static readonly VERSION_PATTERN = /^"\d{1,20}"/u;

    readonly #prisma: PrismaClient;

    readonly #readService: PlatformAccountService;

    readonly #logger = getLogger(PlatformAccountWriteService.name);

    // eslint-disable-next-line max-params
    constructor(prisma: PrismaService, readService: PlatformAccountService) {
        this.#prisma = prisma.client;
        this.#readService = readService;
    }

    /**
     * Ein neuer PlatformAccount soll angelegt werden.
     * @param account Der neu anzulegende PlatformAccount
     * @returns Die ID des neu angelegten PlatformAccounts
     */
    async create(account: PlatformAccountCreate) {
        this.#logger.debug('create: account=%o', account);

        // Neuer Datensatz mit generierter ID
        let accountDb: PlatformAccountCreated | undefined;
        await this.#prisma.$transaction(async (tx) => {
            accountDb = await tx.platformAccount.create({
                data: account,
            });
        });

        this.#logger.debug('create: accountDb.id=%s', accountDb?.id ?? 'N/A');
        return accountDb?.id ?? Number.NaN;
    }

    /**
     * Ein vorhandener PlatformAccount soll aktualisiert werden. "Destructured" Argument
     * mit id (ID des zu aktualisierenden PlatformAccounts), account (zu aktualisierender
     * PlatformAccount) und version (Version basierend auf `updatedAt` für optimistische
     * Synchronisation).
     * @returns Die neue "Version" gemäß optimistischer Synchronisation (`updatedAt`)
     * @throws NotFoundException falls kein PlatformAccount zur ID vorhanden ist
     * @throws VersionInvalidException falls die Versionsnummer ungültig ist
     * @throws VersionOutdatedException falls die Versionsnummer veraltet ist
     */
    // https://2ality.com/2015/01/es6-destructuring.html#simulating-named-parameters-in-javascript
    async update({ id, account, version }: UpdateParams) {
        this.#logger.debug(
            'update: id=%d, account=%o, version=%s',
            id ?? Number.NaN,
            account,
            version,
        );
        if (id === undefined) {
            this.#logger.debug('update: Keine gueltige ID');
            throw new NotFoundException(
                `Es gibt keinen PlatformAccount mit der ID ${id}.`,
            );
        }

        await this.#validateUpdate(id, version);

        let accountUpdated: PlatformAccountUpdated | undefined;
        await this.#prisma.$transaction(async (tx) => {
            accountUpdated = await tx.platformAccount.update({
                data: account,
                where: { id },
            });
        });
        this.#logger.debug(
            'update: accountUpdated=%s',
            JSON.stringify(accountUpdated),
        );

        // neue "Version" ist der aktuelle updatedAt-Zeitstempel in Millisekunden
        const updatedAt = accountUpdated?.updatedAt;
        const versionDb =
            updatedAt instanceof Date
                ? updatedAt.getTime()
                : new Date(updatedAt as unknown as string).getTime();

        return versionDb;
    }

    /**
     * Ein PlatformAccount wird asynchron anhand seiner ID gelöscht.
     *
     * @param id ID des zu löschenden PlatformAccounts
     * @returns true, falls der PlatformAccount vorhanden war und gelöscht wurde. Sonst false.
     */
    async delete(id: number) {
        this.#logger.debug('delete: id=%d', id);

        const account = await this.#prisma.platformAccount.findUnique({
            where: { id },
        });
        if (account === null) {
            this.#logger.debug('delete: not found');
            return false;
        }

        await this.#prisma.$transaction(async (tx) => {
            await tx.platformAccount.delete({ where: { id } });
        });

        this.#logger.debug('delete');
        return true;
    }

    async #validateUpdate(id: number, versionStr: string) {
        this.#logger.debug(
            '#validateUpdate: id=%d, versionStr=%s',
            id,
            versionStr,
        );
        if (!PlatformAccountWriteService.VERSION_PATTERN.test(versionStr)) {
            throw new VersionInvalidException(versionStr);
        }

        // ETag: z.B. `"1710512345678"` => Zahl aus den Anführungszeichen holen
        const version = Number.parseInt(versionStr.slice(1, -1), 10);

        const accountDb = await this.#readService.findById({ id });
        const updatedAt = accountDb.updatedAt;
        const versionDb =
            updatedAt instanceof Date
                ? updatedAt.getTime()
                : new Date(updatedAt as unknown as string).getTime();

        if (version < versionDb) {
            this.#logger.debug('#validateUpdate: versionDb=%d', versionDb);
            throw new VersionOutdatedException(version);
        }
    }
}
