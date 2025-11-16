// Copyright (C) 2025 - present Juergen Zimmermann, Hochschule Karlsruhe
//
// Tests für PlatformAccountWriteService.create().
// Dieser Test überprüft:
//   - dass ein neuer PlatformAccount korrekt angelegt wird
//   - dass die ID der neuen Entität zurückgegeben wird
//
// Test-Framework: Vitest
// Mocking: vi.fn()

import { beforeEach, describe, expect, test, vi } from 'vitest';
import { PlatformAccountService } from '../../src/plattformAccount/service/plattformAccount-service.js';
import {
    type PlatformAccountCreate,
    PlatformAccountWriteService,
} from '../../src/plattformAccount/service/plattformAccount-write-service.js';
import { PrismaService } from '../../src/plattformAccount/service/prisma-service.js';

// -----------------------------------------------------------------------------
// Test-Suite
// -----------------------------------------------------------------------------
describe('PlatformAccountWriteService.create', () => {
    let service: PlatformAccountWriteService;
    let prismaServiceMock: PrismaService;
    let readServiceMock: PlatformAccountService;

    // Mock für platformAccount.create()
    let createMock: ReturnType<typeof vi.fn>;

    // -------------------------------------------------------------------------
    // Vor jedem Test neue Service-Instanz + Prisma-Mock
    // -------------------------------------------------------------------------
    beforeEach(() => {
        createMock = vi.fn<any>();

        // $transaction(cb) wird so gemockt, dass cb mit einem
        // "tx"-Objekt aufgerufen wird, das nur platformAccount.create besitzt.
        const transactionMock = vi.fn<
            (cb: (tx: any) => Promise<void>) => Promise<void>
        >() as any;

        transactionMock.mockImplementation(
            async (cb: (tx: any) => Promise<void>) => {
                const tx = {
                    platformAccount: {
                        create: createMock,
                    },
                };
                await cb(tx);
            },
        );

        prismaServiceMock = {
            client: {
                $transaction: transactionMock,
            } as any,
        } as PrismaService;

        // ReadService wird für create() nicht benötigt – ein Dummy reicht.
        readServiceMock = {
            // eslint-disable-next-line @typescript-eslint/no-empty-function
            async findById() {},
        } as unknown as PlatformAccountService;

        // Write-Service mit PrismaService + ReadService-Dummy erzeugen
        service = new PlatformAccountWriteService(
            prismaServiceMock,
            readServiceMock,
        );
    });

    // -------------------------------------------------------------------------
    // Positiver Testfall:
    // Ein PlatformAccount wird korrekt angelegt und die ID zurückgegeben.
    // -------------------------------------------------------------------------
    test('Neuer PlatformAccount', async () => {
        // --- given ------------------------------------------------------------
        const idMock = 1;
        const now = new Date();

        const account: PlatformAccountCreate = {
            displayName: 'Acme GmbH',
            ownerEmail: 'info@acme.com',
            createdAt: now,
            updatedAt: now,
        };

        // Prisma-Mock: create() gibt Objekt inkl. ID zurück
        createMock.mockResolvedValueOnce({
            id: idMock,
            ...account,
        });

        // --- when -------------------------------------------------------------
        const id = await service.create(account);

        // --- then -------------------------------------------------------------
        expect(id).toBe(idMock);
        expect(createMock).toHaveBeenCalledExactlyOnceWith({ data: account });
    });
});
