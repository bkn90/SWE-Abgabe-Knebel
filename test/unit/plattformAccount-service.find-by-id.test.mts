// Copyright (C) 2025 - present
//
// Tests für PlatformAccountService.findById().
// Dieser Test überprüft:
//   - dass ein Account korrekt gefunden wird
//   - dass ein Fehler geworfen wird, wenn es keinen Account gibt
//
// Test-Framework: Vitest
// Mocking: vi.fn()

import { beforeEach, describe, expect, test, vi } from 'vitest';
import { PlatformAccountService } from '../../src/plattformAccount/service/plattformAccount-service.js';
import { PrismaService } from '../../src/plattformAccount/service/prisma-service.js';

// -----------------------------------------------------------------------------
// Mock-Factory für Prisma
// exakt so typisiert, wie PlatformAccountService.findById() es benötigt
// -----------------------------------------------------------------------------
const createPrismaMock = () => ({
    platformAccount: {
        // findUnique(args) -> Promise<PlatformAccount | null>
        findUnique: vi.fn<(args: any) => Promise<any>>(),
    },
});

// -----------------------------------------------------------------------------
// Test-Suite
// -----------------------------------------------------------------------------
describe('PlatformAccountService.findById', () => {
    let service: PlatformAccountService;
    let prismaMock: ReturnType<typeof createPrismaMock>;

    // -------------------------------------------------------------------------
    // Vor jedem Test eine neue Service-Instanz + neuen Prisma-Mock
    // -------------------------------------------------------------------------
    beforeEach(() => {
        prismaMock = createPrismaMock();

        // PrismaService wird wie im echten Code injiziert
        const prismaService = {
            client: prismaMock,
        } as unknown as PrismaService;

        service = new PlatformAccountService(prismaService);
    });

    // -------------------------------------------------------------------------
    // Positiver Testfall:
    // Ein Account mit gegebener ID existiert → Objekt wird zurückgegeben
    // -------------------------------------------------------------------------
    test('ID vorhanden → Objekt wird zurückgegeben', async () => {
        // --- given ------------------------------------------------------------
        const id = 1;
        const mockAccount = {
            id,
            displayName: 'Acme GmbH',
            ownerEmail: 'info@acme.com',
            createdAt: new Date(),
            updatedAt: new Date(),
        };

        // Mock: Prisma gibt das Objekt zurück
        prismaMock.platformAccount.findUnique.mockResolvedValueOnce(
            mockAccount,
        );

        // --- when -------------------------------------------------------------
        const result = await service.findById({ id });

        // --- then -------------------------------------------------------------
        expect(result).toStrictEqual(mockAccount);

        // Aufruf wurde genau einmal mit dem erwarteten Parameter gemacht
        expect(prismaMock.platformAccount.findUnique).toHaveBeenCalledTimes(1);
        expect(
            prismaMock.platformAccount.findUnique,
        ).toHaveBeenCalledExactlyOnceWith({
            where: { id },
        });
    });

    // -------------------------------------------------------------------------
    // Negativer Testfall:
    // Kein Account mit der ID existiert → Exception wird geworfen
    // -------------------------------------------------------------------------
    test('ID nicht vorhanden → Exception wird geworfen', async () => {
        // --- given ------------------------------------------------------------
        const id = 999;

        // Prisma gibt "null" zurück → entspricht "nicht gefunden"
        prismaMock.platformAccount.findUnique.mockResolvedValueOnce(null);

        // --- when / then ------------------------------------------------------
        await expect(service.findById({ id })).rejects.toThrow(
            `Es gibt keinen PlatformAccount mit der ID ${id}.`,
        );
    });
});
