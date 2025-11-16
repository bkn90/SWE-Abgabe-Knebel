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
import { describe, expect, test } from 'vitest';
import { CONTENT_TYPE, restURL } from '../constants.mjs';

// -----------------------------------------------------------------------------
// T e s t d a t e n
// -----------------------------------------------------------------------------
const displayNameVorhanden = 'a';
const displayNameNichtVorhanden = '__PLATFORM_ACCOUNT_NOT_EXISTING__';

// -----------------------------------------------------------------------------
// T e s t s
// -----------------------------------------------------------------------------
// Test-Suite
describe('GET /rest mit Query-Parametern für PlatformAccount', () => {
    test.concurrent('Alle PlatformAccounts ohne Suchparameter', async () => {
        // given
        const url = restURL;

        // when
        const response = await fetch(url);
        const { status, headers } = response;

        // then
        expect(status).toBe(HttpStatus.OK);
        expect(headers.get(CONTENT_TYPE)).toMatch(/json/iu);

        const body = (await response.json()) as any;

        expect(body).toBeDefined();
        expect(body.content).toBeDefined();
        expect(Array.isArray(body.content)).toBe(true);
    });

    test.concurrent(
        'PlatformAccounts mit Teilstring im "displayName"',
        async () => {
            // given
            const params = new URLSearchParams({
                displayName: displayNameVorhanden,
            });
            const url = `${restURL}?${params}`;

            // when
            const response = await fetch(url);
            const { status, headers } = response;

            // then
            expect(status).toBe(HttpStatus.OK);
            expect(headers.get(CONTENT_TYPE)).toMatch(/json/iu);

            const body = (await response.json()) as any;

            expect(body).toBeDefined();
            expect(Array.isArray(body.content)).toBe(true);
        },
    );

    test.concurrent(
        'Keine PlatformAccounts zum nicht vorhandenen "displayName"',
        async () => {
            // given
            const params = new URLSearchParams({
                displayName: displayNameNichtVorhanden,
            });
            const url = `${restURL}?${params}`;

            // when
            const { status } = await fetch(url);

            // then
            expect(status).toBe(HttpStatus.NOT_FOUND);
        },
    );

    test.concurrent(
        'Keine PlatformAccounts zu einer nicht-vorhandenen Property',
        async () => {
            // given
            const params = new URLSearchParams({ foo: 'bar' });
            const url = `${restURL}?${params}`;

            // when
            const { status } = await fetch(url);

            // then
            expect(status).toBe(HttpStatus.NOT_FOUND);
        },
    );
});
