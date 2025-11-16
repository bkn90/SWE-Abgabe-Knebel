/* eslint-disable @typescript-eslint/no-non-null-assertion */
// Copyright (C) 2025
//
// End-to-End Tests für die GraphQL-Queries zu PlatformAccount.
// Es wird mit echten HTTP-Requests gegen das laufende Backend getestet.
//

import { type GraphQLRequest } from '@apollo/server';
import { HttpStatus } from '@nestjs/common';
import { beforeAll, describe, expect, test } from 'vitest';
import {
    ACCEPT,
    APPLICATION_JSON,
    CONTENT_TYPE,
    GRAPHQL_RESPONSE_JSON,
    POST,
    graphqlURL,
} from '../constants.mjs';

export type PlatformAccountDTO = {
    id?: number | undefined;
    displayName: string;
    ownerEmail: string;
    active?: boolean;
    createdAt?: string;
    updatedAt?: string;
};

type PlatformAccountSuccess = {
    data: { platformAccount: PlatformAccountDTO };
    errors?: undefined;
};

type PlatformAccountListSuccess = {
    data: { platformAccounts: PlatformAccountDTO[] };
    errors?: undefined;
};

export type ErrorsType = {
    message: string;
    path: string[];
    extensions: { code: string };
}[];

type PlatformAccountError = {
    data: { platformAccount: null };
    errors: ErrorsType;
};

type PlatformAccountListError = {
    data: { platformAccounts: null };
    errors: ErrorsType;
};

// -----------------------------------------------------------------------------
// T e s t s
// -----------------------------------------------------------------------------
describe('GraphQL Queries: PlatformAccount', () => {
    let headers: Headers;

    beforeAll(() => {
        headers = new Headers();
        headers.append(CONTENT_TYPE, APPLICATION_JSON);
        headers.append(ACCEPT, GRAPHQL_RESPONSE_JSON);
    });

    // -------------------------------------------------------------------------
    // Ein PlatformAccount per ID abrufen
    // -------------------------------------------------------------------------
    test('platformAccount zu ID 1', async () => {
        // given
        const id = '1';
        const query: GraphQLRequest = {
            query: `
                {
                    platformAccount(id: "${id}") {
                        displayName
                        ownerEmail
                        active
                        createdAt
                        updatedAt
                    }
                }
            `,
        };

        // when
        const response = await fetch(graphqlURL, {
            method: POST,
            headers,
            body: JSON.stringify(query),
        });

        // then
        expect(response.status).toBe(HttpStatus.OK);
        expect(response.headers.get(CONTENT_TYPE)).toMatch(
            /application\/graphql-response\+json/iu,
        );

        const { data, errors } =
            (await response.json()) as PlatformAccountSuccess;

        expect(errors).toBeUndefined();
        expect(data.platformAccount).toBeDefined();

        const acc = data.platformAccount;

        expect(acc.displayName).toMatch(/.+/u);
        expect(acc.ownerEmail).toMatch(/.+/u);
    });

    // -------------------------------------------------------------------------
    // Fehlerfall: nicht vorhandene ID
    // -------------------------------------------------------------------------
    test('platformAccount zu nicht-existierender ID', async () => {
        // given
        const id = '999999';
        const query: GraphQLRequest = {
            query: `
                {
                    platformAccount(id: "${id}") {
                        displayName
                    }
                }
            `,
        };

        // when
        const response = await fetch(graphqlURL, {
            method: POST,
            headers,
            body: JSON.stringify(query),
        });

        // then
        expect(response.status).toBe(HttpStatus.OK);

        const { data, errors } =
            (await response.json()) as PlatformAccountError;

        expect(data.platformAccount).toBeNull();
        expect(errors).toHaveLength(1);

        const [err] = errors!;

        expect(err.message).toBe(
            `Es gibt keinen PlatformAccount mit der ID ${id}.`,
        );
        expect(err.extensions.code).toBe('BAD_USER_INPUT');
        expect(err.path![0]).toBe('platformAccount');
    });

    // -------------------------------------------------------------------------
    // Liste: Accounts per Suchparameter
    // -------------------------------------------------------------------------
    test('platformAccounts zu Teilstring von displayName', async () => {
        // given
        const such = 'Acme';
        const query: GraphQLRequest = {
            query: `
                {
                    platformAccounts(suchparameter: {
                        displayName: "${such}"
                    }) {
                        displayName
                        ownerEmail
                    }
                }
            `,
        };

        // when
        const response = await fetch(graphqlURL, {
            method: POST,
            headers,
            body: JSON.stringify(query),
        });

        // then
        expect(response.status).toBe(HttpStatus.OK);

        const { data, errors } =
            (await response.json()) as PlatformAccountListSuccess;

        expect(errors).toBeUndefined();

        const accounts = data.platformAccounts;

        expect(accounts).not.toHaveLength(0);

        accounts.forEach((acc) =>
            expect(acc.displayName.toLowerCase()).toContain(such.toLowerCase()),
        );
    });

    // -------------------------------------------------------------------------
    // Fehlerfall: Suchparameter liefert kein Ergebnis
    // -------------------------------------------------------------------------
    test('platformAccounts zu nicht vorhandenem displayName', async () => {
        // given
        const such = '___NICHT_VORHANDEN___';
        const query: GraphQLRequest = {
            query: `
                {
                    platformAccounts(suchparameter: {
                        displayName: "${such}"
                    }) {
                        displayName
                    }
                }
            `,
        };

        // when
        const response = await fetch(graphqlURL, {
            method: POST,
            headers,
            body: JSON.stringify(query),
        });

        // then
        expect(response.status).toBe(HttpStatus.OK);

        const { data, errors } =
            (await response.json()) as PlatformAccountListError;

        expect(data.platformAccounts).toBeNull();
        expect(errors).toHaveLength(1);

        const [err] = errors!;

        expect(err.message).toMatch(/^Keine PlatformAccounts gefunden/u);
        expect(err.extensions.code).toBe('BAD_USER_INPUT');
        expect(err.path![0]).toBe('platformAccounts');
    });
});

/* eslint-enable @typescript-eslint/no-non-null-assertion */
