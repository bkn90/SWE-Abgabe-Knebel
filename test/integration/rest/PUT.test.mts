// Copyright (C) 2025 - present Juergen Zimmermann, Hochschule Karlsruhe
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
import {
    APPLICATION_JSON,
    AUTHORIZATION,
    BEARER,
    CONTENT_TYPE,
    IF_MATCH,
    PUT,
    restURL,
} from '../constants.mjs';
import { getToken } from '../token.mjs';

// -----------------------------------------------------------------------------
// T e s t d a t e n
// -----------------------------------------------------------------------------
const idVorhanden = '1';
const idNichtVorhanden = '99';

const geaenderterAccount: PlatformAccountDTO = {
    displayName: 'Geaenderter REST PlatformAccount',
    ownerEmail: 'geaendert.rest@example.com',
    homepage: 'https://geaendert.platformaccount.test',
    active: true,
    createdAt: '2025-02-28T00:00:00Z',
    updatedAt: '2025-02-28T00:00:00Z',
};

const geaenderterAccountUngueltig: Record<string, unknown> = {
    // leerer Name
    displayName: '',
    // keine gültige Mailadresse
    ownerEmail: 'keine-mail',
    // keine gültige URL
    homepage: 'not-a-url',
    // falscher Typ
    active: 'JA',
    createdAt: 'not-a-date',
    updatedAt: 'not-a-date',
};

// -----------------------------------------------------------------------------
// T e s t s
// -----------------------------------------------------------------------------
describe('PUT /rest', () => {
    let token: string;

    beforeAll(async () => {
        token = await getToken('admin', 'p');
    });

    test('Vorhandenen PlatformAccount (ID 1) aktualisieren', async () => {
        // given
        const url = `${restURL}/${idVorhanden}`;
        const headers = new Headers();
        headers.append(CONTENT_TYPE, APPLICATION_JSON);
        headers.append(IF_MATCH, '"0"');
        headers.append(AUTHORIZATION, `${BEARER} ${token}`);

        // when
        const response = await fetch(url, {
            method: PUT,
            body: JSON.stringify(geaenderterAccount),
            headers,
        });

        // then
        const { status } = response;

        expect(status).toBe(HttpStatus.NO_CONTENT);

        const etag = response.headers.get('ETag');

        expect(etag).toBe(true);
    });

    test.concurrent(
        'Vorhandenen PlatformAccount (ID 1) mit ungueltigen Daten aktualisieren',
        async () => {
            // given
            const url = `${restURL}/${idVorhanden}`;
            const headers = new Headers();
            headers.append(CONTENT_TYPE, APPLICATION_JSON);
            headers.append(IF_MATCH, '"0"');
            headers.append(AUTHORIZATION, `${BEARER} ${token}`);

            // when
            const response = await fetch(url, {
                method: PUT,
                body: JSON.stringify(geaenderterAccountUngueltig),
                headers,
            });

            // then
            const { status } = response;

            expect(status).toBe(HttpStatus.BAD_REQUEST);
        },
    );

    test.concurrent(
        'PlatformAccount mit nicht-vorhandener ID (99) aktualisieren',
        async () => {
            // given
            const url = `${restURL}/${idNichtVorhanden}`;
            const headers = new Headers();
            headers.append(CONTENT_TYPE, APPLICATION_JSON);
            headers.append(IF_MATCH, '"0"');
            headers.append(AUTHORIZATION, `${BEARER} ${token}`);

            // when
            const response = await fetch(url, {
                method: PUT,
                body: JSON.stringify(geaenderterAccount),
                headers,
            });

            // then
            const { status } = response;

            expect(status).toBe(HttpStatus.NOT_FOUND);
        },
    );

    test.concurrent(
        'Vorhandenen PlatformAccount aktualisieren, aber ohne If-Match',
        async () => {
            // given
            const url = `${restURL}/${idVorhanden}`;
            const headers = new Headers();
            headers.append(CONTENT_TYPE, APPLICATION_JSON);
            headers.append(AUTHORIZATION, `${BEARER} ${token}`);

            // when
            const response = await fetch(url, {
                method: PUT,
                body: JSON.stringify(geaenderterAccount),
                headers,
            });

            // then
            const { status } = response;

            expect(status).toBe(HttpStatus.PRECONDITION_REQUIRED);
        },
    );

    test.concurrent(
        'Vorhandenen PlatformAccount mit falscher Version im If-Match aktualisieren',
        async () => {
            // given
            const url = `${restURL}/${idVorhanden}`;
            const headers = new Headers();
            headers.append(CONTENT_TYPE, APPLICATION_JSON);
            headers.append(IF_MATCH, '"999"');
            headers.append(AUTHORIZATION, `${BEARER} ${token}`);

            // when
            const response = await fetch(url, {
                method: PUT,
                body: JSON.stringify(geaenderterAccount),
                headers,
            });

            // then
            const { status } = response;

            expect(status).toBe(HttpStatus.PRECONDITION_FAILED);
        },
    );

    test.concurrent(
        'Vorhandenen PlatformAccount aktualisieren, aber ohne Token',
        async () => {
            // given
            const url = `${restURL}/${idVorhanden}`;
            const headers = new Headers();
            headers.append(CONTENT_TYPE, APPLICATION_JSON);
            headers.append(IF_MATCH, '"0"');

            // when
            const { status } = await fetch(url, {
                method: PUT,
                body: JSON.stringify(geaenderterAccount),
                headers,
            });

            // then
            expect(status).toBe(HttpStatus.UNAUTHORIZED);
        },
    );

    test.concurrent(
        'Vorhandenen PlatformAccount aktualisieren, aber mit falschem Token',
        async () => {
            // given
            const url = `${restURL}/${idVorhanden}`;
            const headers = new Headers();
            headers.append(CONTENT_TYPE, APPLICATION_JSON);
            headers.append(IF_MATCH, '"0"');
            headers.append(AUTHORIZATION, `${BEARER} FALSCHER_TOKEN`);

            // when
            const { status } = await fetch(url, {
                method: PUT,
                body: JSON.stringify(geaenderterAccount),
                headers,
            });

            // then
            expect(status).toBe(HttpStatus.UNAUTHORIZED);
        },
    );
});
