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

import { HttpStatus } from '@nestjs/common';
import { beforeAll, describe, expect, test } from 'vitest';
import { type PlatformAccountDTO } from '../../../src/plattformAccount/controller/plattformAccount-dto.js';
import { PlatformAccountService } from '../../../src/plattformAccount/service/plattformAccount-service.js';
import {
    APPLICATION_JSON,
    AUTHORIZATION,
    BEARER,
    CONTENT_TYPE,
    LOCATION,
    POST,
    restURL,
} from '../constants.mjs';
import { getToken } from '../token.mjs';

// -----------------------------------------------------------------------------
// T e s t d a t e n
// -----------------------------------------------------------------------------
const neuerAccount: PlatformAccountDTO = {
    displayName: 'REST POST PlatformAccount',
    ownerEmail: 'rest.post.account@example.com',
    homepage: 'https://post.platformaccount.test',
    active: true,
    createdAt: '2025-02-28T00:00:00Z',
    updatedAt: '2025-02-28T00:00:00Z',
};

const neuerAccountInvalid: Record<string, unknown> = {
    // leerer Name
    displayName: '',
    // keine gültige Mailadresse
    ownerEmail: 'keine-mail',
    // keine gültige URL
    homepage: 'not-a-url',
    // falscher Typ
    active: 'JA',
    // keine gültigen Datumswerte
    createdAt: 'not-a-date',
    updatedAt: 'not-a-date',
};

const neuerAccountDuplicate: PlatformAccountDTO = {
    displayName: 'REST Duplicate PlatformAccount',
    ownerEmail: 'rest.duplicate.account@example.com',
    homepage: 'https://duplicate.platformaccount.test',
    active: true,
    createdAt: '2025-02-28T00:00:00Z',
    updatedAt: '2025-02-28T00:00:00Z',
};

type MessageType = { message: string | string[] };

// -----------------------------------------------------------------------------
// T e s t s
// -----------------------------------------------------------------------------
// Test-Suite
describe('POST /rest', () => {
    let token: string;

    beforeAll(async () => {
        token = await getToken('admin', 'p');
    });

    test('Neuer PlatformAccount', async () => {
        // given
        const headers = new Headers();
        headers.append(CONTENT_TYPE, APPLICATION_JSON);
        headers.append(AUTHORIZATION, `${BEARER} ${token}`);

        // when
        const response = await fetch(restURL, {
            method: POST,
            body: JSON.stringify(neuerAccount),
            headers,
        });

        // then
        const { status } = response;

        expect(status).toBe(HttpStatus.CREATED);

        const responseHeaders = response.headers;
        const location = responseHeaders.get(LOCATION);

        expect(location).toBeDefined();

        // ID nach dem letzten "/"
        const indexLastSlash = location?.lastIndexOf('/') ?? -1;

        expect(indexLastSlash).not.toBe(-1);

        const idStr = location?.slice(indexLastSlash + 1);

        expect(idStr).toBeDefined();
        expect(PlatformAccountService.ID_PATTERN.test(idStr ?? '')).toBe(true);
    });

    test.concurrent('Neuer PlatformAccount mit ungueltigen Daten', async () => {
        // given
        const headers = new Headers();
        headers.append(CONTENT_TYPE, APPLICATION_JSON);
        headers.append(AUTHORIZATION, `${BEARER} ${token}`);

        const expectedMsg = [
            expect.stringMatching(/^displayName /u),
            expect.stringMatching(/^ownerEmail /u),
            expect.stringMatching(/^homepage /u),
            expect.stringMatching(/^active /u),
            expect.stringMatching(/^createdAt /u),
            expect.stringMatching(/^updatedAt /u),
        ];

        // when
        const response = await fetch(restURL, {
            method: POST,
            body: JSON.stringify(neuerAccountInvalid),
            headers,
        });

        // then
        const { status } = response;

        expect(status).toBe(HttpStatus.BAD_REQUEST);

        const body = (await response.json()) as MessageType;
        const messages = body.message;

        expect(messages).toBeDefined();

        // messages kann String oder String[] sein, deshalb vereinheitlichen
        const msgArray = Array.isArray(messages) ? messages : [messages];

        expect(msgArray).toStrictEqual(expect.arrayContaining(expectedMsg));
    });

    test.concurrent(
        'Neuer PlatformAccount, aber der Account existiert bereits',
        async () => {
            // given
            const headers = new Headers();
            headers.append(CONTENT_TYPE, APPLICATION_JSON);
            headers.append(AUTHORIZATION, `${BEARER} ${token}`);

            // when: erster Aufruf -> sollte erfolgreich sein
            const response1 = await fetch(restURL, {
                method: POST,
                body: JSON.stringify(neuerAccountDuplicate),
                headers,
            });

            // optional absichern
            expect(response1.status).toBe(HttpStatus.CREATED);

            // when: zweiter Aufruf mit denselben Daten -> Unique-Constraint verletzt
            const response2 = await fetch(restURL, {
                method: POST,
                body: JSON.stringify(neuerAccountDuplicate),
                headers,
            });

            // then
            const { status } = response2;

            expect(status).toBe(HttpStatus.UNPROCESSABLE_ENTITY);

            const body = (await response2.json()) as MessageType;

            expect(body.message).toStrictEqual(
                expect.stringContaining('ownerEmail'),
            );
        },
    );

    test.concurrent('Neuer PlatformAccount, aber ohne Token', async () => {
        // when
        const { status } = await fetch(restURL, {
            method: POST,
            body: JSON.stringify(neuerAccount),
        });

        // then
        expect(status).toBe(HttpStatus.UNAUTHORIZED);
    });

    test.concurrent(
        'Neuer PlatformAccount, aber mit falschem Token',
        async () => {
            // given
            const headers = new Headers();
            headers.append(CONTENT_TYPE, APPLICATION_JSON);
            headers.append(AUTHORIZATION, `${BEARER} FALSCHER_TOKEN`);

            // when
            const { status } = await fetch(restURL, {
                method: POST,
                body: JSON.stringify(neuerAccount),
                headers,
            });

            // then
            expect(status).toBe(HttpStatus.UNAUTHORIZED);
        },
    );

    test.concurrent.todo('Abgelaufener Token');
});
