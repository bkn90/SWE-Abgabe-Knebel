// Copyright [...]

import { HttpStatus } from '@nestjs/common';
import { beforeAll, describe, expect, test } from 'vitest';
import {
    ACCEPT,
    APPLICATION_JSON,
    AUTHORIZATION,
    BEARER,
    CONTENT_TYPE,
    GRAPHQL_RESPONSE_JSON,
    POST,
    graphqlURL,
} from '../constants.mjs';
import { type GraphQLQuery } from './graphql.mjs';
import { ErrorsType } from './query.test.mjs';
import { getToken } from './token.mjs';

// -----------------------------------------------------------------------------
// Typen für Mutationsantworten
// -----------------------------------------------------------------------------
type CreateSuccess = {
    data: { createPlatformAccount: { id: string } };
    errors?: ErrorsType;
};

type CreateError = {
    data: { createPlatformAccount: null };
    errors: ErrorsType;
};

type UpdateSuccess = {
    data: { updatePlatformAccount: { version: number } };
    errors?: ErrorsType;
};

type UpdateError = {
    data: { updatePlatformAccount: null };
    errors: ErrorsType;
};

type DeleteSuccess = {
    data: { deletePlatformAccount: { success: boolean } };
    errors?: ErrorsType;
};

type DeleteError = {
    data: { deletePlatformAccount: null };
    errors: ErrorsType;
};

// -----------------------------------------------------------------------------
// Test-Suite
// -----------------------------------------------------------------------------
describe('GraphQL Mutations: PlatformAccount', () => {
    let tokenAdmin: string;
    let tokenUser: string;

    beforeAll(async () => {
        tokenAdmin = await getToken('admin', 'p');
        tokenUser = await getToken('user', 'p');
    });

    // -------------------------------------------------------------------------
    test('Neuen PlatformAccount erstellen', async () => {
        const mutation: GraphQLQuery = {
            query: `
                mutation {
                    createPlatformAccount(
                        input: {
                            displayName: "Test GmbH"
                            ownerEmail: "info@test.de"
                        }
                    ) {
                        id
                    }
                }
            `,
        };

        const headers = new Headers({
            [CONTENT_TYPE]: APPLICATION_JSON,
            [ACCEPT]: GRAPHQL_RESPONSE_JSON,
            [AUTHORIZATION]: `${BEARER} ${tokenAdmin}`,
        });

        const response = await fetch(graphqlURL, {
            method: POST,
            body: JSON.stringify(mutation),
            headers,
        });

        expect(response.status).toBe(HttpStatus.OK);

        const { data } = (await response.json()) as CreateSuccess;

        expect(data.createPlatformAccount.id).toMatch(/^\d+$/u);
    });

    // -------------------------------------------------------------------------
    test('PlatformAccount mit ungültigen Werten erstellen', async () => {
        const mutation: GraphQLQuery = {
            query: `
                mutation {
                    createPlatformAccount(
                        input: {
                            displayName: ""
                            ownerEmail: "ungültig"
                        }
                    ) {
                        id
                    }
                }
            `,
        };

        const headers = new Headers({
            [CONTENT_TYPE]: APPLICATION_JSON,
            [ACCEPT]: GRAPHQL_RESPONSE_JSON,
            [AUTHORIZATION]: `${BEARER} ${tokenAdmin}`,
        });

        const response = await fetch(graphqlURL, {
            method: POST,
            body: JSON.stringify(mutation),
            headers,
        });

        expect(response.status).toBe(HttpStatus.OK);

        const { data, errors } = (await response.json()) as CreateError;

        expect(data.createPlatformAccount).toBeNull();
        expect(errors).toHaveLength(1);

        const msg = errors[0].message;

        expect(msg).toMatch(/displayName/u);
        expect(msg).toMatch(/ownerEmail/u);
    });

    // -------------------------------------------------------------------------
    test('PlatformAccount aktualisieren', async () => {
        const mutation: GraphQLQuery = {
            query: `
                mutation {
                    updatePlatformAccount(
                        input: {
                            id: "1"
                            version: 0
                            displayName: "Update GmbH"
                            active: true
                        }
                    ) {
                        version
                    }
                }
            `,
        };

        const headers = new Headers({
            [CONTENT_TYPE]: APPLICATION_JSON,
            [ACCEPT]: GRAPHQL_RESPONSE_JSON,
            [AUTHORIZATION]: `${BEARER} ${tokenAdmin}`,
        });

        const response = await fetch(graphqlURL, {
            method: POST,
            body: JSON.stringify(mutation),
            headers,
        });

        expect(response.status).toBe(HttpStatus.OK);

        const { data, errors } = (await response.json()) as UpdateSuccess;

        expect(errors).toBeUndefined();
        expect(data.updatePlatformAccount.version).toBeGreaterThanOrEqual(1);
    });

    // -------------------------------------------------------------------------
    test('Nicht vorhandenen PlatformAccount aktualisieren', async () => {
        const mutation: GraphQLQuery = {
            query: `
                mutation {
                    updatePlatformAccount(
                        input: {
                            id: "999999"
                            version: 0
                            displayName: "Test"
                        }
                    ) {
                        version
                    }
                }
            `,
        };

        const headers = new Headers({
            [CONTENT_TYPE]: APPLICATION_JSON,
            [ACCEPT]: GRAPHQL_RESPONSE_JSON,
            [AUTHORIZATION]: `${BEARER} ${tokenAdmin}`,
        });

        const response = await fetch(graphqlURL, {
            method: POST,
            body: JSON.stringify(mutation),
            headers,
        });

        const { data, errors } = (await response.json()) as UpdateError;

        expect(data.updatePlatformAccount).toBeNull();
        expect(errors[0].message).toMatch(/keinen PlatformAccount mit der ID/u);
    });

    // -------------------------------------------------------------------------
    test('PlatformAccount löschen', async () => {
        const mutation: GraphQLQuery = {
            query: `
                mutation {
                    deletePlatformAccount(id: "1") {
                        success
                    }
                }
            `,
        };

        const headers = new Headers({
            [CONTENT_TYPE]: APPLICATION_JSON,
            [ACCEPT]: GRAPHQL_RESPONSE_JSON,
            [AUTHORIZATION]: `${BEARER} ${tokenAdmin}`,
        });

        const response = await fetch(graphqlURL, {
            method: POST,
            body: JSON.stringify(mutation),
            headers,
        });

        const { data, errors } = (await response.json()) as DeleteSuccess;

        expect(errors).toBeUndefined();
        expect(data.deletePlatformAccount.success).toBe(true);
    });

    // -------------------------------------------------------------------------
    test('PlatformAccount löschen als normaler User → Fehler', async () => {
        const mutation: GraphQLQuery = {
            query: `
                mutation {
                    deletePlatformAccount(id: "1") {
                        success
                    }
                }
            `,
        };

        const headers = new Headers({
            [CONTENT_TYPE]: APPLICATION_JSON,
            [ACCEPT]: GRAPHQL_RESPONSE_JSON,
            [AUTHORIZATION]: `${BEARER} ${tokenUser}`,
        });

        const response = await fetch(graphqlURL, {
            method: POST,
            body: JSON.stringify(mutation),
            headers,
        });

        const { data, errors } = (await response.json()) as DeleteError;

        expect(data.deletePlatformAccount).toBeNull();
        expect(errors[0].message).toBe('Forbidden resource');
    });
});
